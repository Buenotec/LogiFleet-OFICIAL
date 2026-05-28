import "dotenv/config";
import express from "express";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import Papa from "papaparse";
import { differenceInDays, parse, startOfDay, isValid, format, subHours } from "date-fns";
import { ptBR } from "date-fns/locale";
import { google } from "googleapis";
import cookieParser from "cookie-parser";
import { Readable } from "stream";
import sgMail from "@sendgrid/mail";

console.log("Starting server process...");

const __filename = typeof import.meta !== "undefined" && import.meta.url
  ? fileURLToPath(import.meta.url)
  : "";
const __dirname = __filename ? path.dirname(__filename) : "";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const APP_URL = process.env.APP_URL || "http://localhost:3000";

let oauth2Client: any = null;
if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  try {
    oauth2Client = new google.auth.OAuth2(
      GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET,
      `${APP_URL}/api/auth/google/callback`
    );
    console.log("Google OAuth2 client initialized.");
  } catch (err) {
    console.error("Error initializing Google OAuth2 client:", err);
  }
} else {
  console.warn("Google OAuth credentials missing. OAuth features will be disabled.");
}

// Business Logic: Document Classification
function classifyDocument(expiryDateStr: string) {
  if (!expiryDateStr || typeof expiryDateStr !== 'string' || expiryDateStr.trim() === "" || expiryDateStr.toLowerCase().includes("definir")) {
    return { status: 'ok' as const, daysRemaining: 999 };
  }

  const cleanStr = expiryDateStr.trim().replace(/-/g, '/').replace(/\./g, '/');
  const today = startOfDay(new Date());
  let expiryDate: Date | null = null;

  // Try different date formats
  // Based on user feedback, we MUST prioritize BR format (DD/MM/YYYY)
  // to avoid misinterpreting ambiguous dates like 02/12/2026 as US format.
  const formats = [
    "dd/MM/yyyy",
    "d/M/yyyy",
    "dd/MM/yy",
    "d/M/yy",
    "yyyy/MM/dd",
    "MM/dd/yyyy",
    "M/d/yyyy"
  ];
  
  // Special case for "RENOVAR" or "RESERVA" - treat as expired or critical
  if (cleanStr.toUpperCase().includes("RENOVAR") || cleanStr.toUpperCase().includes("VENCIDO")) {
    return { status: 'vencido' as const, daysRemaining: -1 };
  }
  if (cleanStr.toUpperCase().includes("RESERVA")) {
    return { status: 'atencao' as const, daysRemaining: 15 };
  }

  for (const fmt of formats) {
    const parsed = parse(cleanStr, fmt, new Date());
    if (isValid(parsed)) {
      expiryDate = startOfDay(parsed);
      break;
    }
  }

  if (!expiryDate) {
    // Check if it's a month/year string like "03/2026" or "03/26"
    // We look for MM/YYYY or MM/YY
    const match = cleanStr.match(/(?:^|\s|-)(\d{1,2})\/(\d{2,4})$/);
    if (match) {
      const month = parseInt(match[1]);
      let year = parseInt(match[2]);
      if (year < 100) year += 2000; 
      if (month >= 1 && month <= 12) {
        expiryDate = startOfDay(new Date(year, month, 0)); // Last day of that month
      }
    }
  }

  if (!expiryDate) return { status: 'ok' as const, daysRemaining: 999, formattedDate: expiryDateStr };

  const daysRemaining = differenceInDays(expiryDate, today);
  const formattedDate = format(expiryDate, "dd/MM/yyyy");

  let status: 'vencido' | 'critico' | 'atencao' | 'ok' = 'ok';
  if (daysRemaining < 0) status = 'vencido';
  else if (daysRemaining <= 7) status = 'critico';
  else if (daysRemaining <= 30) status = 'atencao';

  return { status, daysRemaining, formattedDate };
}

async function startServer() {
  console.log("Initializing startServer function...");
  const app = express();
  const PORT = 3000;

  // Sheet URLs from environment variables or defaults
  const SHEET_URLS = {
    "BAYER MT": process.env.SHEET_URL_BAYER_MT || "https://docs.google.com/spreadsheets/d/1oMQutBfRI1amf6-E05Q1p3elKzlRpx5a6Qo_zpiXPd4/gviz/tq?tqx=out:csv&sheet=BAYER.%20M.T",
    "BAYER GO": process.env.SHEET_URL_BAYER_GO || "https://docs.google.com/spreadsheets/d/1oMQutBfRI1amf6-E05Q1p3elKzlRpx5a6Qo_zpiXPd4/gviz/tq?tqx=out:csv&sheet=BAYER%20-%20G.O",
    "CITROSUCO - UBERLANDIA": process.env.SHEET_URL_CITROSUCO_UBE || process.env.SHEET_URL_CITROSUCO_UBERLANDIA || "https://docs.google.com/spreadsheets/d/1oMQutBfRI1amf6-E05Q1p3elKzlRpx5a6Qo_zpiXPd4/gviz/tq?tqx=out:csv&sheet=CITROSUCO%20-%20UBERLANDIA",
    "CITROSUCO - SÃO PAULO": process.env["SHEET_URL_CITROSUCO - SP"] || process.env.SHEET_URL_CITROSUCO_SP || process.env.SHEET_URL_CITROSUCO_SAO_PAULO || "https://docs.google.com/spreadsheets/d/1oMQutBfRI1amf6-E05Q1p3elKzlRpx5a6Qo_zpiXPd4/gviz/tq?tqx=out:csv&sheet=CITROSUCO%20-%20S%C3%83O%20PAULO",
    "DOC_SISTEMA": process.env.SHEET_URL_DOC_SISTEMA || "https://docs.google.com/spreadsheets/d/1_Wy2mIjpz-muAyDmDADm05C4kBUYo7dbVdkAY08MXhQ/gviz/tq?tqx=out:csv&sheet=DOC_SISTEMA_ETL"
  };

  app.use(express.json({ limit: '50mb' }));
  app.use(cookieParser());

  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
  });

  // Resolve SendGrid credentials dynamically (handling case where user may have inverted SENDGRID_API_KEY and SENDGRID_FROM_EMAIL)
  let sendgridApiKey = process.env.SENDGRID_API_KEY || "";
  let sendgridFromEmail = process.env.SENDGRID_FROM_EMAIL || "";

  if (sendgridFromEmail.startsWith("SG.") && (!sendgridApiKey || !sendgridApiKey.startsWith("SG."))) {
    console.log("Detected swapped SendGrid configuration. Swapping values to correctly set up SendGrid...");
    const temp = sendgridApiKey;
    sendgridApiKey = sendgridFromEmail;
    sendgridFromEmail = temp;
  }

  // Ensure "from" email has a valid format (contains '@'), fallback to user's email if invalid
  if (!sendgridFromEmail || !sendgridFromEmail.includes("@")) {
    console.warn("SendGrid FROM email is invalid or missing or swapped. Using user fallback vivi.digo2026@gmail.com.");
    sendgridFromEmail = "vivi.digo2026@gmail.com";
  }

  // Initialize SendGrid with corrected credentials
  if (sendgridApiKey) {
    sgMail.setApiKey(sendgridApiKey);
  }

  // Helper to dynamically calculate current application URL for OAuth callbacks
  const getAppUrl = (req: express.Request) => {
    if (process.env.APP_URL) {
      return process.env.APP_URL;
    }
    const proto = req.headers["x-forwarded-proto"] || req.protocol;
    const host = req.get("host");
    return `${proto}://${host}`;
  };

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  const SETTINGS_FILE = path.join(process.cwd(), "settings.json");

  app.get("/api/settings", (req, res) => {
    try {
      if (fs.existsSync(SETTINGS_FILE)) {
        const data = fs.readFileSync(SETTINGS_FILE, "utf-8");
        return res.json(JSON.parse(data));
      }
      return res.json({});
    } catch (err) {
      console.error("Error reading settings.json:", err);
      return res.status(500).json({ error: "Failed to read settings" });
    }
  });

  app.post("/api/settings", (req, res) => {
    try {
      fs.writeFileSync(SETTINGS_FILE, JSON.stringify(req.body, null, 2), "utf-8");
      return res.json({ success: true });
    } catch (err) {
      console.error("Error writing settings.json:", err);
      return res.status(500).json({ error: "Failed to save settings" });
    }
  });

  // Google OAuth Routes
  app.get("/api/auth/google/url", (req, res) => {
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      return res.status(500).json({ error: "Google OAuth credentials not configured" });
    }

    const currentAppUrl = getAppUrl(req);
    const client = new google.auth.OAuth2(
      GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET,
      `${currentAppUrl}/api/auth/google/callback`
    );

    const url = client.generateAuthUrl({
      access_type: "offline",
      scope: ["https://www.googleapis.com/auth/drive.file"],
      prompt: "consent"
    });
    res.json({ url });
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    const { code } = req.query;
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      return res.status(500).send("Google OAuth not configured");
    }
    try {
      const currentAppUrl = getAppUrl(req);
      const client = new google.auth.OAuth2(
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET,
        `${currentAppUrl}/api/auth/google/callback`
      );

      const { tokens } = await client.getToken(code as string);
      
      // Store tokens in a secure cookie
      res.cookie("google_tokens", JSON.stringify(tokens), {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
      });

      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Autenticação bem-sucedida! Esta janela fechará automaticamente.</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Error exchanging code for tokens:", error);
      res.status(500).send("Authentication failed");
    }
  });

  app.get("/api/auth/google/status", (req, res) => {
    const tokens = req.cookies.google_tokens;
    res.json({ connected: !!tokens });
  });

  app.post("/api/drive/upload", async (req, res) => {
    const tokensStr = req.cookies.google_tokens;
    if (!tokensStr) {
      return res.status(401).json({ error: "Not authenticated with Google" });
    }

    const { pdfBase64, fileName } = req.body;
    if (!pdfBase64) {
      return res.status(400).json({ error: "No PDF data provided" });
    }

    try {
      const tokens = JSON.parse(tokensStr);
      if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
        return res.status(500).json({ error: "Google OAuth not configured" });
      }
      
      const currentAppUrl = getAppUrl(req);
      const client = new google.auth.OAuth2(
        GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET,
        `${currentAppUrl}/api/auth/google/callback`
      );
      client.setCredentials(tokens);

      const drive = google.drive({ version: "v3", auth: client });
      
      // Convert base64 to buffer
      const base64Data = pdfBase64.includes("base64,") 
        ? pdfBase64.split("base64,")[1] 
        : pdfBase64;
      const buffer = Buffer.from(base64Data, "base64");
      const stream = Readable.from(buffer);

      const response = await drive.files.create({
        requestBody: {
          name: fileName || `Relatorio_Diretoria_${format(new Date(), "dd-MM-yyyy")}.pdf`,
          mimeType: "application/pdf",
        },
        media: {
          mimeType: "application/pdf",
          body: stream,
        },
        fields: 'id, webViewLink',
      });

      // Optional: Make file readable by anyone with the link
      try {
        await drive.permissions.create({
          fileId: response.data.id!,
          requestBody: {
            role: 'reader',
            type: 'anyone',
          },
        });
      } catch (permError) {
        console.warn("Could not set public permissions on Drive file:", permError);
      }

      const fileData = await drive.files.get({
        fileId: response.data.id!,
        fields: 'webViewLink',
      });

      res.json({ 
        success: true, 
        fileId: response.data.id, 
        webViewLink: fileData.data.webViewLink 
      });
    } catch (error: any) {
      console.error("Error uploading to Drive:", error);
      const message = error.response?.data?.error?.message || error.message || "Failed to upload to Google Drive";
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/send-report", async (req, res) => {
    const { pdfBase64, fileName, recipients, driveLink } = req.body;
    
    if (!sendgridApiKey || !sendgridFromEmail) {
      return res.status(500).json({ error: "SendGrid not configured" });
    }

    try {
      const base64Data = pdfBase64.includes("base64,") 
        ? pdfBase64.split("base64,")[1] 
        : pdfBase64;

      const reportDate = subHours(new Date(), 3);

      const msg = {
        to: recipients, // Can be array or string
        from: sendgridFromEmail,
        subject: `Relatório de Frota - ${format(reportDate, "dd/MM/yyyy")}`,
        text: `Segue em anexo o relatório de frota atualizado.${driveLink ? `\n\nLink do Google Drive: ${driveLink}` : ''}`,
        html: `
          <div style="font-family: sans-serif; color: #333;">
            <h2 style="color: #1e40af;">Relatório de Frota Atualizado</h2>
            <p>Olá,</p>
            <p>Segue em anexo o relatório executivo de frota e conformidade gerado em <strong>${format(reportDate, "dd/MM/yyyy HH:mm")}</strong>.</p>
            ${driveLink ? `<p>Você também pode visualizar o arquivo diretamente no Google Drive: <a href="${driveLink}">${driveLink}</a></p>` : ''}
            <p style="margin-top: 20px; font-size: 12px; color: #666;">Este é um e-mail automático enviado pelo sistema LogiFleet.</p>
          </div>
        `,
        attachments: [
          {
            content: base64Data,
            filename: fileName || "Relatorio_Frota.pdf",
            type: "application/pdf",
            disposition: "attachment",
          },
        ],
      };

      await sgMail.send(msg);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error sending email via SendGrid:", error);
      let message = error.message || "Failed to send email";
      
      if (error.response) {
        const body = error.response.body;
        console.error("SendGrid Error Body:", JSON.stringify(body, null, 2));
        
        if (error.code === 403) {
          message = "Erro 403 (Forbidden): O e-mail de remetente não está verificado no SendGrid ou a API Key não tem permissão de envio. Verifique o 'Sender Authentication' no painel do SendGrid.";
        } else if (body && body.errors) {
          message = body.errors.map((e: any) => e.message).join(", ");
        }
      }
      
      res.status(500).json({ error: message });
    }
  });

  // Helper to find value by multiple possible keys (case-insensitive and accent-insensitive)
  const getVal = (row: any, keys: string[]) => {
    const rowKeys = Object.keys(row);
    const normalizedSearchKeys = keys.map(k => k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim());
    
    // 1. Exact matches first
    for (const search of normalizedSearchKeys) {
      for (const actualKey of rowKeys) {
        const normalizedActual = actualKey.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        if (normalizedActual === search) {
          const val = row[actualKey];
          if (val !== undefined && val !== null && val.toString().trim() !== "") return val.toString().trim();
        }
      }
    }
    
    // 2. Partial matches (only for longer search keys)
    for (const search of normalizedSearchKeys) {
      if (search.length < 4) continue;
      for (const actualKey of rowKeys) {
        const normalizedActual = actualKey.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        if (normalizedActual.includes(search)) {
          const val = row[actualKey];
          if (val !== undefined && val !== null && val.toString().trim() !== "") return val.toString().trim();
        }
      }
    }
    return "";
  };

  // API Routes
  app.get("/api/fleet", async (req, res) => {
    const debugInfo: any = {};
    try {
      const fetchAndNormalize = async (name: string, url: string) => {
        console.log(`Fetching data for ${name} from ${url}`);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        
        try {
          const response = await fetch(url, {
            signal: controller.signal,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
          });
          clearTimeout(timeoutId);
          
          if (!response.ok) {
            console.error(`Failed to fetch ${name}: ${response.status} ${response.statusText}`);
            debugInfo[name] = `Error: ${response.status} ${response.statusText}`;
            return [];
          }
          
          console.log(`${name}: Fetch successful, status ${response.status}`);
          
          let csvText = await response.text();
          csvText = csvText.trim();
          
          if (csvText.includes("<!DOCTYPE html>") || csvText.includes("<html")) {
            console.error(`Error: ${name} returned HTML instead of CSV. Check the sheet name in the URL.`);
            debugInfo[name] = "Error: Sheet not found or access denied (returned HTML)";
            return [];
          }

          if (csvText.length < 50) {
            console.warn(`Warning: ${name} returned very short CSV (${csvText.length} bytes): "${csvText}"`);
          }

          if (name.includes("CITROSUCO")) {
            console.log(`[DEBUG] ${name} CSV Length: ${csvText.length}`);
            console.log(`[DEBUG] ${name} CSV First 500 chars: ${csvText.substring(0, 500)}`);
          }

          // Parse all rows first to find the header row and validity row
          const rawParsed = Papa.parse(csvText, { 
            skipEmptyLines: 'greedy',
            transform: (val) => val.trim()
          });
          const rows = rawParsed.data as string[][];
          
          if (rows.length < 1) {
            console.error(`Error: No rows found in ${name}`);
            return [];
          }

          if (name === "DOC_SISTEMA") {
            console.log(`[DEBUG] DOC_SISTEMA First 10 rows:`, JSON.stringify(rows.slice(0, 10)));
          }

          // Find header row: look for the row with the most matches for common headers
          const targetHeaders = ["PLACA", "PREFIXO", "FROTA", "VEICULO", "MOTORISTA", "STATUS", "EQUIPAMENTO", "EMPRESA", "FILIAL", "VENCIMENTO"];
          let maxMatches = -1;
          let headerRowIndex = 0;

          rows.slice(0, 10).forEach((row, idx) => {
            const matches = row.filter(cell => 
              targetHeaders.some(target => cell.toUpperCase().includes(target))
            ).length;
            if (matches > maxMatches) {
              maxMatches = matches;
              headerRowIndex = idx;
            }
          });

          console.log(`${name}: Found header at index ${headerRowIndex} with ${maxMatches} matches`);
          
          // For DOC_SISTEMA ETL, we expect headers on the first few rows. 
          // If maxMatches is low, we might be missing it, but let's trust the detection.
          let effectiveHeaderRowIndex = headerRowIndex;
          
          const headers = rows[effectiveHeaderRowIndex].map(h => h.trim());
          const validityRow = effectiveHeaderRowIndex > 0 ? rows[effectiveHeaderRowIndex - 1] : [];
          
          const dataRows = rows.slice(effectiveHeaderRowIndex + 1);
          
          const parsedData = dataRows.filter(r => r.some(c => c !== "")).map(row => {
            const obj: any = {};
            headers.forEach((h, i) => {
              if (h) obj[h] = row[i] || "";
            });
            return obj;
          });

          console.log(`${name}: Processed ${parsedData.length} data rows`);
          if (parsedData.length > 0) {
            console.log(`${name} Sample Row:`, JSON.stringify(parsedData[0]).substring(0, 200));
          }

          const stats = {
            totalRows: parsedData.length,
            extracted: 0,
            filteredByMultiplePlates: 0,
            filteredByInvalidTerm: 0,
            filteredByNoIdentifier: 0,
            filteredByPedidoPattern: 0,
            rejectedFleets: [] as string[]
          };

          const result = parsedData.map((row: any) => {
            // Aggressive extraction: look for anything that looks like a plate or fleet in any column
            let plate = "";
            let fleet = "";

            // 1. Try known headers first
            const plateKeys = ["Placa", "placa", "PLATE", "VEICULO", "EQUIPAMENTO", "IDENTIFICACAO", "PLACA/VEICULO", "PLACA CAVALO", "CAVALO"];
            const fleetKeys = ["Frota", "FROTA", "PREFIXO", "Nº FROTA", "NRO FROTA", "FROTA/PREFIXO", "PREFIXO/FROTA", "fleet", "CODIGO", "NUMERO"];

            const isPlateFormat = (s: string | undefined): boolean => {
              if (!s) return false;
              const cleaned = s.toString().toUpperCase().replace(/[^A-Z0-9]/g, "");
              const isMatch = (/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(cleaned) || /^[A-Z]{3}[0-9]{4}$/.test(cleaned));
              if (!isMatch) return false;
              if (cleaned === "IDO3839" || cleaned === "ENC0104") return false;
              return true;
            };

            const isFleetFormat = (s: string) => {
              const cleaned = s.toString().trim().replace(/^0+/, '');
              return /^\d{2,7}$/.test(cleaned) && cleaned.length >= 2;
            };

            const extractPlate = (s: string) => {
              if (!s) return "";
              const cleaned = s.toUpperCase().trim().replace(/[^A-Z0-9]/g, "");
              if (cleaned.length > 8) return "";
              const match = cleaned.match(/[A-Z]{3}[0-9][A-Z0-9][0-9]{2}/) || cleaned.match(/[A-Z]{3}[0-9]{4}/);
              if (match && match[0]) {
                const plateCandidate = match[0];
                if (plateCandidate === "IDO3839" || plateCandidate === "ENC0104") return "";
                return plateCandidate;
              }
              return "";
            };

            const countPlates = (s: string) => {
              if (!s) return 0;
              const cleaned = s.toUpperCase().trim().replace(/[^A-Z0-9/]/g, " ");
              const plates = new Set<string>();
              const m1 = cleaned.match(/[A-Z]{3}[0-9][A-Z0-9][0-9]{2}/g) || [];
              const m2 = cleaned.match(/[A-Z]{3}[0-9]{4}/g) || [];
              [...m1, ...m2].forEach(p => {
                if (p !== "IDO3839" && p !== "ENC0104") plates.add(p);
              });
              return plates.size;
            };

            const isLikelyPedido = (s: string) => {
              const cleaned = s.toString().trim().replace(/^0+/, "");
              // Order IDs/Pedidos in this system are typically 5-7 digits and start with 38 or 32
              return /^(38|32)\d{3,5}$/.test(cleaned);
            };

            const extractFleet = (s: string) => {
              let cleaned = s.toString().toUpperCase().trim();
              if (isPlateFormat(cleaned)) return "";
              if (cleaned.length < 2) return "";
              cleaned = cleaned.replace(/\.$/, "");
              if (cleaned.includes("PEDIDO")) return "";
              const match = cleaned.match(/\d{2,7}/);
              const result = match ? match[0].replace(/^0+/, "") : "";
              if (isLikelyPedido(result) && !s.toString().toUpperCase().includes("FROTA") && !s.toString().toUpperCase().includes("PREFIXO")) {
                if (stats.rejectedFleets.length < 50) stats.rejectedFleets.push(result);
                return "";
              }
              const currentYear = new Date().getFullYear();
              const possibleYears = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1, currentYear + 2].map(String);
              if (possibleYears.includes(result) && cleaned.length === 4) return "";
              return result;
            };

            const rawPlateVal = getVal(row, plateKeys).toString().trim();
            const rawFleetVal = getVal(row, fleetKeys).toString().trim();
            const obsVal = getVal(row, ["Observações", "OBSERVACOES", "OBS", "Observação", "Descrição", "DESCRICAO", "DESC"]).toString().toUpperCase();
            
            const cleanObsForFleet = (s: string) => {
              return s
                .replace(/PEDIDO\s*\d+/gi, "")
                .replace(/\d{1,2}\/\d{1,2}\/\d{2,4}/g, "")
                .replace(/\d{1,2}\.\d{1,2}\.\d{2,4}/g, "")
                .replace(/\d{1,2}-\d{1,2}-\d{2,4}/g, "");
            };

            if (countPlates(obsVal) > 1) {
              plate = "";
              fleet = "";
              stats.filteredByMultiplePlates++;
            } else {
              plate = extractPlate(rawPlateVal);
              fleet = rawFleetVal.replace(/^0+/, "");
              if (isLikelyPedido(fleet)) {
                fleet = "";
                stats.filteredByPedidoPattern++;
              }
              
              if (name === "DOC_SISTEMA") {
                const cleanedObs = cleanObsForFleet(obsVal);
                const directFleet = row["Frota"] || row["FROTA"] || row["Nº FROTA"];
                if (directFleet) {
                  const df = directFleet.toString().trim().replace(/^0+/, "");
                  if (/^\d{2,7}$/.test(df) && !isLikelyPedido(df)) {
                    fleet = df;
                  }
                }

                if (cleanedObs) {
                  const plateMatch = obsVal.match(/PLACA\s*[:\-]?\s*([A-Z]{3}\s*[-]?\s*[0-9][A-Z0-9][0-9]{2})/) || 
                                     obsVal.match(/PLACA\s*[:\-]?\s*([A-Z]{3}\s*[-]?\s*[0-9]{4})/);
                  if (plateMatch && (!plate || plate.length < 7)) plate = extractPlate(plateMatch[1]);

                  const fleetMatch = cleanedObs.match(/(?:FROTA|PREF|PREFIXO)\s*[:\-]?\s*([A-Z0-9]{1,7})/);
                  if (fleetMatch && (!fleet || fleet.length < 2)) {
                    const candidate = fleetMatch[1].replace(/^0+/, "");
                    if (!isPlateFormat(candidate)) fleet = candidate;
                  }

                  if (!plate || !fleet || fleet.length < 2) {
                    const slashParts = cleanedObs.split('/').map(p => p.trim());
                    if (slashParts.length >= 2) {
                      // Avoid treating installments like "11/34" as fleets
                      const isInstallment = /^\d+$/.test(slashParts[0]) && /^\d+$/.test(slashParts[1]) && 
                                           parseInt(slashParts[0]) <= 100 && parseInt(slashParts[1]) <= 100;

                      if (!isInstallment && (!fleet || fleet.length < 2)) {
                        const fleetPart1 = slashParts[0].split('-')[0];
                        if (fleetPart1 && /^\d+$/.test(fleetPart1)) {
                          const candidate = fleetPart1.replace(/^0+/, "");
                          if (candidate !== "2024" && candidate !== "2025" && candidate !== "2026" && !isLikelyPedido(candidate)) {
                            fleet = candidate;
                          }
                        }
                      }
                      if (!plate || plate.length < 7) {
                        const extractedPlate = extractPlate(slashParts[1]);
                        if (extractedPlate) plate = extractedPlate;
                      }
                      if ((!fleet || fleet.length < 2) && slashParts.length >= 3) {
                        const fleetPart3 = slashParts[2].replace(/^0+/, "");
                        if (fleetPart3 && !isPlateFormat(fleetPart3) && !isLikelyPedido(fleetPart3)) {
                          if (/^\d+$/.test(fleetPart3)) {
                            fleet = fleetPart3;
                          } else if (fleetPart3.length <= 5) {
                            fleet = fleetPart3;
                          }
                        }
                      }
                    }
                  }
                  if (!plate) plate = extractPlate(obsVal);
                }
              }

              if (!fleet) fleet = extractFleet(rawFleetVal);
              if (!plate && isPlateFormat(rawFleetVal)) plate = extractPlate(rawFleetVal);
              if (!fleet && isFleetFormat(rawPlateVal)) fleet = rawPlateVal.toUpperCase().replace(/[^0-9]/g, "").replace(/^0+/, "");

              if (!plate || !fleet) {
                for (const key of Object.keys(row)) {
                  const uk = key.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                  if (uk.includes("PEDIDO") || uk.includes("VALOR") || uk.includes("DATA") || uk.includes("OBSERVACAO") || uk.includes("DESCRICAO") || uk.includes("RAZAO") || uk.includes("ID") || uk.includes("NUMERO")) continue;

                  const val = (row[key] || "").toString().trim();
                  if (!val || val.length < 2) continue;
                  
                  if (!plate) {
                    const extracted = extractPlate(val);
                    if (extracted === "IDO3839" || extracted === "ENC0104") continue;
                    if (extracted) plate = extracted;
                  }
                  
                  if (!fleet) {
                    const extractedFleet = extractFleet(val);
                    if (extractedFleet && extractedFleet !== plate) fleet = extractedFleet;
                  }
                }
              }
            }

            if (plate === "IDO3839" || plate === "ENC0104") plate = "";
            if (fleet === "2024" || fleet === "2025" || fleet === "2026" || fleet === "S") fleet = "";

            if (!plate && !fleet) return null;

            const lastUpdate = getVal(row, ["Data Atualização", "updated_at", "Last Update", "Data"]) || new Date().toISOString();
            let docs: any[] = [];

            if (name.startsWith("DOC_SISTEMA")) {
              const pagamento = getVal(row, ["Pagamento", "PAGAMENTO", "Pag"]);
              const vencimento = getVal(row, ["Vencimento", "VENCIMENTO", "Venc", "Prox Venc"]);
              const descricao = getVal(row, ["Descrição", "DESCRICAO", "Desc", "Documento", "_Tipo Documento"]) || "Documento";
              
              const isPaid = (s: string) => {
                if (!s) return false;
                const val = s.toString().trim().toUpperCase();
                return !(val === "" || val === "-" || val.includes("DEFINIR") || val === "NÃO" || val === "NAO");
              };

              const paid = isPaid(pagamento);
              const classification = classifyDocument(paid ? pagamento : vencimento);
              const status = paid ? 'ok' : classification.status;
              const daysRemaining = paid ? 999 : classification.daysRemaining;

              docs.push({
                type: descricao,
                expiryDate: classification.formattedDate || (paid ? pagamento : vencimento),
                rawExpiryDate: paid ? pagamento : vencimento,
                validityPeriod: "",
                status: status,
                daysRemaining: daysRemaining
              });

              row._status = status;
              row._daysRemaining = daysRemaining;
            } else {
              const docKeys = Object.keys(row).filter(k => {
                const uk = k.toUpperCase();
                return uk.includes("SEGURO") || uk.includes("TACOGRAFO") || uk.includes("VISTORIA") || uk.includes("CNH") || uk.includes("ANTT") || uk.includes("DER") || uk.includes("AGR") || uk.includes("LIBERACAO") || uk.includes("AUTORIZACAO") || uk.includes("REGISTRO") || uk.includes("INSPECAO") || uk.includes("CRV") || uk.includes("CRC") || uk.includes("CRLV") || uk.includes("CIV") || uk.includes("CIPP") || uk.includes("OPP") || uk.includes("LAUDO");
              });

              docs = docKeys.map(key => {
                const val = row[key];
                const classification = classifyDocument(val);
                const headerIdx = headers.indexOf(key);
                let validityPeriod = validityRow[headerIdx] || "";
                let cleanType = key;
                const periodRegex = /^(\d+\s*(ANO|ANOS|MES|MESES|MÊS|MÊSES|DIA|DIAS|NA-))\s*-?\s*/i;
                const match = key.match(periodRegex);
                if (match) {
                  validityPeriod = match[1];
                  cleanType = key.replace(periodRegex, "").trim();
                }
                if (cleanType.includes("REGISTRO CADASTRAL - EMPR")) {
                  cleanType = "REGISTRO CADASTRAL - EMP";
                  validityPeriod = "2 NA- PG TX 1280,00 SERV 1.500,00";
                }
                cleanType = cleanType.replace(/^[A-Z]{1,2}\s+/, "").trim();
                return {
                  type: cleanType,
                  expiryDate: classification.formattedDate,
                  rawExpiryDate: val,
                  validityPeriod: validityPeriod,
                  status: classification.status,
                  daysRemaining: classification.daysRemaining
                };
              });
            }

            const statusPriority = { vencido: 0, critico: 1, atencao: 2, ok: 3 };
            const overallStatus = docs.length > 0 
              ? docs.reduce((prev, curr) => statusPriority[curr.status] < statusPriority[prev] ? curr.status : prev, 'ok' as any)
              : 'ok';

            let driver = getVal(row, ["Motorista", "driver", "MOTORISTA"]);
            if (plate === "EFO1936" || fleet === "733") {
              if (driver === "5448") driver = "Jean";
            }

            return {
              id: `${name}-${plate || 'NOPLATE'}-${fleet || 'NOFLEET'}-${Math.random().toString(36).substr(2, 5)}`,
              fleet, plate, driver,
              operation: name,
              client: name.split(" ")[0],
              cityBase: getVal(row, ["Cidade/Base", "city", "CIDADE", "Base"]),
              vehicleType: getVal(row, ["Tipo de veículo", "type", "TIPO"]),
              status: getVal(row, ["Status", "STATUS", "Situação"]) || "Ativo",
              hasBathroom: getVal(row, ["Banheiro", "BANHEIRO", "WC"]),
              origin: name,
              source: name === "DOC_SISTEMA" ? "DOCUMENTACAO" : "LICENCAS",
              lastUpdate,
              lat: parseFloat(getVal(row, ["Latitude", "lat", "LAT"]) || "0"),
              lng: parseFloat(getVal(row, ["Longitude", "lng", "LNG"]) || "0"),
              documents: docs,
              overallStatus,
              extraData: row
            };
          }).filter(v => {
            if (!v) return false;
            const p = (v.plate || "").toUpperCase();
            const f = (v.fleet || "").toString().toUpperCase();
            const invalidTerms = ["OPERANDO", "VAI FICAR", "DEFINIR", "PREFIXO", "PLACA", "FROTA"];
            const isInvalid = (val: string) => {
              const cleaned = val.toUpperCase().trim();
              return invalidTerms.includes(cleaned) || cleaned === "N/A" || cleaned === "NA";
            };
            const hasIdentifier = (p.length >= 7) || (f.length >= 2);
            if (p === "CUD3486" || f === "5434" || p === "CUD2903" || f === "5409") return true;
            
            const rejected = isInvalid(p) || isInvalid(f) || p === "RESERVA" || f === "RESERVA" || f === "6372" || (!p && !f);
            if (rejected) {
                if (isInvalid(p) || isInvalid(f)) stats.filteredByInvalidTerm++;
                else if (!p && !f) stats.filteredByNoIdentifier++;
                return false;
            }
            stats.extracted++;
            return true;
          });

          // Safely store debug information
          debugInfo[name] = {
            rowCount: parsedData.length,
            headers: headers,
            validityRow: validityRow,
            sample: parsedData.length > 0 ? parsedData[0] : null,
            stats: stats
          };
          
          return result;
        } catch (e) {
          clearTimeout(timeoutId);
          console.error(`Error processing ${name}:`, e);
          debugInfo[name] = `Exception: ${e instanceof Error ? e.message : String(e)}`;
          return [];
        }
      };

      const allData = await Promise.all([
        fetchAndNormalize("BAYER MT", SHEET_URLS["BAYER MT"]),
        fetchAndNormalize("BAYER GO", SHEET_URLS["BAYER GO"]),
        fetchAndNormalize("CITROSUCO - UBERLANDIA", SHEET_URLS["CITROSUCO - UBERLANDIA"]),
        fetchAndNormalize("CITROSUCO - SÃO PAULO", SHEET_URLS["CITROSUCO - SÃO PAULO"]),
        fetchAndNormalize("DOC_SISTEMA", SHEET_URLS["DOC_SISTEMA"]),
      ]);

      allData.forEach((data, i) => {
        const names = ["BAYER MT", "BAYER GO", "CITROSUCO - UBERLANDIA", "CITROSUCO - SÃO PAULO", "DOC_SISTEMA"];
        console.log(`${names[i]}: Found ${data.length} valid vehicles`);
      });

      const flatData = allData.flat();
      console.log(`Total vehicles before consolidation: ${flatData.length}`);

      // Pre-pass to map fleet numbers to plates to help with missing data (Scoped by Source)
      const fleetToPlate = new Map();
      const isPlateFormat = (s: string) => /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(s) || /^[A-Z]{3}[0-9]{4}$/.test(s);
      
      flatData.forEach(v => {
        if (v.fleet && v.plate && isPlateFormat(v.plate)) {
          const key = `${v.source}-${v.fleet}`;
          fleetToPlate.set(key, v.plate);
        }
      });
 
      // Fill in missing plates if we know them from other rows
      flatData.forEach(v => {
        if (v.fleet && (!v.plate || v.plate === "N/A" || v.plate.length < 3)) {
          const key = `${v.source}-${v.fleet}`;
          const knownPlate = fleetToPlate.get(key);
          if (knownPlate) v.plate = knownPlate;
        }
      });

      // Stage 1: Consolidation by Fleet and Plate (Scoped by Source)
      const consolidatedMap = new Map();
      
      flatData.forEach(v => {
        // Create a key that prefers plate, then fleet, and includes source to prevent cross-source merging
        // For DOC_SISTEMA, we want to be more careful about merging if identifiers are missing
        let key = "";
        if (v.source === "DOCUMENTACAO") {
          // For documentation, we want each document record to be its own row in the table
          // to avoid merging different documents (e.g. IPVA vs Seguro) or different states
          // We use plate/fleet AND the document description/type as the key
          const docType = v.documents[0]?.type || "Documento";
          const docDate = v.documents[0]?.rawExpiryDate || "";
          key = v.plate 
            ? `${v.source}-P-${v.plate}-${docType}-${docDate}` 
            : `${v.source}-F-${v.fleet}-${docType}-${docDate}`;
        } else {
          key = v.plate ? `${v.source}-P-${v.plate}` : `${v.source}-F-${v.fleet}`;
        }

        const existing = consolidatedMap.get(key);
        
        if (!existing) {
          consolidatedMap.set(key, v);
        } else {
          // Merge logic: keep the one with more documents or more recent update
          const existingScore = (existing.documents?.length || 0) + (existing.driver ? 1 : 0);
          const currentScore = (v.documents?.length || 0) + (v.driver ? 1 : 0);
          
          if (currentScore >= existingScore) {
            // Merge documents if they are different
            const docTypes = new Set(existing.documents.map((d: any) => d.type));
            v.documents.forEach((d: any) => {
              // For DOC_SISTEMA, we might have multiple records for the same type (e.g. multiple IPVAs)
              // So we should probably check the date too
              const isDuplicate = existing.documents.some((ed: any) => 
                ed.type === d.type && ed.expiryDate === d.expiryDate
              );
              if (!isDuplicate) {
                existing.documents.push(d);
              }
            });
            consolidatedMap.set(key, { ...v, documents: existing.documents });
          }
        }
      });

      const result = Array.from(consolidatedMap.values());
      console.log(`Final consolidated fleet count: ${result.length}`);
      
      // If result is empty, return debug info to help diagnose
      if (result.length === 0) {
        return res.json({ debug: debugInfo, message: "No data consolidated. Check headers and plate values." });
      }

      res.json(result);
    } catch (error) {
      console.error("Consolidation Error:", error);
      res.status(500).json({ error: "Failed to consolidate fleet data", debug: debugInfo });
    }
  });

  console.log(`Attempting to start server on port ${PORT}...`);
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is now listening on http://0.0.0.0:${PORT}`);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
}

startServer().catch(err => {
  console.error("CRITICAL ERROR: Failed to start server:", err);
  process.exit(1);
});
