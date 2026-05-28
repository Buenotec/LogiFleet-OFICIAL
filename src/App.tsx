import { useState, useEffect, useMemo } from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./lib/firebase";
import { 
  LayoutDashboard, 
  Truck, 
  FileWarning, 
  Map as MapIcon, 
  Search, 
  Bell, 
  Filter,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Menu,
  X,
  Download,
  FileSpreadsheet,
  Printer,
  FileText,
  Settings,
  Mail,
  MessageSquare,
  ShieldCheck,
  Send,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Layers
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { format, isAfter, isBefore, addDays, parseISO, subHours, differenceInDays, parse, startOfDay, isValid } from "date-fns";
import Papa from "papaparse";
import { cn } from "@/src/lib/utils";
import type { Vehicle, FleetStats } from "./types";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  ComposedChart,
  Line,
  Area,
  LabelList
} from 'recharts';

import MapTab from "./components/MapTab";

interface MultiSelectProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
  formatOption?: (option: string) => string;
}

function MultiSelect({ label, options, selected, onChange, placeholder = "Todos", formatOption, className }: MultiSelectProps & { className?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [filterText, setFilterText] = useState("");

  const filteredOptions = useMemo(() => {
    return options.filter(opt => {
      const displayStr = formatOption ? formatOption(opt) : opt;
      return displayStr.toLowerCase().includes(filterText.toLowerCase());
    });
  }, [options, filterText, formatOption]);

  const toggleOption = (option: string) => {
    if (selected.includes(option)) {
      onChange(selected.filter(item => item !== option));
    } else {
      onChange([...selected, option]);
    }
  };

  const isAllSelected = selected.length === options.length && options.length > 0;

  return (
    <div className={cn("space-y-2 relative", className)}>
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
      <div 
        className={cn(
          "bg-white border border-slate-200 rounded-2xl px-4 py-3 text-sm outline-none cursor-pointer flex items-center justify-between transition-all shadow-sm hover:border-blue-300 min-h-[48px]",
          isOpen && "ring-4 ring-blue-500/10 border-blue-500"
        )}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={cn("truncate", selected.length === 0 ? "text-slate-400" : "text-slate-900 font-bold")}>
          {selected.length === 0 ? placeholder : selected.length === options.length ? "Todos Selecionados" : `${selected.length} Selecionados`}
        </span>
        <motion.div animate={{ rotate: isOpen ? 180 : 0 }}>
          <ChevronDown size={16} className="text-slate-400" />
        </motion.div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="absolute top-full left-0 right-0 mt-3 bg-white border border-slate-200 rounded-3xl shadow-2xl z-50 max-h-[400px] overflow-hidden flex flex-col min-w-[280px]"
            >
              <div className="p-4 border-b border-slate-100 space-y-3 bg-slate-50/50">
                <div className="flex items-center justify-between gap-2">
                  <button 
                    onClick={() => onChange(options)}
                    className="text-[10px] font-black text-blue-600 uppercase tracking-widest px-3 py-1.5 hover:bg-blue-100/50 rounded-xl transition-all"
                  >
                    Marcar Todos
                  </button>
                  <button 
                    onClick={() => onChange([])}
                    className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-3 py-1.5 hover:bg-slate-200/50 rounded-xl transition-all"
                  >
                    Desmarcar
                  </button>
                </div>
                <div className="relative group">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={14} />
                  <input 
                    type="text" 
                    placeholder="Pesquisar opções..."
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-medium placeholder:text-slate-400"
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              </div>
              <div className="overflow-y-auto py-2 px-1 scrollbar-hide max-h-[400px]">
                {filteredOptions.length > 0 ? filteredOptions.map((option) => {
                  const isSelected = selected.includes(option);
                  return (
                    <div 
                      key={option}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleOption(option);
                      }}
                      className={cn(
                        "mx-1 px-4 py-3 text-xs cursor-pointer flex items-center gap-3 transition-all rounded-xl relative group/item mb-0.5",
                        isSelected ? "bg-blue-50 text-blue-700 font-black shadow-sm shadow-blue-100/50" : "hover:bg-slate-50 text-slate-600 font-medium"
                      )}
                    >
                      <div className={cn(
                        "w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-all shrink-0",
                        isSelected ? "bg-blue-600 border-blue-600 scale-110 shadow-md shadow-blue-200" : "border-slate-200 bg-white group-hover/item:border-blue-300"
                      )}>
                        {isSelected && <Plus size={14} className="text-white rotate-45" />}
                      </div>
                      <span className="truncate flex-1">{formatOption ? formatOption(option) : option}</span>
                      {isSelected && (
                        <motion.div 
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="w-1.5 h-1.5 rounded-full bg-blue-600"
                        />
                      )}
                    </div>
                  );
                }) : (
                  <div className="py-12 flex flex-col items-center gap-3 text-slate-400">
                    <Search size={24} className="opacity-20" />
                    <span className="text-xs font-black uppercase tracking-widest">Nada encontrado</span>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

const DOC_SISTEMA_COLUMNS = [
  "Frota", "Placa", "Pedido", "Vencimento", "Pagamento", "Razão Social", "Descrição",
  "Documento", "Observações", "Parcela", "Valor"
];

const formatBRDate = (val: any) => {
  if (!val || typeof val !== 'string') return val;
  
  // Handle ISO format: 2026-04-23T...
  if (/^\d{4}-\d{2}-\d{2}/.test(val)) {
    const parts = val.split('T')[0].split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d}/${m}/${y}`;
    }
  }
  
  // Handle M/D/YYYY or MM/DD/YYYY format: 4/23/2026 or 04/23/2026
  const usMatch = val.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (usMatch) {
    const p1 = parseInt(usMatch[1]);
    const p2 = parseInt(usMatch[2]);
    const y = usMatch[3];
    
    if (p1 <= 12 && p2 > 12) {
      const m = p1.toString().padStart(2, '0');
      const d = p2.toString().padStart(2, '0');
      return `${d}/${m}/${y}`;
    }
  }
  
  return val;
};

const getDaysRemaining = (expiryDate: string) => {
  if (!expiryDate) return 0;
  const parts = expiryDate.split('/');
  if (parts.length !== 3) return 0;
  const d = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffTime = d.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

const formatDaysRemain = (dateStr: string) => {
  const days = getDaysRemaining(dateStr);
  if (days < 0) return `Vencido há ${Math.abs(days)}d`;
  if (days === 0) return 'Vence Hoje';
  return `Vence em ${days}d`;
};

export default function App() {
  const [fleet, setFleet] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [isStaticMode, setIsStaticMode] = useState(false);
  const [serverStarting, setServerStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"dashboard" | "licencas_detalhadas" | "licencas_documentos" | "map" | "settings">("dashboard");
  const [activeDashboardSubTab, setActiveDashboardSubTab] = useState<"licencas" | "documentacao">("licencas");
  const [showMapFilters, setShowMapFilters] = useState(true);
  const [activeSettingsTab, setActiveSettingsTab] = useState("geral");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOperation, setSelectedOperation] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState<string[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<string[]>([]);

  // Dashboard Licenças filters
  const [selectedPlatesLic, setSelectedPlatesLic] = useState<string[]>([]);
  const [selectedStatusLic, setSelectedStatusLic] = useState<string[]>([]);
  const [selectedFleetStatusLic, setSelectedFleetStatusLic] = useState<string[]>([]);
  const [selectedOperationsLic, setSelectedOperationsLic] = useState<string[]>([]);
  const [selectedCitiesLic, setSelectedCitiesLic] = useState<string[]>([]);
  const [isDashLicFilterVisible, setIsDashLicFilterVisible] = useState(false);

  // Dashboard Documentação filters
  const [selectedPlatesDocDash, setSelectedPlatesDocDash] = useState<string[]>([]);
  const [selectedStatusDocDash, setSelectedStatusDocDash] = useState<string[]>([]);
  const [selectedFleetStatusDocDash, setSelectedFleetStatusDocDash] = useState<string[]>([]);
  const [selectedFleetDocDash, setSelectedFleetDocDash] = useState<string[]>([]);
  const [selectedDescDocDash, setSelectedDescDocDash] = useState<string[]>([]);
  const [isDashDocFilterVisible, setIsDashDocFilterVisible] = useState(false);
  const [exibirDocsSemPlaca, setExibirDocsSemPlaca] = useState(true);

  // Documentação specific filters
  const [selectedEmpresa, setSelectedEmpresa] = useState<string[]>([]);
  const [selectedRazaoSocial, setSelectedRazaoSocial] = useState<string[]>([]);
  const [selectedEstado, setSelectedEstado] = useState<string[]>([]);
  const [selectedFleetDoc, setSelectedFleetDoc] = useState<string[]>([]);
  const [selectedPlateDoc, setSelectedPlateDoc] = useState<string[]>([]);
  const [selectedDescDoc, setSelectedDescDoc] = useState<string[]>([]);
  const [selectedObsDoc, setSelectedObsDoc] = useState<string[]>([]);
  const [selectedVencimentoDoc, setSelectedVencimentoDoc] = useState<string[]>([]);
  const [selectedPagamentoDoc, setSelectedPagamentoDoc] = useState<string[]>([]);
  const [selectedParcelaDoc, setSelectedParcelaDoc] = useState<string[]>([]);
  const [selectedStatusDoc, setSelectedStatusDoc] = useState<string[]>([]);
  const [isFilterVisible, setIsFilterVisible] = useState(true);
  const [isParcelaUnica, setIsParcelaUnica] = useState(false);
  const [isPagos100, setIsPagos100] = useState(false);
  const [originCity, setOriginCity] = useState<string>("");
  const [destinationCity, setDestinationCity] = useState<string>("");
  const [routeDistance, setRouteDistance] = useState<number | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem('logifleet_settings');
    const defaultSettings = {
      companyName: "LogiFleet",
      timezone: "Brasília (GMT-3)",
      refreshInterval: 60,
      alertAttention: 30,
      alertCritical: 7,
      showLogo: true,
      logoUrl: "https://raw.githubusercontent.com/Buenotec/Logo_UNI/refs/heads/main/logo_uni.png",
      notifications: {
        email: true,
        push: true,
        weekly: true,
        whatsapp: true
      },
      notificationEmails: ["diretoria@uni.com.br"],
      notificationWhatsapps: ["5511999999999"],
      reportFrequency: "weekly",
      lastSentDate: null as string | null,
      requiredDocuments: ["CRLV", "ANTT", "CRONOTACÓGRAFO", "CIV", "CIPP", "OPP"],
      exportFormat: 'PDF Gerencial',
      includeCharts: true,
      digitalSignature: false,
      twoFactor: false,
      auditLogs: true
    };
    
    if (saved) {
      try {
        return { ...defaultSettings, ...JSON.parse(saved) };
      } catch (e) {
        return defaultSettings;
      }
    }
    return defaultSettings;
  });

  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    const settingsDocRef = doc(db, "settings", "global");
    const unsubscribeSnapshot = onSnapshot(settingsDocRef, (snapshot) => {
      if (snapshot.exists()) {
        const remoteData = snapshot.data();
        setSettings((prev: any) => {
          const prevStr = JSON.stringify(prev);
          const nextStr = JSON.stringify({ ...prev, ...remoteData });
          if (prevStr !== nextStr) {
            return { ...prev, ...remoteData };
          }
          return prev;
        });
      }
      setSettingsLoaded(true);
    }, (error) => {
      setSettingsLoaded(true);
      handleFirestoreError(error, OperationType.GET, "settings/global");
    });

    return () => {
      unsubscribeSnapshot();
    };
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;

    localStorage.setItem('logifleet_settings', JSON.stringify(settings));

    const timeoutId = setTimeout(async () => {
      try {
        const settingsDocRef = doc(db, "settings", "global");
        await setDoc(settingsDocRef, settings);
      } catch (e) {
        handleFirestoreError(e, OperationType.WRITE, "settings/global");
      }
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [settings, settingsLoaded]);

  const UNI_LOGO = "https://raw.githubusercontent.com/Buenotec/Logo_UNI/refs/heads/main/logo_uni.png"; 

  const clientClassifyDocument = (expiryDateStr: string) => {
    if (!expiryDateStr || typeof expiryDateStr !== 'string' || expiryDateStr.trim() === "" || expiryDateStr.toLowerCase().includes("definir")) {
      return { status: 'ok' as const, daysRemaining: 999 };
    }

    const cleanStr = expiryDateStr.trim().replace(/-/g, '/').replace(/\./g, '/');
    const today = startOfDay(new Date());
    let expiryDate: Date | null = null;

    const formats = [
      "dd/MM/yyyy",
      "d/M/yyyy",
      "dd/MM/yy",
      "d/M/yy",
      "yyyy/MM/dd",
      "MM/dd/yyyy",
      "M/d/yyyy"
    ];
    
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
      const match = cleanStr.match(/(?:^|\s|-)(\d{1,2})\/(\d{2,4})$/);
      if (match) {
        const month = parseInt(match[1]);
        let year = parseInt(match[2]);
        if (year < 100) year += 2000; 
        if (month >= 1 && month <= 12) {
          expiryDate = startOfDay(new Date(year, month, 0)); 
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
  };

  const getValClient = (row: any, keys: string[]) => {
    const rowKeys = Object.keys(row);
    const normalizedSearchKeys = keys.map(k => k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim());
    
    for (const search of normalizedSearchKeys) {
      for (const actualKey of rowKeys) {
        const normalizedActual = actualKey.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        if (normalizedActual === search) {
          const val = row[actualKey];
          if (val !== undefined && val !== null && val.toString().trim() !== "") return val.toString().trim();
        }
      }
    }
    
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

  const fetchAndNormalizeClient = async (name: string, url: string) => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch ${name}`);
    }
    let csvText = await response.text();
    csvText = csvText.trim();
    if (csvText.includes("<!DOCTYPE html>") || csvText.includes("<html")) {
      throw new Error(`${name} returned HTML instead of CSV`);
    }

    const rawParsed = Papa.parse(csvText, { 
      skipEmptyLines: 'greedy',
      transform: (val) => val.trim()
    });
    const rows = rawParsed.data as string[][];
    if (rows.length < 1) return [];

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

    const headers = rows[headerRowIndex].map(h => h.trim());
    const validityRow = headerRowIndex > 0 ? rows[headerRowIndex - 1] : [];
    const dataRows = rows.slice(headerRowIndex + 1);

    const parsedData = dataRows.filter(r => r.some(c => c !== "")).map(row => {
      const obj: any = {};
      headers.forEach((h, i) => {
        if (h) obj[h] = row[i] || "";
      });
      return obj;
    });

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
        return "";
      }
      const currentYear = new Date().getFullYear();
      const possibleYears = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1, currentYear + 2].map(String);
      if (possibleYears.includes(result) && cleaned.length === 4) return "";
      return result;
    };

    const cleanObsForFleet = (s: string) => {
      return s
        .replace(/PEDIDO\s*\d+/gi, "")
        .replace(/\d{1,2}\/\d{1,2}\/\d{2,4}/g, "")
        .replace(/\d{1,2}\.\d{1,2}\.\d{2,4}/g, "")
        .replace(/\d{1,2}-\d{1,2}-\d{2,4}/g, "");
    };

    const plateKeys = ["Placa", "placa", "PLATE", "VEICULO", "EQUIPAMENTO", "IDENTIFICACAO", "PLACA/VEICULO", "PLACA CAVALO", "CAVALO"];
    const fleetKeys = ["Frota", "FROTA", "PREFIXO", "Nº FROTA", "NRO FROTA", "FROTA/PREFIXO", "PREFIXO/FROTA", "fleet", "CODIGO", "NUMERO"];

    return parsedData.map((row: any) => {
      let plate = "";
      let fleet = "";

      const rawPlateVal = getValClient(row, plateKeys).toString().trim();
      const rawFleetVal = getValClient(row, fleetKeys).toString().trim();
      const obsVal = getValClient(row, ["Observações", "OBSERVACOES", "OBS", "Observação", "Descrição", "DESCRICAO", "DESC"]).toString().toUpperCase();

      if (countPlates(obsVal) > 1) {
        plate = "";
        fleet = "";
      } else {
        plate = extractPlate(rawPlateVal);
        fleet = rawFleetVal.replace(/^0+/, "");
        if (isLikelyPedido(fleet)) {
          fleet = "";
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

      const lastUpdate = getValClient(row, ["Data Atualização", "updated_at", "Last Update", "Data"]) || new Date().toISOString();
      let docs: any[] = [];

      if (name.startsWith("DOC_SISTEMA")) {
        const pagamento = getValClient(row, ["Pagamento", "PAGAMENTO", "Pag"]);
        const vencimento = getValClient(row, ["Vencimento", "VENCIMENTO", "Venc", "Prox Venc"]);
        const descricao = getValClient(row, ["Descrição", "DESCRICAO", "Desc", "Documento", "_Tipo Documento"]) || "Documento";
        
        const isPaid = (s: string) => {
          if (!s) return false;
          const val = s.toString().trim().toUpperCase();
          return !(val === "" || val === "-" || val.includes("DEFINIR") || val === "NÃO" || val === "NAO");
        };

        const paid = isPaid(pagamento);
        const classification = clientClassifyDocument(paid ? pagamento : vencimento);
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
      } else {
        const docKeys = Object.keys(row).filter(key => {
          const uk = key.toUpperCase();
          return uk.includes("SEGURO") || uk.includes("TACOGRAFO") || uk.includes("VISTORIA") || uk.includes("CNH") || uk.includes("ANTT") || uk.includes("DER") || uk.includes("AGR") || uk.includes("LIBERACAO") || uk.includes("AUTORIZACAO") || uk.includes("REGISTRO") || uk.includes("INSPECAO") || uk.includes("CRV") || uk.includes("CRC") || uk.includes("CRLV") || uk.includes("CIV") || uk.includes("CIPP") || uk.includes("OPP") || uk.includes("LAUDO");
        });

        docs = docKeys.map(key => {
          const val = row[key];
          const classification = clientClassifyDocument(val);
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
        ? docs.reduce((prev, curr) => statusPriority[curr.status as keyof typeof statusPriority] < statusPriority[prev as keyof typeof statusPriority] ? curr.status : prev, 'ok' as any)
        : 'ok';

      let driver = getValClient(row, ["Motorista", "driver", "MOTORISTA"]);
      if (plate === "EFO1936" || fleet === "733") {
        if (driver === "5448") driver = "Jean";
      }

      return {
        id: `${name}-${plate || 'NOPLATE'}-${fleet || 'NOFLEET'}-${Math.random().toString(36).substr(2, 5)}`,
        fleet, plate, driver,
        operation: name,
        client: name.split(" ")[0],
        cityBase: getValClient(row, ["Cidade/Base", "city", "CIDADE", "Base"]),
        vehicleType: getValClient(row, ["Tipo de veículo", "type", "TIPO"]),
        status: getValClient(row, ["Status", "STATUS", "Situação"]) || "Ativo",
        hasBathroom: getValClient(row, ["Banheiro", "BANHEIRO", "WC"]),
        origin: name,
        source: name === "DOC_SISTEMA" ? "DOCUMENTACAO" : "LICENCAS",
        lastUpdate,
        lat: parseFloat(getValClient(row, ["Latitude", "lat", "LAT"]) || "0"),
        lng: parseFloat(getValClient(row, ["Longitude", "lng", "LNG"]) || "0"),
        documents: docs,
        overallStatus,
        extraData: row
      };
    }).filter((v: any) => {
      if (!v) return false;
      const p = (v.plate || "").toUpperCase();
      const f = (v.fleet || "").toString().toUpperCase();
      const invalidTerms = ["OPERANDO", "VAI FICAR", "DEFINIR", "PREFIXO", "PLACA", "FROTA"];
      const isInvalid = (val: string) => {
        const cleaned = val.toUpperCase().trim();
        return invalidTerms.includes(cleaned) || cleaned === "N/A" || cleaned === "NA";
      };
      if (p === "CUD3486" || f === "5434" || p === "CUD2903" || f === "5409") return true;
      
      const rejected = isInvalid(p) || isInvalid(f) || p === "RESERVA" || f === "RESERVA" || f === "6372" || (!p && !f);
      if (rejected) return false;
      return true;
    });
  };

  const fetchFleetDirectlyFromSheets = async () => {
    setIsStaticMode(true);
    setServerStarting(false);
    try {
      const urls = {
        "BAYER MT": "https://docs.google.com/spreadsheets/d/1oMQutBfRI1amf6-E05Q1p3elKzlRpx5a6Qo_zpiXPd4/gviz/tq?tqx=out:csv&sheet=BAYER.%20M.T",
        "BAYER GO": "https://docs.google.com/spreadsheets/d/1oMQutBfRI1amf6-E05Q1p3elKzlRpx5a6Qo_zpiXPd4/gviz/tq?tqx=out:csv&sheet=BAYER%20-%20G.O",
        "CITROSUCO - UBERLANDIA": "https://docs.google.com/spreadsheets/d/1oMQutBfRI1amf6-E05Q1p3elKzlRpx5a6Qo_zpiXPd4/gviz/tq?tqx=out:csv&sheet=CITROSUCO%20-%20UBERLANDIA",
        "CITROSUCO - SÃO PAULO": "https://docs.google.com/spreadsheets/d/1oMQutBfRI1amf6-E05Q1p3elKzlRpx5a6Qo_zpiXPd4/gviz/tq?tqx=out:csv&sheet=CITROSUCO%20-%20S%C3%83O%20PAULO",
        "DOC_SISTEMA": "https://docs.google.com/spreadsheets/d/1_Wy2mIjpz-muAyDmDADm05C4kBUYo7dbVdkAY08MXhQ/gviz/tq?tqx=out:csv&sheet=DOC_SISTEMA_ETL"
      };

      const allData = await Promise.all([
        fetchAndNormalizeClient("BAYER MT", urls["BAYER MT"]),
        fetchAndNormalizeClient("BAYER GO", urls["BAYER GO"]),
        fetchAndNormalizeClient("CITROSUCO - UBERLANDIA", urls["CITROSUCO - UBERLANDIA"]),
        fetchAndNormalizeClient("CITROSUCO - SÃO PAULO", urls["CITROSUCO - SÃO PAULO"]),
        fetchAndNormalizeClient("DOC_SISTEMA", urls["DOC_SISTEMA"]),
      ]);

      const flatData = allData.flat();

      const fleetToPlate = new Map();
      const isPlateFormat = (s: string) => /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(s) || /^[A-Z]{3}[0-9]{4}$/.test(s);
      
      flatData.forEach((v: any) => {
        if (v.fleet && v.plate && isPlateFormat(v.plate)) {
          const key = `${v.source}-${v.fleet}`;
          fleetToPlate.set(key, v.plate);
        }
      });

      flatData.forEach((v: any) => {
        if (v.fleet && (!v.plate || v.plate === "N/A" || v.plate.length < 3)) {
          const key = `${v.source}-${v.fleet}`;
          const knownPlate = fleetToPlate.get(key);
          if (knownPlate) v.plate = knownPlate;
        }
      });

      const consolidatedMap = new Map();
      
      flatData.forEach((v: any) => {
        let key = "";
        if (v.source === "DOCUMENTACAO") {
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
          const existingScore = (existing.documents?.length || 0) + (existing.driver ? 1 : 0);
          const currentScore = (v.documents?.length || 0) + (v.driver ? 1 : 0);
          
          if (currentScore >= existingScore) {
            v.documents.forEach((d: any) => {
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
      if (result.length > 0) {
        setFleet(result);
        setError(null);
      } else {
        throw new Error("No vehicles consolidated");
      }
    } catch (err) {
      console.error("Direct parsing failed:", err);
      setError("Falha na conexão com o servidor de dados.");
    } finally {
      setLoading(false);
    }
  };

  const fetchFleet = async (retryAttempt = 0) => {
    setLoading(true);
    if (retryAttempt === 0) {
      setError(null);
    }
    try {
      const response = await fetch("/api/fleet");
      if (!response.ok) {
        console.warn(`Server error response ${response.status}. Falling back to direct sheet parser.`);
        await fetchFleetDirectlyFromSheets();
        return;
      }
      
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        console.warn("Non-JSON/HTML received from API. Falling back to direct sheet parser.");
        await fetchFleetDirectlyFromSheets();
        return;
      }

      setServerStarting(false);
      setIsStaticMode(false);
      const data = await response.json();
      
      if (data.debug && !Array.isArray(data)) {
        console.log("Debug Info:", data.debug);
        setError(`Nenhum dado consolidado. Verifique as colunas das planilhas. (Encontradas: ${Object.keys(data.debug).map(k => `${k}: ${data.debug[k].rowCount || 0} linhas`).join(", ")})`);
        setFleet([]);
      } else if (Array.isArray(data)) {
        setFleet(data);
      } else {
        console.error("Data is not an array:", data);
        setFleet([]);
      }
      setLoading(false);
    } catch (error) {
      console.error(`Error fetching fleet from API (attempt ${retryAttempt + 1}):`, error);
      if (retryAttempt < 1) {
        const delay = Math.min(2000 * Math.pow(1.5, retryAttempt), 5000);
        console.log(`Failed to fetch fleet. Retrying in ${delay}ms...`);
        setTimeout(() => fetchFleet(retryAttempt + 1), delay);
      } else {
        console.log("Maximum API retries reached. Falling back to direct sheet parser...");
        await fetchFleetDirectlyFromSheets();
      }
    }
  };

  useEffect(() => {
    fetchFleet();
    checkGoogleStatus();
    const interval = setInterval(fetchFleet, settings.refreshInterval * 1000);
    return () => clearInterval(interval);
  }, [settings.refreshInterval]);

  const getAdjustedDate = () => subHours(new Date(), 3);

  const checkGoogleStatus = async (retryCount = 0) => {
    try {
      const response = await fetch("/api/auth/google/status");
      if (!response.ok) {
        if (retryCount < 3) {
          setTimeout(() => checkGoogleStatus(retryCount + 1), 5000);
        }
        return;
      }
      
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        if (retryCount < 3) {
          setTimeout(() => checkGoogleStatus(retryCount + 1), 5000);
        }
        return;
      }

      const data = await response.json();
      setIsGoogleConnected(data.connected);
    } catch (error) {
      console.error("Error checking Google status:", error);
      if (retryCount < 3) {
        setTimeout(() => checkGoogleStatus(retryCount + 1), 5000);
      }
    }
  };

  const handleGoogleConnect = async () => {
    try {
      const response = await fetch("/api/auth/google/url");
      if (!response.ok) {
        let errMsg = `Erro ao obter URL de autenticação: ${response.status}`;
        try {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const errData = await response.json();
            if (errData.error) errMsg = errData.error;
          }
        } catch (_) {}
        throw new Error(errMsg);
      }
      
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("O servidor ainda está iniciando. Por favor, aguarde alguns segundos e tente novamente.");
      }

      const data = await response.json();
      const url = data.url;
      const authWindow = window.open(url, "google_auth", "width=600,height=700");
      
      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type === 'GOOGLE_AUTH_SUCCESS') {
          setIsGoogleConnected(true);
          window.removeEventListener('message', handleMessage);
        }
      };
      window.addEventListener('message', handleMessage);
    } catch (error: any) {
      console.error("Error connecting to Google:", error);
      const isFailedToFetch = error instanceof Error && (error.message.includes("Failed to fetch") || error.message.includes("failed to fetch") || error.message.includes("fetch"));
      const msg = isFailedToFetch 
        ? "Não foi possível se conectar ao servidor. Ele pode estar reiniciando devido a atualizações. Por favor, aguarde 15 segundos e tente novamente."
        : `Erro ao conectar ao Google: ${error instanceof Error ? error.message : String(error)}`;
      alert(msg);
    }
  };

  const saveToGoogleDrive = async () => {
    if (!isGoogleConnected) {
      handleGoogleConnect();
      return;
    }

    setIsUploading(true);
    try {
      // Generate the PDF first
      const doc = await generateBoardReportDoc();
      const pdfBase64 = doc.output('datauristring');
      const fileName = `Relatorio_Diretoria_${format(getAdjustedDate(), "dd-MM-yyyy_HH-mm")}.pdf`;

      const response = await fetch("/api/drive/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pdfBase64, fileName })
      });

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("O servidor ainda está iniciando. Por favor, aguarde alguns segundos e tente novamente.");
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Falha no upload");
      }
      
      const data = await response.json();
      alert(`Relatório salvo com sucesso no Google Drive!`);
      return data.webViewLink;
    } catch (error: any) {
      console.error("Error saving to Drive:", error);
      alert(`Erro ao salvar no Google Drive: ${error.message}`);
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  const generateBoardReportDoc = async () => {
    const doc = new jsPDF({ orientation: 'portrait' });
    
    const baseFleet = activeDashboardSubTab === "licencas" 
      ? filteredDashboardLicFleet 
      : filteredDashboardDocFleet;
    
    // Header
    doc.setFillColor(30, 64, 175);
    doc.rect(0, 0, 210, 40, 'F');
    
    if (settings.showLogo) {
      try {
        await new Promise((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "Anonymous";
          img.onload = () => {
            doc.addImage(img, 'PNG', 10, 5, 30, 30);
            resolve(true);
          };
          img.onerror = reject;
          img.src = settings.logoUrl || UNI_LOGO;
        });
      } catch (e) {
        console.error("Error adding logo to Board Report", e);
      }
    }

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text(settings.companyName.toUpperCase(), 105, 20, { align: "center" });
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text("Relatório Executivo de Frota e Conformidade", 105, 30, { align: "center" });

    // Summary Section
    doc.setTextColor(30, 64, 175);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Resumo Executivo", 20, 55);
    
    doc.setDrawColor(226, 232, 240);
    doc.line(20, 58, 190, 58);

    doc.setFontSize(11);
    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "normal");
    doc.text(`Data do Relatório: ${format(getAdjustedDate(), "dd/MM/yyyy HH:mm")}`, 20, 68);
    doc.text(`Total de Veículos em Operação: ${stats.totalVehicles}`, 20, 75);
    doc.text(`Operações Ativas Monitoradas: ${stats.activeOperations}`, 20, 82);

    // Legend
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text("Legenda de Status:", 130, 68);
    doc.text("• 30 dias = Atenção", 130, 73);
    doc.text("• 7 dias = Crítico", 130, 78);
    doc.text("• 0 dias = Vencido", 130, 83);

    // KPI Cards
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(20, 90, 80, 30, 3, 3, 'F');
    doc.setTextColor(30, 64, 175);
    doc.setFont("helvetica", "bold");
    doc.text("DOCUMENTOS OK", 60, 100, { align: "center" });
    doc.setFontSize(18);
    doc.text(`${baseFleet.filter(v => v.overallStatus === 'ok').length}`, 60, 112, { align: "center" });

    doc.setFillColor(254, 242, 242);
    doc.roundedRect(110, 90, 80, 30, 3, 3, 'F');
    doc.setTextColor(220, 38, 38);
    doc.setFontSize(11);
    doc.text("VENCIDOS / CRÍTICOS", 150, 100, { align: "center" });
    doc.setFontSize(18);
    doc.text(`${stats.expiredDocs + stats.expiringDocs}`, 150, 112, { align: "center" });

    // Distribution Table
    doc.setTextColor(30, 64, 175);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Distribuição por Operação", 20, 135);

    const opData = operations.map(op => [
      op,
      baseFleet.filter(v => v.operation === op).length,
      baseFleet.filter(v => v.operation === op && v.overallStatus === 'ok').length,
      baseFleet.filter(v => v.operation === op && (v.overallStatus === 'vencido' || v.overallStatus === 'critico')).length
    ]).filter(row => (row[1] as number) > 0);

    autoTable(doc, {
      head: [["Operação", "Total", "Regular", "Irregular"]],
      body: opData,
      startY: 140,
      theme: 'striped',
      headStyles: { fillColor: [30, 64, 175] },
      styles: { fontSize: 10 }
    });

    // Critical List (Vencidos e Críticos)
    const criticalVehicles = baseFleet
      .filter(v => v.overallStatus === 'vencido' || v.overallStatus === 'critico')
      .map(v => {
        // Find the most critical document
        const criticalDocs = v.documents.filter(d => d.status === 'vencido' || d.status === 'critico');
        const worstDoc = criticalDocs.sort((a, b) => a.daysRemaining - b.daysRemaining)[0];
        
        const earliestDate = worstDoc ? worstDoc.expiryDate : "-";
        const docType = worstDoc ? worstDoc.type : "-";
        const deadline = worstDoc 
          ? (worstDoc.daysRemaining < 0 ? `Vencido (${Math.abs(worstDoc.daysRemaining)}d)` : `${worstDoc.daysRemaining} dias`) 
          : "-";
          
        return [v.plate, v.fleet, v.operation, docType, earliestDate, deadline, v.overallStatus.toUpperCase()];
      });

    if (criticalVehicles.length > 0) {
      doc.addPage();
      doc.setTextColor(220, 38, 38);
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("Veículos com Pendências Críticas e Vencidas", 20, 20);

      autoTable(doc, {
        head: [["Placa", "Frota", "Operação", "Documento", "Vencimento", "Prazo", "Status"]],
        body: criticalVehicles,
        startY: 25,
        headStyles: { fillColor: [220, 38, 38] },
        styles: { fontSize: 8 },
        margin: { bottom: 20 }
      });
    }

    // Attention List
    const attentionVehicles = baseFleet
      .filter(v => v.overallStatus === 'atencao')
      .map(v => {
        const attentionDocs = v.documents.filter(d => d.status === 'atencao');
        const worstDoc = attentionDocs.sort((a, b) => a.daysRemaining - b.daysRemaining)[0];
        
        const earliestDate = worstDoc ? worstDoc.expiryDate : "-";
        const docType = worstDoc ? worstDoc.type : "-";
        const deadline = worstDoc ? `${worstDoc.daysRemaining} dias` : "-";
        
        return [v.plate, v.fleet, v.operation, docType, earliestDate, deadline, v.overallStatus.toUpperCase()];
      });

    if (attentionVehicles.length > 0) {
      doc.addPage();
      doc.setTextColor(245, 158, 11); // Amber-500
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("Veículos em Estado de Atenção", 20, 20);

      autoTable(doc, {
        head: [["Placa", "Frota", "Operação", "Documento", "Vencimento", "Prazo", "Status"]],
        body: attentionVehicles,
        startY: 25,
        headStyles: { fillColor: [245, 158, 11] },
        styles: { fontSize: 8 },
        margin: { bottom: 20 }
      });
    }

    // Footer on all pages
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(`LogiFleet - Relatório de Diretoria | Página ${i} de ${pageCount}`, 105, 285, { align: "center" });
    }

    return doc;
  };

  const exportToExcel = () => {
    const dataToExport = filteredFleet.map(v => {
      if (activeTab === "licencas_documentos") {
        const row: any = {};
        
        // Include Frota and Placa explicitly
        row["Frota"] = v.fleet || "-";
        row["Placa"] = v.plate || "-";

        DOC_SISTEMA_COLUMNS.forEach(col => {
          // Skip Razão Social as requested, but KEEP Pedido in Excel as per request 5
          if (col === "Razão Social" || col === "Frota" || col === "Placa") return;

          let val = v.extraData?.[col];
          if (val === undefined || val === null || val === "") {
            const normalizedCol = col.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
            const foundKey = Object.keys(v.extraData || {}).find(k => 
              k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() === normalizedCol
            );
            if (foundKey) val = v.extraData[foundKey];
          }

          // Format dates for Excel too
          if (col === "Vencimento" || col === "Pagamento") {
            val = formatBRDate(val || "-");
          }

          // Summarize Observations
          if (col === "Observações" && val && val.length > 50) {
            val = val.substring(0, 47) + "...";
          }

          row[col] = val || "-";
        });
        return row;
      }

      const row: any = {
        "Frota": v.fleet,
        "Placa": v.plate,
        "Operação": v.operation,
        "Motorista": v.driver,
        "Banheiro": v.hasBathroom || "N/A",
        "Cidade/Base": v.cityBase,
        "Status": v.status
      };
      
      v.documents.forEach(doc => {
        row[`${doc.type} - Vencimento`] = doc.expiryDate;
        row[`${doc.type} - Dias`] = doc.daysRemaining === 999 ? "N/A" : doc.daysRemaining;
        row[`${doc.type} - Status`] = doc.status.toUpperCase();
      });
      
      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, activeTab === "licencas_documentos" ? "Documentação" : "Frota");
    XLSX.writeFile(workbook, `Relatorio_${activeTab === "licencas_documentos" ? "Documentacao" : "Frota"}_${format(new Date(), "dd-MM-yyyy")}.xlsx`);
  };

  const exportToPDF = async () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    const pageWidth = doc.internal.pageSize.getWidth();
    
    if (settings.showLogo) {
      try {
        await new Promise((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "Anonymous";
          img.onload = () => {
            doc.addImage(img, 'PNG', pageWidth - 40, 5, 30, 30);
            resolve(true);
          };
          img.onerror = reject;
          img.src = settings.logoUrl || UNI_LOGO;
        });
      } catch (e) {
        console.error("Error adding logo to PDF", e);
      }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(30, 64, 175);
    doc.text(settings.companyName, 14, 15);
    
    doc.setFontSize(14);
    doc.setTextColor(71, 85, 105);
    doc.text(activeTab === "licencas_documentos" ? "Relatório de Documentação do Sistema" : "Relatório Gerencial de Frota e Documentação", 14, 22);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text(`Gerado em: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, 14, 28);

    // Managerial Summary
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 35, pageWidth - 28, 25, 3, 3, 'F');
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 64, 175);
    doc.text("RESUMO EXECUTIVO", 20, 42);
    
    const summaryItems = [
      { label: "Total Veículos", value: filteredFleet.length, color: [30, 64, 175] },
      { label: "Status OK", value: filteredFleet.filter(v => v.overallStatus === 'ok').length, color: [34, 197, 94] },
      { label: "Em Atenção", value: filteredFleet.filter(v => v.overallStatus === 'atencao').length, color: [245, 158, 11] },
      { label: "Críticos", value: filteredFleet.filter(v => v.overallStatus === 'critico').length, color: [249, 115, 22] },
      { label: "Vencidos", value: filteredFleet.filter(v => v.overallStatus === 'vencido').length, color: [239, 68, 68] }
    ];
    
    summaryItems.forEach((item, index) => {
      const x = 20 + (index * 55);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(item.label, x, 48);
      doc.setFontSize(12);
      doc.setTextColor(item.color[0], item.color[1], item.color[2]);
      doc.text(item.value.toString(), x, 54);
    });

    let headers: string[];
    let tableData: any[][];

    if (activeTab === "licencas_documentos") {
      headers = ["Frota", "Placa", "Vencimento", "Pagamento", "Descrição", "Documento", "Observações", "Parcela", "Valor"];
      tableData = filteredFleet.map(v => {
        const getVal = (col: string) => {
          let val = v.extraData?.[col];
          if (val === undefined || val === null || val === "") {
            const normalizedCol = col.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
            const foundKey = Object.keys(v.extraData || {}).find(k => 
              k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() === normalizedCol
            );
            if (foundKey) val = v.extraData[foundKey];
          }
          return val;
        };

        const frota = String(v.fleet || "-");
        const placa = String(v.plate || "-");
        const venc = formatBRDate(getVal("Vencimento") || "-");
        const pag = formatBRDate(getVal("Pagamento") || "-");
        const desc = String(getVal("Descrição") || "-");
        const docName = String(getVal("Documento") || "-");
        const parcela = String(getVal("Parcela") || "-");
        const valor = String(getVal("Valor") || "-");
        
        let obs = String(getVal("Observações") || "-");
        // Abbreviate/Summarize long observations to keep layout clean
        if (obs && obs.length > 40) {
          obs = obs.substring(0, 37) + "...";
        }

        return [frota, placa, venc, pag, desc, docName, obs, parcela, valor];
      });
    } else {
      const tableHeaders = ["Frota", "Placa", "Operação", "Motorista", "Banheiro", "Status"];
      const docTypes = visibleDocumentTypes.map(d => d.type);
      headers = [...tableHeaders, ...docTypes];

      tableData = filteredFleet.map(v => {
        const row = [v.fleet, v.plate, v.operation, v.driver, v.hasBathroom || "-", v.overallStatus.toUpperCase()];
        docTypes.forEach(type => {
          const d = v.documents.find(doc => doc.type === type);
          row.push(d ? d.expiryDate : "-");
        });
        return row;
      });
    }

    autoTable(doc, {
      head: [headers],
      body: tableData,
      startY: 65,
      styles: { 
        fontSize: headers.length > 15 ? 4 : 6, 
        cellPadding: 1, 
        overflow: 'linebreak',
        valign: 'middle'
      },
      headStyles: { 
        fillColor: [30, 64, 175], 
        textColor: [255, 255, 255], 
        fontStyle: 'bold',
        halign: 'center',
        fontSize: headers.length > 15 ? 4 : 6,
        minCellHeight: 10
      },
      columnStyles: activeTab === "licencas_documentos" ? {
        0: { cellWidth: 12 }, // Frota
        1: { cellWidth: 15 }, // Placa
        2: { cellWidth: 20 }, // Vencimento
        3: { cellWidth: 20 }, // Pagamento
        4: { cellWidth: 35 }, // Descrição
        5: { cellWidth: 15 }, // Documento
        6: { cellWidth: 'auto' }, // Observações
        7: { cellWidth: 12 }, // Parcela
        8: { cellWidth: 15 }  // Valor
      } : {
        0: { cellWidth: 12 }, // Frota
        1: { cellWidth: 18 }, // Placa
        2: { cellWidth: 25 }, // Operação
        3: { cellWidth: 35 }, // Motorista
        4: { cellWidth: 15, halign: 'center' }, // Banheiro
        5: { cellWidth: 15, halign: 'center' }  // Status
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { top: 65, left: 5, right: 5 },
      didParseCell: (data) => {
        if (!activeTab.includes("docs") && data.section === 'body' && data.column.index === 5) {
          const val = data.cell.raw as string;
          if (val === 'OK') data.cell.styles.textColor = [34, 197, 94];
          if (val === 'ATENCAO') data.cell.styles.textColor = [245, 158, 11];
          if (val === 'CRITICO') data.cell.styles.textColor = [249, 115, 22];
          if (val === 'VENCIDO') data.cell.styles.textColor = [239, 68, 68];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });

    doc.save(`Relatorio_${activeTab === "licencas_documentos" ? "Documentacao" : "Frota"}_${format(new Date(), "dd-MM-yyyy")}.pdf`);
  };

  const exportBoardReport = async () => {
    const doc = await generateBoardReportDoc();
    doc.save(`Relatorio_Diretoria_${format(new Date(), "dd-MM-yyyy")}.pdf`);
  };

  const exportAlertsPDF = async (sourceFilter?: "LICENCAS" | "DOCUMENTACAO") => {
    const doc = new jsPDF({ orientation: 'portrait' });
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header
    doc.setFillColor(30, 64, 175);
    doc.rect(0, 0, pageWidth, 40, 'F');

    if (settings.showLogo) {
      try {
        await new Promise((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "Anonymous";
          img.onload = () => {
            doc.addImage(img, 'PNG', 10, 5, 30, 30);
            resolve(true);
          };
          img.onerror = reject;
          img.src = settings.logoUrl || UNI_LOGO;
        });
      } catch (e) {
        console.error("Error adding logo to Alerts Report", e);
      }
    }

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    const title = sourceFilter === "LICENCAS" ? "RELATÓRIO DE ALERTAS - LICENÇAS" : 
                  sourceFilter === "DOCUMENTACAO" ? "RELATÓRIO DE ALERTAS - DOCUMENTAÇÃO" : 
                  "RELATÓRIO DE ALERTAS RECENTES";
    doc.text(title, pageWidth / 2, 20, { align: "center" });
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Gerado em: ${format(new Date(), "dd/MM/yyyy HH:mm")}`, pageWidth / 2, 30, { align: "center" });

    const baseFleet = sourceFilter === "DOCUMENTACAO" ? filteredDashboardDocFleet : 
                      sourceFilter === "LICENCAS" ? filteredDashboardLicFleet :
                      [...filteredDashboardLicFleet, ...filteredDashboardDocFleet];
    const alertsData = baseFleet
      .flatMap(v => v.documents.map(d => ({ ...d, vehicle: v })))
      .filter(d => d.status !== 'ok')
      .sort((a, b) => {
        const priority = { vencido: 0, critico: 1, atencao: 2, ok: 3 };
        return priority[a.status] - priority[b.status] || a.daysRemaining - b.daysRemaining;
      })
      .map(alert => [
        alert.type,
        alert.vehicle.operation,
        alert.vehicle.plate,
        alert.vehicle.fleet,
        alert.status.toUpperCase(),
        alert.daysRemaining === 999 ? "N/A" : (alert.daysRemaining < 0 ? `Há ${Math.abs(alert.daysRemaining)} dias` : `Em ${alert.daysRemaining} dias`),
        alert.expiryDate
      ]);

    autoTable(doc, {
      head: [["Documento", "Operação", "Placa", "Frota", "Status", "Prazo", "Vencimento"]],
      body: alertsData,
      startY: 50,
      theme: 'grid',
      headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255] },
      styles: { fontSize: 8 },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 4) {
          const status = data.cell.raw as string;
          if (status === 'VENCIDO') data.cell.styles.textColor = [239, 68, 68];
          if (status === 'CRITICO') data.cell.styles.textColor = [249, 115, 22];
          if (status === 'ATENCAO') data.cell.styles.textColor = [245, 158, 11];
        }
      }
    });

    return doc;
  };

  const handleExportAlerts = async (sourceFilter?: "LICENCAS" | "DOCUMENTACAO") => {
    const doc = await exportAlertsPDF(sourceFilter);
    const fileName = sourceFilter === "LICENCAS" ? "Alertas_Licencas" : 
                     sourceFilter === "DOCUMENTACAO" ? "Alertas_Documentacao" : "Alertas_Recentes";
    doc.save(`${fileName}_${format(new Date(), "dd-MM-yyyy")}.pdf`);
  };

  const handlePrintAlerts = async (sourceFilter?: "LICENCAS" | "DOCUMENTACAO") => {
    const doc = await exportAlertsPDF(sourceFilter);
    doc.autoPrint();
    window.open(doc.output('bloburl'), '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShareEmail = async (driveLink?: string) => {
    if (!settings.notifications.email) {
      return;
    }

    // If we have a PDF and SendGrid is configured, we can send it via API
    try {
      const doc = await generateBoardReportDoc();
      const pdfBase64 = doc.output('datauristring');
      const fileName = `Relatorio_Diretoria_${format(new Date(), "dd-MM-yyyy")}.pdf`;

      const response = await fetch("/api/send-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pdfBase64,
          fileName,
          recipients: settings.notificationEmails,
          driveLink
        })
      });

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("O servidor ainda está iniciando.");
      }

      if (response.ok) {
        alert("E-mail enviado com sucesso via SendGrid!");
        return;
      }
    } catch (error) {
      console.error("Error sending via SendGrid, falling back to mailto:", error);
    }

    // Fallback to mailto if SendGrid fails or isn't configured
    const subject = encodeURIComponent(`Relatório Executivo de Frota - ${settings.companyName}`);
    const body = encodeURIComponent(`Olá,\n\nSegue o relatório executivo da frota e conformidade atualizado em ${format(getAdjustedDate(), "dd/MM/yyyy HH:mm")}.${driveLink ? `\n\nLink do Google Drive: ${driveLink}` : ''}\n\nResumo:\n- Total Veículos: ${stats.totalVehicles}\n- Pendências Críticas/Vencidas: ${stats.expiredDocs + stats.expiringDocs}\n\nAtenciosamente,\nEquipe de Gestão de Frota`);
    
    const emails = settings.notificationEmails?.join(',') || '';
    window.location.href = `mailto:${emails}?subject=${subject}&body=${body}`;
  };

  const handleShareWhatsApp = (driveLink?: string) => {
    if (!settings.notifications.whatsapp) {
      return;
    }
    const text = encodeURIComponent(`*Relatório Executivo de Frota - ${settings.companyName}*\n\nData: ${format(getAdjustedDate(), "dd/MM/yyyy HH:mm")}\n\n*Resumo:*\n- Total Veículos: ${stats.totalVehicles}\n- Pendências Críticas/Vencidas: ${stats.expiredDocs + stats.expiringDocs}\n\n${driveLink ? `*Link do Relatório:* ${driveLink}\n\n` : ''}_Gerado pelo sistema LogiFleet_`);
    
    const firstWhatsapp = settings.notificationWhatsapps?.[0] || '';
    window.open(`https://wa.me/${firstWhatsapp}?text=${text}`, '_blank');
    
    if (settings.notificationWhatsapps?.length > 1) {
      alert(`O resumo foi preparado para o primeiro contato. Para os outros ${settings.notificationWhatsapps.length - 1} contatos, utilize o disparo manual.`);
    }
  };

  const handleManualTrigger = (driveLink?: string) => {
    if (!settings.notifications.email && !settings.notifications.whatsapp) {
      return;
    }

    if (settings.notifications.email) {
      handleShareEmail(driveLink);
    }
    
    if (settings.notifications.whatsapp) {
      settings.notificationWhatsapps?.forEach((num, index) => {
        setTimeout(() => {
          const text = encodeURIComponent(`*Relatório Executivo de Frota - ${settings.companyName}*\n\nData: ${format(getAdjustedDate(), "dd/MM/yyyy HH:mm")}\n\n*Resumo:*\n- Total Veículos: ${stats.totalVehicles}\n- Pendências Críticas/Vencidas: ${stats.expiredDocs + stats.expiringDocs}\n\n${driveLink ? `*Link do Relatório:* ${driveLink}\n\n` : ''}_Gerado pelo sistema LogiFleet_`);
          window.open(`https://wa.me/${num}?text=${text}`, '_blank');
        }, (index + 1) * 1000);
      });
    }
  };

  const handleAutoSendPDF = async () => {
    // 1. Generate PDF and Upload to Drive if connected
    let driveLink = undefined;
    if (isGoogleConnected) {
      driveLink = await saveToGoogleDrive();
    } else {
      // Just download if not connected to drive
      exportBoardReport();
    }
    
    // 2. Trigger sharing logic with the link
    setTimeout(() => {
      handleManualTrigger(driveLink);
      setSettings(s => ({ ...s, lastSentDate: new Date().toISOString() }));
    }, 2000);
  };

  // Documentação specific memos - Dynamic based on other filters
  const docBaseFleet = useMemo(() => {
    let base = fleet.filter(v => v.source === "DOCUMENTACAO").map(v => {
      const isSeguro = (v.extraData?.["Descrição"] || "").toUpperCase().includes("SEGURO") || 
                       (v.extraData?.["Documento"] || "").toUpperCase().includes("SEGURO");
      if (isSeguro) {
        return { ...v, fleet: "", plate: "" };
      }
      return v;
    });

    if (isParcelaUnica) {
      const uniqueDocs: Record<string, Vehicle> = {};
      base.forEach(v => {
        const plate = v.plate || "NO_PLATE";
        const desc = v.extraData?.["Descrição"] || "NO_DESC";
        const key = `${plate}-${desc}`;
        
        if (!uniqueDocs[key]) {
          uniqueDocs[key] = v;
        } else {
          const currentDoc = v.documents[0];
          const existingDoc = uniqueDocs[key].documents[0];
          
          if (currentDoc && existingDoc) {
            const parseDate = (d: string) => {
              const parts = d.split('/');
              if (parts.length === 3) return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
              return new Date(0);
            };
            
            if (parseDate(currentDoc.expiryDate) > parseDate(existingDoc.expiryDate)) {
              uniqueDocs[key] = v;
            }
          }
        }
      });
      base = Object.values(uniqueDocs);
    }

    return base;
  }, [fleet, isParcelaUnica]);

  const platesLicOpts = useMemo(() => {
    return Array.from(new Set(fleet.filter(v => v.source === "LICENCAS").map(v => v.plate))).filter(Boolean).sort();
  }, [fleet]);

  const statusFrotaLicOpts = useMemo(() => {
    return Array.from(new Set(fleet.filter(v => v.source === "LICENCAS").map(v => v.status))).filter(Boolean).sort();
  }, [fleet]);

  const platesDocDash = useMemo(() => {
    return Array.from(new Set(docBaseFleet.map(v => v.plate || "Vázio"))).sort();
  }, [docBaseFleet]);

  const statusFrotaDashOpts = useMemo(() => {
    return Array.from(new Set(docBaseFleet.map(v => v.status))).filter(Boolean).sort();
  }, [docBaseFleet]);

  const fleetDocDashOpts = useMemo(() => {
    return Array.from(new Set(docBaseFleet.map(v => v.fleet || "Vázio"))).sort();
  }, [docBaseFleet]);

  const descDocDashOpts = useMemo(() => {
    return Array.from(new Set(docBaseFleet.map(v => v.extraData?.["Descrição"]))).filter(Boolean).sort();
  }, [docBaseFleet]);

  const statusDocDashOpts = ['vencido', 'critico', 'atencao', 'ok'];

  const filteredDashboardLicFleet = useMemo(() => {
    let base = fleet.filter(v => v.source === "LICENCAS");

    return base.filter(v => {
      const matchesSearch = !searchTerm ? true : (
        (v.plate || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.driver || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.operation || "").toLowerCase().includes(searchTerm.toLowerCase())
      );

      const matchesPlate = selectedPlatesLic.length === 0 || selectedPlatesLic.includes(v.plate);
      const matchesStatus = selectedStatusLic.length === 0 || selectedStatusLic.includes(v.overallStatus);
      const matchesFleetStatus = selectedFleetStatusLic.length === 0 || selectedFleetStatusLic.includes(v.status);
      const matchesOperation = selectedOperationsLic.length === 0 || selectedOperationsLic.includes(v.operation);
      const matchesCity = selectedCitiesLic.length === 0 || selectedCitiesLic.includes(v.cityBase);

      return matchesSearch && matchesPlate && matchesStatus && matchesFleetStatus && matchesOperation && matchesCity;
    });
  }, [fleet, searchTerm, selectedPlatesLic, selectedStatusLic, selectedFleetStatusLic, selectedOperationsLic, selectedCitiesLic]);

  const filteredDashboardDocFleet = useMemo(() => {
    let base = [...docBaseFleet];

    if (!exibirDocsSemPlaca) {
      base = base.filter(v => v.plate && v.plate.trim() !== "" && v.plate !== "Vázio");
    }

    return base.filter(v => {
      const matchesSearch = !searchTerm ? true : (
        (v.plate || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.extraData?.["Descrição"] || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.extraData?.["Pedido"] || "").toLowerCase().includes(searchTerm.toLowerCase())
      );

      const matchesPlate = selectedPlatesDocDash.length === 0 || selectedPlatesDocDash.includes(v.plate || "Vázio");
      const matchesStatus = selectedStatusDocDash.length === 0 || selectedStatusDocDash.includes(v.overallStatus);
      const matchesFleetStatus = selectedFleetStatusDocDash.length === 0 || selectedFleetStatusDocDash.includes(v.status);
      const matchesFleet = selectedFleetDocDash.length === 0 || selectedFleetDocDash.includes(v.fleet || "Vázio");
      const matchesDesc = selectedDescDocDash.length === 0 || selectedDescDocDash.includes(v.extraData?.["Descrição"]);

      return matchesSearch && matchesPlate && matchesStatus && matchesFleetStatus && matchesFleet && matchesDesc;
    });
  }, [docBaseFleet, searchTerm, selectedPlatesDocDash, selectedStatusDocDash, selectedFleetStatusDocDash, selectedFleetDocDash, selectedDescDocDash, exibirDocsSemPlaca]);

  const operations = useMemo(() => Array.from(new Set(fleet.filter(v => v.source === "LICENCAS").map(v => v.operation))).sort(), [fleet]);
  const cities = useMemo(() => Array.from(new Set(fleet.filter(v => v.source === "LICENCAS").map(v => v.cityBase))).filter(Boolean).sort(), [fleet]);
  const drivers = useMemo(() => Array.from(new Set(fleet.filter(v => v.source === "LICENCAS").map(v => v.driver))).filter(Boolean).sort(), [fleet]);

  const empresas = useMemo(() => Array.from(new Set(docBaseFleet.map(v => v.extraData?.["Empresa"]))).filter(Boolean).sort(), [docBaseFleet]);
  const filiais = useMemo(() => Array.from(new Set(docBaseFleet.map(v => v.extraData?.["Filial"]))).filter(Boolean).sort(), [docBaseFleet]);
  const razoesSociais = useMemo(() => Array.from(new Set(docBaseFleet.map(v => v.extraData?.["Razão Social"]))).filter(Boolean).sort(), [docBaseFleet]);
  const estados = useMemo(() => Array.from(new Set(docBaseFleet.map(v => v.extraData?.["Estado"]))).filter(Boolean).sort(), [docBaseFleet]);

  const frotasDoc = useMemo(() => {
    const filtered = docBaseFleet.filter(v => {
      if (!exibirDocsSemPlaca) {
        if (!v.plate || v.plate.trim() === "" || v.plate === "Vázio") return false;
      }
      const matchesPlate = selectedPlateDoc.length === 0 || selectedPlateDoc.includes(v.plate || "Vázio");
      const matchesDesc = selectedDescDoc.length === 0 || selectedDescDoc.includes(v.extraData?.["Descrição"]);
      const matchesObs = selectedObsDoc.length === 0 || selectedObsDoc.includes(v.extraData?.["Observações"]);
      const matchesVenc = selectedVencimentoDoc.length === 0 || selectedVencimentoDoc.includes(v.extraData?.["Vencimento"] ? formatBRDate(v.extraData?.["Vencimento"]) : "Vázio");
      const matchesPag = selectedPagamentoDoc.length === 0 || selectedPagamentoDoc.includes(v.extraData?.["Pagamento"] ? formatBRDate(v.extraData?.["Pagamento"]) : "Vázio");
      const matchesPar = selectedParcelaDoc.length === 0 || selectedParcelaDoc.includes(v.extraData?.["Parcela"]);
      const matchesStatus = selectedStatusDoc.length === 0 || selectedStatusDoc.includes(v.overallStatus);
      return matchesPlate && matchesDesc && matchesObs && matchesVenc && matchesPag && matchesPar && matchesStatus;
    });
    const opts = Array.from(new Set(filtered.map(v => v.fleet || "Vázio"))).sort((a: any, b: any) => {
      if (a === "Vázio") return -1;
      if (b === "Vázio") return 1;
      return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
    });
    return opts;
  }, [docBaseFleet, selectedPlateDoc, selectedDescDoc, selectedObsDoc, selectedVencimentoDoc, selectedPagamentoDoc, selectedParcelaDoc, selectedStatusDoc, exibirDocsSemPlaca]);

  const placasDoc = useMemo(() => {
    const filtered = docBaseFleet.filter(v => {
      if (!exibirDocsSemPlaca) {
        if (!v.plate || v.plate.trim() === "" || v.plate === "Vázio") return false;
      }
      const matchesFleet = selectedFleetDoc.length === 0 || selectedFleetDoc.includes(v.fleet || "Vázio");
      const matchesDesc = selectedDescDoc.length === 0 || selectedDescDoc.includes(v.extraData?.["Descrição"]);
      const matchesObs = selectedObsDoc.length === 0 || selectedObsDoc.includes(v.extraData?.["Observações"]);
      const matchesVenc = selectedVencimentoDoc.length === 0 || selectedVencimentoDoc.includes(v.extraData?.["Vencimento"] ? formatBRDate(v.extraData?.["Vencimento"]) : "Vázio");
      const matchesPag = selectedPagamentoDoc.length === 0 || selectedPagamentoDoc.includes(v.extraData?.["Pagamento"] ? formatBRDate(v.extraData?.["Pagamento"]) : "Vázio");
      const matchesPar = selectedParcelaDoc.length === 0 || selectedParcelaDoc.includes(v.extraData?.["Parcela"]);
      const matchesStatus = selectedStatusDoc.length === 0 || selectedStatusDoc.includes(v.overallStatus);
      return matchesFleet && matchesDesc && matchesObs && matchesVenc && matchesPag && matchesPar && matchesStatus;
    });
    const opts = Array.from(new Set(filtered.map(v => v.plate || "Vázio"))).sort((a, b) => {
      if (a === "Vázio") return -1;
      if (b === "Vázio") return 1;
      return String(a).localeCompare(String(b));
    });
    return opts;
  }, [docBaseFleet, selectedFleetDoc, selectedDescDoc, selectedObsDoc, selectedVencimentoDoc, selectedPagamentoDoc, selectedParcelaDoc, selectedStatusDoc, exibirDocsSemPlaca]);

  const descricoesDoc = useMemo(() => {
    const filtered = docBaseFleet.filter(v => {
      if (!exibirDocsSemPlaca) {
        if (!v.plate || v.plate.trim() === "" || v.plate === "Vázio") return false;
      }
      const matchesFleet = selectedFleetDoc.length === 0 || selectedFleetDoc.includes(v.fleet || "Vázio");
      const matchesPlate = selectedPlateDoc.length === 0 || selectedPlateDoc.includes(v.plate || "Vázio");
      const matchesObs = selectedObsDoc.length === 0 || selectedObsDoc.includes(v.extraData?.["Observações"]);
      const matchesVenc = selectedVencimentoDoc.length === 0 || selectedVencimentoDoc.includes(v.extraData?.["Vencimento"]);
      const matchesPag = selectedPagamentoDoc.length === 0 || selectedPagamentoDoc.includes(v.extraData?.["Pagamento"]);
      const matchesPar = selectedParcelaDoc.length === 0 || selectedParcelaDoc.includes(v.extraData?.["Parcela"]);
      const matchesStatus = selectedStatusDoc.length === 0 || selectedStatusDoc.includes(v.overallStatus);
      return matchesFleet && matchesPlate && matchesObs && matchesVenc && matchesPag && matchesPar && matchesStatus;
    });
    return Array.from(new Set(filtered.map(v => v.extraData?.["Descrição"]))).filter(Boolean).sort();
  }, [docBaseFleet, selectedFleetDoc, selectedPlateDoc, selectedObsDoc, selectedVencimentoDoc, selectedPagamentoDoc, selectedParcelaDoc, selectedStatusDoc, exibirDocsSemPlaca]);

  const observacoesDoc = useMemo(() => {
    const filtered = docBaseFleet.filter(v => {
      if (!exibirDocsSemPlaca) {
        if (!v.plate || v.plate.trim() === "" || v.plate === "Vázio") return false;
      }
      const matchesFleet = selectedFleetDoc.length === 0 || selectedFleetDoc.includes(v.fleet || "Vázio");
      const matchesPlate = selectedPlateDoc.length === 0 || selectedPlateDoc.includes(v.plate || "Vázio");
      const matchesDesc = selectedDescDoc.length === 0 || selectedDescDoc.includes(v.extraData?.["Descrição"]);
      const matchesVenc = selectedVencimentoDoc.length === 0 || selectedVencimentoDoc.includes(v.extraData?.["Vencimento"]);
      const matchesPag = selectedPagamentoDoc.length === 0 || selectedPagamentoDoc.includes(v.extraData?.["Pagamento"]);
      const matchesPar = selectedParcelaDoc.length === 0 || selectedParcelaDoc.includes(v.extraData?.["Parcela"]);
      const matchesStatus = selectedStatusDoc.length === 0 || selectedStatusDoc.includes(v.overallStatus);
      return matchesFleet && matchesPlate && matchesDesc && matchesVenc && matchesPag && matchesPar && matchesStatus;
    });
    return Array.from(new Set(filtered.map(v => v.extraData?.["Observações"]))).filter(Boolean).sort();
  }, [docBaseFleet, selectedFleetDoc, selectedPlateDoc, selectedDescDoc, selectedVencimentoDoc, selectedPagamentoDoc, selectedParcelaDoc, selectedStatusDoc, exibirDocsSemPlaca]);

  const vencimentosDoc = useMemo(() => {
    const filtered = docBaseFleet.filter(v => {
      if (!exibirDocsSemPlaca) {
        if (!v.plate || v.plate.trim() === "" || v.plate === "Vázio") return false;
      }
      const matchesFleet = selectedFleetDoc.length === 0 || selectedFleetDoc.includes(v.fleet || "Vázio");
      const matchesPlate = selectedPlateDoc.length === 0 || selectedPlateDoc.includes(v.plate || "Vázio");
      const matchesDesc = selectedDescDoc.length === 0 || selectedDescDoc.includes(v.extraData?.["Descrição"]);
      const matchesObs = selectedObsDoc.length === 0 || selectedObsDoc.includes(v.extraData?.["Observações"]);
      const matchesPag = selectedPagamentoDoc.length === 0 || selectedPagamentoDoc.includes(v.extraData?.["Pagamento"] ? formatBRDate(v.extraData?.["Pagamento"]) : "Vázio");
      const matchesPar = selectedParcelaDoc.length === 0 || selectedParcelaDoc.includes(v.extraData?.["Parcela"]);
      const matchesStatus = selectedStatusDoc.length === 0 || selectedStatusDoc.includes(v.overallStatus);
      return matchesFleet && matchesPlate && matchesDesc && matchesObs && matchesPag && matchesPar && matchesStatus;
    });
    const opts = Array.from(new Set(filtered.map(v => {
      const val = v.extraData?.["Vencimento"] || v.extraData?.["VENCIMENTO"];
      return val ? formatBRDate(val) : "Vázio";
    }))).sort((a, b) => {
      if (a === "Vázio") return -1;
      if (b === "Vázio") return 1;

      // Parse dates to compare (assuming DD/MM/YYYY after normalization)
      const parseDate = (dStr: string) => {
        const parts = dStr.split("/");
        if (parts.length === 3) {
          const d = parseInt(parts[0]);
          const m = parseInt(parts[1]) - 1;
          const y = parseInt(parts[2]);
          return new Date(y, m, d).getTime();
        }
        return 0;
      };

      const timeA = parseDate(String(a));
      const timeB = parseDate(String(b));
      
      if (timeA !== timeB) return timeA - timeB;
      return String(a).localeCompare(String(b));
    });
    return opts;
  }, [docBaseFleet, selectedFleetDoc, selectedPlateDoc, selectedDescDoc, selectedObsDoc, selectedPagamentoDoc, selectedParcelaDoc, selectedStatusDoc, exibirDocsSemPlaca]);

  const pagamentosDoc = useMemo(() => {
    const filtered = docBaseFleet.filter(v => {
      if (!exibirDocsSemPlaca) {
        if (!v.plate || v.plate.trim() === "" || v.plate === "Vázio") return false;
      }
      const matchesFleet = selectedFleetDoc.length === 0 || selectedFleetDoc.includes(v.fleet || "Vázio");
      const matchesPlate = selectedPlateDoc.length === 0 || selectedPlateDoc.includes(v.plate || "Vázio");
      const matchesDesc = selectedDescDoc.length === 0 || selectedDescDoc.includes(v.extraData?.["Descrição"]);
      const matchesObs = selectedObsDoc.length === 0 || selectedObsDoc.includes(v.extraData?.["Observações"]);
      const matchesVenc = selectedVencimentoDoc.length === 0 || selectedVencimentoDoc.includes(v.extraData?.["Vencimento"] ? formatBRDate(v.extraData?.["Vencimento"]) : "Vázio");
      const matchesPar = selectedParcelaDoc.length === 0 || selectedParcelaDoc.includes(v.extraData?.["Parcela"]);
      const matchesStatus = selectedStatusDoc.length === 0 || selectedStatusDoc.includes(v.overallStatus);
      return matchesFleet && matchesPlate && matchesDesc && matchesObs && matchesVenc && matchesPar && matchesStatus;
    });

    const opts = Array.from(new Set(filtered.map(v => {
      const val = v.extraData?.["Pagamento"] || v.extraData?.["PAGAMENTO"];
      return val ? formatBRDate(val) : "Vázio";
    }))).sort((a, b) => {
      if (a === "Vázio") return -1;
      if (b === "Vázio") return 1;

      // Parse dates to compare (assuming DD/MM/YYYY after normalization)
      const parseDate = (dStr: string) => {
        const parts = dStr.split("/");
        if (parts.length === 3) {
          const d = parseInt(parts[0]);
          const m = parseInt(parts[1]) - 1;
          const y = parseInt(parts[2]);
          return new Date(y, m, d).getTime();
        }
        return 0;
      };

      const timeA = parseDate(String(a));
      const timeB = parseDate(String(b));
      
      if (timeA !== timeB) return timeA - timeB;
      return String(a).localeCompare(String(b));
    });
    return opts;
  }, [docBaseFleet, selectedFleetDoc, selectedPlateDoc, selectedDescDoc, selectedObsDoc, selectedVencimentoDoc, selectedParcelaDoc, selectedStatusDoc, exibirDocsSemPlaca]);

  const parcelasDoc = useMemo(() => {
    const filtered = docBaseFleet.filter(v => {
      if (!exibirDocsSemPlaca) {
        if (!v.plate || v.plate.trim() === "" || v.plate === "Vázio") return false;
      }
      const matchesFleet = selectedFleetDoc.length === 0 || selectedFleetDoc.includes(v.fleet || "Vázio");
      const matchesPlate = selectedPlateDoc.length === 0 || selectedPlateDoc.includes(v.plate || "Vázio");
      const matchesDesc = selectedDescDoc.length === 0 || selectedDescDoc.includes(v.extraData?.["Descrição"]);
      const matchesObs = selectedObsDoc.length === 0 || selectedObsDoc.includes(v.extraData?.["Observações"]);
      const matchesVenc = selectedVencimentoDoc.length === 0 || selectedVencimentoDoc.includes(v.extraData?.["Vencimento"]);
      const matchesPag = selectedPagamentoDoc.length === 0 || selectedPagamentoDoc.includes(v.extraData?.["Pagamento"]);
      const matchesStatus = selectedStatusDoc.length === 0 || selectedStatusDoc.includes(v.overallStatus);
      return matchesFleet && matchesPlate && matchesDesc && matchesObs && matchesVenc && matchesPag && matchesStatus;
    });
    return Array.from(new Set(filtered.map(v => {
      const p = v.extraData?.["Parcela"];
      if (!p) return "";
      return String(p).replace(".0", "").replace(/\.0$/, "").trim();
    }))).filter(Boolean).sort((a: any, b: any) => {
      const aVal = parseInt(String(a).split('/')[0]);
      const bVal = parseInt(String(b).split('/')[0]);
      return aVal - bVal;
    });
  }, [docBaseFleet, selectedFleetDoc, selectedPlateDoc, selectedDescDoc, selectedObsDoc, selectedVencimentoDoc, selectedPagamentoDoc, selectedStatusDoc, exibirDocsSemPlaca]);

  const filteredFleet = useMemo(() => {
    let base = activeTab === "licencas_documentos" ? [...docBaseFleet] : [...fleet];
    
    // Sort Documentação by Payment Date ascending as requested
    if (activeTab === "licencas_documentos") {
      base.sort((a, b) => {
        const parseDate = (val: any) => {
          if (!val) return 0;
          const s = String(val).trim();
          if (s === "-" || s === "") return 0;
          
          const parts = s.split("/");
          if (parts.length === 3) {
            return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0])).getTime();
          }
          
          const t = Date.parse(s);
          return isNaN(t) ? 0 : t;
        };

        const dateA = parseDate(a.extraData?.["Pagamento"]);
        const dateB = parseDate(b.extraData?.["Pagamento"]);
        
        if (dateA !== dateB) return dateA - dateB;
        
        // Secondary sort by Vencimento then Fleet
        const vencA = parseDate(a.extraData?.["Vencimento"]);
        const vencB = parseDate(b.extraData?.["Vencimento"]);
        if (vencA !== vencB) return vencA - vencB;
        
        return (a.fleet || "").localeCompare(b.fleet || "");
      });
    }

    return base.filter(v => {
      // Filter by source based on active tab
      if (activeTab === "licencas_detalhadas" && v.source !== "LICENCAS") return false;
      if (activeTab === "licencas_documentos" && v.source !== "DOCUMENTACAO") return false;
      if (activeTab === "dashboard" || activeTab === "map") {
        if (activeDashboardSubTab === "licencas" && v.source !== "LICENCAS") return false;
        if (activeDashboardSubTab === "documentacao" && v.source !== "DOCUMENTACAO") return false;
      }

      if (v.source === "DOCUMENTACAO" && !exibirDocsSemPlaca) {
        if (!v.plate || v.plate.trim() === "" || v.plate === "Vázio") return false;
      }

      const matchesSearch = (v.plate || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.driver || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.operation || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.extraData?.["Razão Social"] || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.extraData?.["Descrição"] || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (v.extraData?.["Pedido"] || "").toLowerCase().includes(searchTerm.toLowerCase());
      
      if (activeTab === "licencas_documentos" || (activeTab === "dashboard" && activeDashboardSubTab === "documentacao")) {
        const matchesFleet = selectedFleetDoc.length === 0 || selectedFleetDoc.includes(v.fleet || "Vázio");
        const matchesPlate = selectedPlateDoc.length === 0 || selectedPlateDoc.includes(v.plate || "Vázio");
        const matchesDesc = selectedDescDoc.length === 0 || selectedDescDoc.includes(v.extraData?.["Descrição"]);
        const matchesObs = selectedObsDoc.length === 0 || selectedObsDoc.includes(v.extraData?.["Observações"]);
        const matchesVenc = selectedVencimentoDoc.length === 0 || selectedVencimentoDoc.includes(v.extraData?.["Vencimento"] ? formatBRDate(v.extraData?.["Vencimento"]) : "Vázio");
        const matchesPag = selectedPagamentoDoc.length === 0 || selectedPagamentoDoc.includes(v.extraData?.["Pagamento"] ? formatBRDate(v.extraData?.["Pagamento"]) : "Vázio");
        const matchesPar = selectedParcelaDoc.length === 0 || selectedParcelaDoc.includes(v.extraData?.["Parcela"]);
        const matchesStatus = selectedStatusDoc.length === 0 || selectedStatusDoc.includes(v.overallStatus);
        
        let matchesPago100 = true;
        if (isPagos100) {
          const plate = v.plate;
          const desc = v.extraData?.["Descrição"];
          const group = docBaseFleet.filter(item => item.plate === plate && item.extraData?.["Descrição"] === desc);
          const allPaid = group.every(item => {
            const pag = (item.extraData?.["Pagamento"] || "").toString().trim();
            return pag !== "" && pag !== "-" && !pag.toUpperCase().includes("NAO") && !pag.toUpperCase().includes("NÃO");
          });
          matchesPago100 = allPaid;
        }
        
        return matchesSearch && matchesFleet && matchesPlate && matchesDesc && matchesObs && matchesVenc && matchesPag && matchesPar && matchesStatus && matchesPago100;
      }

      const matchesOperation = selectedOperation.length === 0 || selectedOperation.includes(v.operation);
      const matchesStatus = selectedStatus.length === 0 || selectedStatus.includes(v.overallStatus);
      const matchesCity = selectedCity.length === 0 || selectedCity.includes(v.cityBase);
      const matchesDriver = selectedDriver.length === 0 || selectedDriver.includes(v.driver);
      
      return matchesSearch && matchesOperation && matchesStatus && matchesCity && matchesDriver;
    });
  }, [fleet, docBaseFleet, searchTerm, selectedOperation, selectedStatus, selectedCity, selectedDriver, selectedEmpresa, selectedRazaoSocial, selectedEstado, selectedFleetDoc, selectedPlateDoc, selectedDescDoc, selectedObsDoc, selectedVencimentoDoc, selectedPagamentoDoc, selectedParcelaDoc, selectedStatusDoc, isPagos100, activeTab, activeDashboardSubTab, exibirDocsSemPlaca]);

  const stats = useMemo<FleetStats>(() => {
    let expiring = 0;
    let expired = 0;
    let ok = 0;
    let atencao = 0;
    let critico = 0;
    let vencido = 0;
    const operationsSet = new Set();
    const expiredDocuments: { plate: string, type: string, expiryDate: string, driver: string }[] = [];

    const isDocMode = (activeTab === "dashboard" && activeDashboardSubTab === "documentacao") || 
                      (activeTab === "licencas_documentos") ||
                      (activeTab === "map" && activeDashboardSubTab === "documentacao");

    let relevantFleet = [];
    if (activeTab === "dashboard") {
      if (activeDashboardSubTab === "licencas") {
        relevantFleet = filteredDashboardLicFleet;
      } else {
        relevantFleet = filteredDashboardDocFleet;
      }
    } else if (activeTab === "licencas_detalhadas") {
      relevantFleet = filteredFleet.filter(v => v.source === "LICENCAS");
    } else if (activeTab === "licencas_documentos") {
      relevantFleet = filteredFleet.filter(v => v.source === "DOCUMENTACAO");
    } else if (activeTab === "map") {
      if (activeDashboardSubTab === "licencas") {
        relevantFleet = fleet.filter(v => v.source === "LICENCAS");
      } else {
        relevantFleet = docBaseFleet;
      }
    } else {
      relevantFleet = fleet;
    }

    let totalDocuments = 0;

    relevantFleet.forEach(v => {
      operationsSet.add(v.operation);
      totalDocuments += v.documents.length;
      
      if (v.overallStatus === 'ok') ok++;
      else if (v.overallStatus === 'atencao') atencao++;
      else if (v.overallStatus === 'critico') critico++;
      else if (v.overallStatus === 'vencido') vencido++;

      v.documents.forEach(doc => {
        if (doc.status === 'vencido') {
          expired++;
          expiredDocuments.push({
            plate: v.plate,
            type: doc.type,
            expiryDate: doc.expiryDate,
            driver: v.driver
          });
        } else if (doc.status === 'critico' || doc.status === 'atencao') {
          expiring++;
        }
      });
    });

    return {
      totalVehicles: isDocMode
        ? new Set(relevantFleet.map(v => v.plate).filter(Boolean)).size
        : relevantFleet.length,
      totalDocuments,
      activeOperations: operationsSet.size,
      expiringDocs: expiring,
      expiredDocs: expired,
      ok,
      atencao,
      critico,
      vencido,
      expiredDocuments
    };
  }, [fleet, activeTab, activeDashboardSubTab, docBaseFleet, filteredDashboardLicFleet, filteredDashboardDocFleet, filteredFleet]);

  const visibleDocumentTypes = useMemo(() => {
    const types = new Map<string, string>();
    filteredFleet.forEach(v => {
      v.documents.forEach(d => {
        if (!types.has(d.type) || (d.validityPeriod && !types.get(d.type))) {
          types.set(d.type, d.validityPeriod || "");
        }
      });
    });
    return Array.from(types.entries()).map(([type, validity]) => ({ type, validity }));
  }, [filteredFleet]);

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {/* Sidebar */}
      <aside 
        className={cn(
          "glass border-r border-white/20 transition-all duration-500 ease-in-out z-30 flex flex-col relative",
          isSidebarOpen ? "w-72" : "w-20"
        )}
      >
        <div className="p-6 flex items-center gap-3 border-b border-white/10">
          {settings.showLogo ? (
            <img src={settings.logoUrl || UNI_LOGO} alt="UNI Logo" className="w-10 h-10 object-contain drop-shadow-sm" referrerPolicy="no-referrer" />
          ) : (
            <div className="w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200 shrink-0">
              <ShieldCheck className="text-white" size={24} />
            </div>
          )}
          {isSidebarOpen && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex flex-col overflow-hidden"
            >
              <span className="font-display text-xl font-black tracking-tight text-slate-900 leading-tight truncate">{settings.companyName}</span>
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Gestão de Documentos</span>
            </motion.div>
          )}
        </div>

          <nav className="space-y-2">
            <NavItem 
              icon={<LayoutDashboard size={20} />} 
              label="Dashboard Licenças" 
              active={activeTab === "dashboard" && activeDashboardSubTab === "licencas"} 
              onClick={() => {
                setActiveTab("dashboard");
                setActiveDashboardSubTab("licencas");
              }}
              collapsed={!isSidebarOpen}
            />
            <NavItem 
              icon={<LayoutDashboard size={20} />} 
              label="Dashboard Documentação" 
              active={activeTab === "dashboard" && activeDashboardSubTab === "documentacao"} 
              onClick={() => {
                setActiveTab("dashboard");
                setActiveDashboardSubTab("documentacao");
              }}
              collapsed={!isSidebarOpen}
            />
            <NavItem 
              icon={<Truck size={20} />} 
              label="Licenças Detalhadas" 
              active={activeTab === "licencas_detalhadas"} 
              onClick={() => setActiveTab("licencas_detalhadas")}
              collapsed={!isSidebarOpen}
            />
            <NavItem 
              icon={<FileText size={20} />} 
              label="Documentação Detalhada" 
              active={activeTab === "licencas_documentos"} 
              onClick={() => setActiveTab("licencas_documentos")}
              collapsed={!isSidebarOpen}
            />
            <NavItem 
              icon={<MapIcon size={20} />} 
              label="Mapas" 
              active={activeTab === "map"} 
              onClick={() => setActiveTab("map")}
              collapsed={!isSidebarOpen}
            />
            <NavItem 
              icon={<Settings size={20} />} 
              label="Configurações" 
              active={activeTab === "settings"} 
              onClick={() => setActiveTab("settings")}
              collapsed={!isSidebarOpen}
            />
          </nav>

        <div className="p-4 border-t border-slate-100">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="w-full flex items-center justify-center p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
          >
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Header */}
        <header className="glass border-b border-white/20 h-20 flex items-center justify-between px-8 shrink-0 z-50">
          <div className="flex items-center gap-4 flex-1 max-w-xl">
            <div className="relative w-full group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={18} />
              <input 
                type="text" 
                placeholder="Buscar placa, motorista ou operação..." 
                className="w-full pl-12 pr-4 py-3 bg-white/50 border border-slate-200 rounded-2xl text-sm focus:bg-white focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all outline-none shadow-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-6">
            <button 
              onClick={fetchFleet}
              className={cn(
                "p-2.5 text-slate-500 hover:bg-white hover:text-blue-600 hover:shadow-md rounded-xl transition-all",
                loading && "animate-spin"
              )}
            >
              <RefreshCw size={20} />
            </button>
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className={cn(
                  "p-2.5 rounded-xl transition-all relative",
                  showNotifications ? "bg-blue-600 text-white shadow-lg shadow-blue-200" : "text-slate-500 hover:bg-white hover:text-blue-600 hover:shadow-md"
                )}
              >
                <Bell size={20} />
                {stats.expiredDocs > 0 && (
                  <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
                )}
              </button>
              
              <AnimatePresence>
                {showNotifications && (
                  <NotificationPopover 
                    expiredDocs={stats.expiredDocuments} 
                    onClose={() => setShowNotifications(false)} 
                  />
                )}
              </AnimatePresence>
            </div>
            <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
              <div className="flex flex-col items-end">
                <span className="text-xs font-bold text-slate-900">Viação Uni</span>
                <span className="text-[10px] font-medium text-slate-500 uppercase">Administrador</span>
              </div>
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-black text-sm shadow-lg shadow-blue-100">
                VU
              </div>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8">
          {loading && fleet.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
              <RefreshCw className="animate-spin text-blue-600" size={48} />
              <div className="text-center">
                <h2 className="text-xl font-bold text-slate-900">
                  {serverStarting ? "Iniciando Servidor..." : "Carregando Dados..."}
                </h2>
                <p className="text-sm text-slate-500">
                  {serverStarting 
                    ? "O servidor está sendo preparado. Isso pode levar alguns segundos." 
                    : "Buscando informações da frota nas planilhas..."}
                </p>
              </div>
            </div>
          )}

          {!loading && fleet.length === 0 && !error && (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4">
              <Truck className="text-slate-300" size={64} />
              <div className="text-center">
                <h2 className="text-xl font-bold text-slate-900">Nenhum veículo encontrado</h2>
                <p className="text-sm text-slate-500">Não foi possível encontrar dados nas planilhas configuradas.</p>
                <button 
                  onClick={fetchFleet}
                  className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all"
                >
                  Tentar Novamente
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-700">
              <AlertTriangle size={20} />
              <p className="text-sm font-medium">{error}</p>
              <button 
                onClick={fetchFleet}
                className="ml-auto text-xs font-bold uppercase tracking-wider hover:underline"
              >
                Tentar novamente
              </button>
            </div>
          )}
          <AnimatePresence mode="wait">
            {activeTab === "dashboard" && fleet.length > 0 && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-4xl font-display font-black text-slate-900 tracking-tight">
                      {activeDashboardSubTab === "licencas" ? "Dashboard Licenças" : "Dashboard Documentação"}
                    </h1>
                    <p className="text-sm text-slate-500 font-medium">Última atualização: {format(new Date(), "HH:mm:ss")}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button 
                      onClick={handlePrint}
                      className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm hover:shadow-md"
                    >
                      <Printer size={18} />
                      Imprimir
                    </button>
                    
                    <div className="flex items-center glass border border-white/40 rounded-2xl shadow-lg overflow-hidden">
                      <button 
                        onClick={exportBoardReport}
                        className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-sm font-black text-white hover:bg-blue-700 transition-all shadow-inner"
                        title="Baixar PDF do Relatório"
                      >
                        <Download size={18} />
                        Relatório Diretoria
                      </button>
                      <button 
                        onClick={saveToGoogleDrive}
                        disabled={isUploading}
                        className={cn(
                          "flex items-center gap-2 px-5 py-2.5 text-sm font-black transition-all border-l border-blue-500/30",
                          isGoogleConnected 
                            ? "bg-blue-600 text-white hover:bg-blue-700" 
                            : "bg-white/50 text-slate-600 hover:bg-white"
                        )}
                        title={isGoogleConnected ? "Salvar no Google Drive" : "Conectar ao Google Drive"}
                      >
                        {isUploading ? (
                          <RefreshCw size={18} className="animate-spin" />
                        ) : (
                          <div className="flex items-center gap-2">
                            <img src="https://www.gstatic.com/images/branding/product/1x/drive_2020q4_48dp.png" className="w-4 h-4" alt="Drive" />
                            {isGoogleConnected ? "Salvar" : "Conectar"}
                          </div>
                        )}
                      </button>
                      <div className="w-[1px] h-6 bg-blue-500/30"></div>
                      <button 
                        onClick={handleShareEmail}
                        className="p-2.5 text-slate-500 hover:bg-white hover:text-blue-600 transition-all border-l border-slate-100"
                        title="Compartilhar Resumo por E-mail"
                      >
                        <Mail size={18} />
                      </button>
                      <button 
                        onClick={handleShareWhatsApp}
                        className="p-2.5 text-slate-500 hover:bg-white hover:text-green-600 transition-all border-l border-slate-100"
                        title="Compartilhar Resumo por WhatsApp"
                      >
                        <MessageSquare size={18} />
                      </button>
                      <button 
                        onClick={handleAutoSendPDF}
                        className="p-2.5 text-slate-500 hover:bg-white hover:text-blue-600 transition-all border-l border-slate-100"
                        title="Gerar PDF e Disparar (E-mail + WhatsApp)"
                      >
                        <Send size={18} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Dashboard Filters Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-4 rounded-3xl border border-slate-100 shadow-sm no-print">
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => {
                        if (activeDashboardSubTab === "licencas") {
                          setIsDashLicFilterVisible(!isDashLicFilterVisible);
                        } else {
                          setIsDashDocFilterVisible(!isDashDocFilterVisible);
                        }
                      }}
                      className={cn(
                        "flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-widest transition-all border shadow-sm",
                        (activeDashboardSubTab === "licencas" ? isDashLicFilterVisible : isDashDocFilterVisible)
                          ? "bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-200" 
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                      )}
                    >
                      <Filter size={14} />
                      {(activeDashboardSubTab === "licencas" ? isDashLicFilterVisible : isDashDocFilterVisible) ? "Ocultar Filtros" : "Mostrar Filtros"}
                      {(activeDashboardSubTab === "licencas" ? isDashLicFilterVisible : isDashDocFilterVisible) ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    
                    <button 
                      onClick={() => {
                        if (activeDashboardSubTab === "licencas") {
                          setSelectedPlatesLic([]);
                          setSelectedStatusLic([]);
                          setSelectedFleetStatusLic([]);
                          setSelectedOperationsLic([]);
                          setSelectedCitiesLic([]);
                        } else {
                          setSelectedPlatesDocDash([]);
                          setSelectedStatusDocDash([]);
                          setSelectedFleetStatusDocDash([]);
                          setSelectedFleetDocDash([]);
                          setSelectedDescDocDash([]);
                        }
                        setSearchTerm("");
                      }}
                      className="px-5 py-2.5 text-slate-500 hover:text-red-600 hover:bg-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all border border-transparent hover:border-red-100 hover:shadow-md flex items-center gap-2"
                    >
                      <RotateCcw size={14} />
                      Limpar Filtros
                    </button>
                  </div>
                  
                  {activeDashboardSubTab === "documentacao" && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setExibirDocsSemPlaca(!exibirDocsSemPlaca)}
                        className={cn(
                          "flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-widest transition-all border shadow-sm",
                          exibirDocsSemPlaca 
                            ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-100" 
                            : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                        )}
                      >
                        {exibirDocsSemPlaca ? <Eye size={14} /> : <EyeOff size={14} />}
                        {exibirDocsSemPlaca ? "Exibindo Docs sem Placa" : "Ocultando Docs sem Placa"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Collapsible Filter Panels */}
                <AnimatePresence mode="wait">
                  {activeDashboardSubTab === "licencas" && isDashLicFilterVisible && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto', transitionEnd: { overflow: 'visible' } }}
                      exit={{ opacity: 0, height: 0, transition: { overflow: 'hidden' } }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                      className="overflow-hidden relative z-40"
                      key="dash-lic-filters"
                    >
                      <div className="glass-card p-6 rounded-3xl space-y-6 bg-slate-50/50">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 items-end">
                          <div className="space-y-2">
                            <MultiSelect 
                              label="Placa"
                              options={platesLicOpts}
                              selected={selectedPlatesLic}
                              onChange={setSelectedPlatesLic}
                            />
                          </div>
                          
                          <div className="space-y-2">
                            <MultiSelect 
                              label="Status Documentação"
                              options={['ok', 'atencao', 'critico', 'vencido']}
                              selected={selectedStatusLic}
                              onChange={setSelectedStatusLic}
                              formatOption={(opt) => {
                                if (opt === 'ok') return 'OK (Regular)';
                                if (opt === 'atencao') return 'Atenção (30 dias)';
                                if (opt === 'critico') return 'Crítico (7 dias)';
                                if (opt === 'vencido') return 'Vencido';
                                return opt;
                              }}
                            />
                          </div>

                          <div className="space-y-2">
                            <MultiSelect 
                              label="Status Frota"
                              options={statusFrotaLicOpts}
                              selected={selectedFleetStatusLic}
                              onChange={setSelectedFleetStatusLic}
                            />
                          </div>

                          <div className="space-y-2">
                            <MultiSelect 
                              label="Operação"
                              options={operations}
                              selected={selectedOperationsLic}
                              onChange={setSelectedOperationsLic}
                            />
                          </div>

                          <div className="space-y-2">
                            <MultiSelect 
                              label="Cidade / Base"
                              options={cities}
                              selected={selectedCitiesLic}
                              onChange={setSelectedCitiesLic}
                            />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeDashboardSubTab === "documentacao" && isDashDocFilterVisible && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto', transitionEnd: { overflow: 'visible' } }}
                      exit={{ opacity: 0, height: 0, transition: { overflow: 'hidden' } }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                      className="overflow-hidden relative z-40"
                      key="dash-doc-filters"
                    >
                      <div className="glass-card p-6 rounded-3xl space-y-6 bg-slate-50/50">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 items-end">
                          <div className="space-y-2">
                            <MultiSelect 
                              label="Placa"
                              options={platesDocDash}
                              selected={selectedPlatesDocDash}
                              onChange={setSelectedPlatesDocDash}
                            />
                          </div>

                          <div className="space-y-2">
                            <MultiSelect 
                              label="Status Documentação"
                              options={statusDocDashOpts}
                              selected={selectedStatusDocDash}
                              onChange={setSelectedStatusDocDash}
                              formatOption={(opt) => {
                                if (opt === 'vencido') return 'Vencido';
                                if (opt === 'critico') return 'Crítico (7d)';
                                if (opt === 'atencao') return 'Atenção (30d)';
                                if (opt === 'ok') return 'OK (Regular)';
                                return opt;
                              }}
                            />
                          </div>

                          <div className="space-y-2">
                            <MultiSelect 
                              label="Status Frota"
                              options={statusFrotaDashOpts}
                              selected={selectedFleetStatusDocDash}
                              onChange={setSelectedFleetStatusDocDash}
                            />
                          </div>

                          <div className="space-y-2">
                            <MultiSelect 
                              label="Frota"
                              options={fleetDocDashOpts}
                              selected={selectedFleetDocDash}
                              onChange={setSelectedFleetDocDash}
                            />
                          </div>

                          <div className="space-y-2">
                            <MultiSelect 
                              label="Documento"
                              options={descDocDashOpts}
                              selected={selectedDescDocDash}
                              onChange={setSelectedDescDocDash}
                            />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {activeDashboardSubTab === "licencas" ? (
                  <>
                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                      <StatCard 
                        title="Total de Veículos" 
                        value={stats.totalVehicles} 
                        icon={<Truck className="text-blue-600" />} 
                        trend="+2 este mês"
                      />
                      <StatCard 
                        title="Operações Ativas" 
                        value={stats.activeOperations} 
                        icon={<LayoutDashboard className="text-purple-600" />} 
                      />
                      <StatCard 
                        title="Docs a Vencer" 
                        value={stats.expiringDocs} 
                        icon={<Clock className="text-amber-600" />} 
                        variant="warning"
                      />
                      <StatCard 
                        title="Docs Vencidos" 
                        value={stats.expiredDocs} 
                        icon={<FileWarning className="text-red-600" />} 
                        variant="danger"
                      />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* Recent Alerts */}
                      <div className="lg:col-span-4 glass-card p-6 rounded-3xl flex flex-col h-[480px]">
                        <div className="flex items-center justify-between mb-6 shrink-0">
                          <h3 className="font-display font-bold text-lg flex items-center gap-2 text-slate-900">
                            <Bell size={20} className="text-blue-600" />
                            Alertas Recentes
                          </h3>
                          <div className="flex items-center gap-1">
                            <button 
                              onClick={() => handleExportAlerts("LICENCAS")}
                              className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                              title="Salvar Alertas em PDF"
                            >
                              <Download size={16} />
                            </button>
                            <button 
                              onClick={() => handlePrintAlerts("LICENCAS")}
                              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                              title="Imprimir Alertas"
                            >
                              <Printer size={16} />
                            </button>
                          </div>
                        </div>
                        <div className="flex-1 overflow-y-auto pr-2 space-y-3 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
                          {filteredDashboardLicFleet
                            .flatMap(v => v.documents.map(d => ({ ...d, vehicle: v })))
                            .filter(d => d.status !== 'ok')
                            .sort((a, b) => {
                              const priority = { vencido: 0, critico: 1, atencao: 2, ok: 3 };
                              return priority[a.status] - priority[b.status] || a.daysRemaining - b.daysRemaining;
                            })
                            .map((alert, i) => (
                              <div 
                                key={i} 
                                onClick={() => {
                                  setActiveTab("licencas_detalhadas");
                                  setSearchTerm(alert.vehicle.plate);
                                }}
                                className="flex gap-4 p-4 rounded-2xl bg-white/50 border border-white/50 hover:bg-white hover:border-blue-300 hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer group"
                              >
                                <div className={cn(
                                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
                                  alert.status === 'vencido' ? "bg-red-500 text-white" : 
                                  alert.status === 'critico' ? "bg-orange-500 text-white" : "bg-amber-500 text-white"
                                )}>
                                  <AlertTriangle size={18} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start gap-2 mb-1">
                                    <div className="flex flex-col min-w-0">
                                      <p className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate">
                                        {alert.type}
                                      </p>
                                      <div className="flex items-center gap-2">
                                        <p className="text-[10px] text-blue-600 font-black uppercase truncate">
                                          {alert.vehicle.operation}
                                        </p>
                                        <span className="text-[10px] text-slate-400 font-bold">•</span>
                                        <p className="text-[10px] text-slate-600 font-black flex items-center gap-1.5">
                                          {alert.vehicle.fleet && (
                                            <>
                                              <span className="text-blue-700 bg-blue-50 px-1 rounded uppercase tracking-tighter">{alert.vehicle.fleet}</span>
                                              <span className="text-slate-300">•</span>
                                            </>
                                          )}
                                          {alert.vehicle.plate}
                                        </p>
                                      </div>
                                    </div>
                                    <span className={cn(
                                      "text-[9px] font-black px-2 py-0.5 rounded-full uppercase shrink-0 tracking-wider",
                                      alert.status === 'vencido' ? "bg-red-100 text-red-700" : 
                                      alert.status === 'critico' ? "bg-orange-100 text-orange-700" : "bg-amber-100 text-amber-700"
                                    )}>
                                      {alert.status}
                                    </span>
                                  </div>
                                  <div className="flex justify-between items-center">
                                    <p className="text-[11px] font-medium text-slate-500">
                                      {alert.status === 'vencido' 
                                        ? `Há ${Math.abs(alert.daysRemaining)} dias` 
                                        : `Em ${alert.daysRemaining} dias`}
                                    </p>
                                    <p className="text-[10px] font-black text-slate-400">
                                      {alert.expiryDate}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))}
                          {filteredDashboardLicFleet.length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center p-4">
                              <CheckCircle2 size={32} className="mb-2 text-green-500 opacity-20" />
                              <p className="text-sm font-medium">Nenhum alerta pendente</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Operation Distribution */}
                      <div className="lg:col-span-5 glass-card p-6 rounded-3xl flex flex-col h-[480px]">
                        <div className="flex items-center justify-between mb-6 shrink-0">
                          <h3 className="font-display font-bold text-lg text-slate-900">Distribuição por Operação</h3>
                          <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm shadow-blue-200"></div> Veículos
                          </div>
                        </div>
                        <div className="flex-1">
                          {filteredDashboardLicFleet.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <ComposedChart 
                                data={operations.filter(op => filteredDashboardLicFleet.some(v => v.operation === op)).map(op => ({
                                  name: op,
                                  count: filteredDashboardLicFleet.filter(v => v.operation === op).length
                                }))}
                                margin={{ top: 10, right: 10, left: -20, bottom: 40 }}
                              >
                                <defs>
                                  <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.3}/>
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis 
                                  dataKey="name" 
                                  axisLine={false} 
                                  tickLine={false} 
                                  tick={{ fontSize: 9, fill: '#64748b', fontWeight: 600 }}
                                  interval={0}
                                  angle={-35}
                                  textAnchor="end"
                                />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                                <Tooltip 
                                  cursor={{ fill: '#f8fafc' }}
                                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '11px', fontWeight: 'bold' }}
                                />
                                <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={30} fill="url(#barGradient)" stroke="#3b82f6" strokeWidth={1}>
                                  <LabelList dataKey="count" position="top" style={{ fontSize: '10px', fontWeight: 'bold', fill: '#3b82f6' }} />
                                </Bar>
                                <Line type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={3} dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6, strokeWidth: 0 }} />
                              </ComposedChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="h-full flex items-center justify-center text-slate-400 text-sm">Nenhum dado disponível</div>
                          )}
                        </div>
                      </div>

                      {/* Status Summary Chart */}
                      <div className="lg:col-span-3 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[480px] relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-full -mr-16 -mt-16 opacity-50 group-hover:scale-110 transition-transform duration-500"></div>
                        <h3 className="font-bold text-lg mb-2 shrink-0 relative z-10">Status da Frota</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase mb-4 relative z-10">Conformidade Documental</p>
                        
                        <div className="flex-1 relative">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={[
                                  { name: 'Regular', value: filteredDashboardLicFleet.filter(v => v.overallStatus === 'ok').length, color: '#22c55e' },
                                  { name: 'Atenção', value: filteredDashboardLicFleet.filter(v => v.overallStatus === 'atencao').length, color: '#f59e0b' },
                                  { name: 'Crítico', value: filteredDashboardLicFleet.filter(v => v.overallStatus === 'critico').length, color: '#f97316' },
                                  { name: 'Vencido', value: filteredDashboardLicFleet.filter(v => v.overallStatus === 'vencido').length, color: '#ef4444' },
                                ].filter(d => d.value > 0)}
                                cx="50%" cy="50%" innerRadius={70} outerRadius={90} paddingAngle={8} dataKey="value" stroke="none"
                              >
                                {[
                                  { color: '#22c55e' }, { color: '#f59e0b' }, { color: '#f97316' }, { color: '#ef4444' }
                                ].map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} className="hover:opacity-80 transition-opacity cursor-pointer" />
                                ))}
                              </Pie>
                              <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px' }} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-3xl font-black text-slate-800 tracking-tighter">
                              {Math.round((filteredDashboardLicFleet.filter(v => v.overallStatus === 'ok').length / (filteredDashboardLicFleet.length || 1)) * 100)}%
                            </span>
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Regular</span>
                          </div>
                        </div>

                        <div className="mt-6 grid grid-cols-2 gap-3 shrink-0 relative z-10">
                          {[
                            { label: 'Regular', color: 'bg-green-500', count: filteredDashboardLicFleet.filter(v => v.overallStatus === 'ok').length, lightColor: 'bg-green-50' },
                            { label: 'Atenção', color: 'bg-amber-500', count: filteredDashboardLicFleet.filter(v => v.overallStatus === 'atencao').length, lightColor: 'bg-amber-50' },
                            { label: 'Crítico', color: 'bg-orange-500', count: filteredDashboardLicFleet.filter(v => v.overallStatus === 'critico').length, lightColor: 'bg-orange-50' },
                            { label: 'Vencido', color: 'bg-red-500', count: filteredDashboardLicFleet.filter(v => v.overallStatus === 'vencido').length, lightColor: 'bg-red-50' },
                          ].map(item => (
                            <div key={item.label} className={cn("p-2 rounded-xl border border-slate-100 flex flex-col gap-1", item.lightColor)}>
                              <div className="flex items-center gap-1.5">
                                <div className={cn("w-1.5 h-1.5 rounded-full", item.color)}></div>
                                <span className="text-[9px] font-bold text-slate-500 uppercase">{item.label}</span>
                              </div>
                              <span className="text-sm font-black text-slate-800">{item.count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                      <StatCard 
                        title="Total Veículos (Docs)" 
                        value={stats.totalVehicles} 
                        icon={<Truck className="text-blue-600" />} 
                      />
                      <StatCard 
                        title="Total Documentos" 
                        value={stats.totalDocuments} 
                        icon={<FileText className="text-purple-600" />} 
                      />
                      <StatCard 
                        title="Docs a Vencer" 
                        value={stats.expiringDocs} 
                        icon={<Clock className="text-amber-600" />} 
                        variant="warning"
                      />
                      <StatCard 
                        title="Docs Vencidos" 
                        value={stats.expiredDocs} 
                        icon={<FileWarning className="text-red-600" />} 
                        variant="danger"
                      />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      {/* Recent Alerts (Docs) */}
                      <div className="lg:col-span-4 glass-card p-6 rounded-3xl flex flex-col h-[480px]">
                        <div className="flex items-center justify-between mb-6 shrink-0">
                          <h3 className="font-display font-bold text-lg flex items-center gap-2 text-slate-900">
                            <Bell size={20} className="text-blue-600" />
                            Alertas Documentação
                          </h3>
                          <div className="flex items-center gap-1">
                            <button 
                              onClick={() => handleExportAlerts("DOCUMENTACAO")}
                              className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                              title="Salvar Alertas em PDF"
                            >
                              <Download size={16} />
                            </button>
                            <button 
                              onClick={() => handlePrintAlerts("DOCUMENTACAO")}
                              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                              title="Imprimir Alertas"
                            >
                              <Printer size={16} />
                            </button>
                          </div>
                        </div>
                        <div className="flex-1 overflow-y-auto pr-2 space-y-3 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
                          {filteredDashboardDocFleet
                            .flatMap(v => v.documents.map(d => ({ ...d, vehicle: v })))
                            .filter(d => d.status !== 'ok')
                            .sort((a, b) => {
                              const priority = { vencido: 0, critico: 1, atencao: 2, ok: 3 };
                              return priority[a.status] - priority[b.status] || a.daysRemaining - b.daysRemaining;
                            })
                            .map((alert, i) => (
                              <div 
                                key={i} 
                                onClick={() => {
                                  setActiveTab("licencas_documentos");
                                  setSearchTerm(alert.vehicle.plate);
                                }}
                                className="flex gap-4 p-4 rounded-2xl bg-white/50 border border-white/50 hover:bg-white hover:border-blue-300 hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer group"
                              >
                                <div className={cn(
                                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
                                  alert.status === 'vencido' ? "bg-red-500 text-white" : 
                                  alert.status === 'critico' ? "bg-orange-500 text-white" : "bg-amber-500 text-white"
                                )}>
                                  <AlertTriangle size={18} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start gap-2 mb-1">
                                    <div className="flex flex-col min-w-0">
                                      <p className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate">
                                        {alert.type}
                                      </p>
                                      <div className="flex items-center gap-2">
                                        <p className="text-[10px] text-blue-600 font-black uppercase truncate">
                                          {alert.vehicle.operation}
                                        </p>
                                        <span className="text-[10px] text-slate-400 font-bold">•</span>
                                        <p className="text-[10px] text-slate-600 font-black flex items-center gap-1.5">
                                          {alert.vehicle.fleet && (
                                            <>
                                              <span className="text-blue-700 bg-blue-50 px-1 rounded uppercase tracking-tighter">{alert.vehicle.fleet}</span>
                                              <span className="text-slate-300">•</span>
                                            </>
                                          )}
                                          {alert.vehicle.plate}
                                        </p>
                                      </div>
                                    </div>
                                    <span className={cn(
                                      "text-[9px] font-black px-2 py-0.5 rounded-full uppercase shrink-0 tracking-wider",
                                      alert.status === 'vencido' ? "bg-red-100 text-red-700" : 
                                      alert.status === 'critico' ? "bg-orange-100 text-orange-700" : "bg-amber-100 text-amber-700"
                                    )}>
                                      {alert.status}
                                    </span>
                                  </div>
                                  <div className="flex justify-between items-center">
                                    <p className="text-[11px] font-medium text-slate-500">
                                      {alert.status === 'vencido' 
                                        ? `Há ${Math.abs(alert.daysRemaining)} dias` 
                                        : `Em ${alert.daysRemaining} dias`}
                                    </p>
                                    <p className="text-[10px] font-black text-slate-400">
                                      {alert.expiryDate}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))}
                          {fleet.filter(v => v.source === "DOCUMENTACAO").length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center p-4">
                              <CheckCircle2 size={32} className="mb-2 text-green-500 opacity-20" />
                              <p className="text-sm font-medium">Nenhum alerta pendente</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Document Distribution (Docs) */}
                      <div className="lg:col-span-5 glass-card p-6 rounded-3xl flex flex-col h-[480px]">
                        <div className="flex items-center justify-between mb-6 shrink-0">
                          <h3 className="font-display font-bold text-lg text-slate-900">Distribuição por Documento</h3>
                        </div>
                        <div className="flex-1">
                          {filteredDashboardDocFleet.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <ComposedChart 
                                data={descDocDashOpts.map(desc => ({
                                  name: desc,
                                  count: filteredDashboardDocFleet.filter(v => v.extraData?.["Descrição"] === desc).length
                                })).filter(d => d.count > 0)}
                                margin={{ top: 10, right: 10, left: -20, bottom: 40 }}
                              >
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis 
                                  dataKey="name" 
                                  axisLine={false} 
                                  tickLine={false} 
                                  tick={{ fontSize: 9, fill: '#64748b', fontWeight: 600 }}
                                  interval={0}
                                  angle={-35}
                                  textAnchor="end"
                                />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                                <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontSize: '11px', fontWeight: 'bold' }} />
                                <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={30} fill="#3b82f6" stroke="#3b82f6" strokeWidth={1}>
                                  <LabelList dataKey="count" position="top" style={{ fontSize: '10px', fontWeight: 'bold', fill: '#3b82f6' }} />
                                </Bar>
                              </ComposedChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="h-full flex items-center justify-center text-slate-400 text-sm">Nenhum dado disponível</div>
                          )}
                        </div>
                      </div>

                      {/* Status Summary Chart (Docs) */}
                      <div className="lg:col-span-3 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[480px] relative overflow-hidden group">
                        <h3 className="font-bold text-lg mb-2 shrink-0 relative z-10">Status Documentação</h3>
                        <div className="flex-1 relative">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={[
                                  { name: 'Regular', value: filteredDashboardDocFleet.filter(v => v.overallStatus === 'ok').length, color: '#22c55e' },
                                  { name: 'Atenção', value: filteredDashboardDocFleet.filter(v => v.overallStatus === 'atencao').length, color: '#f59e0b' },
                                  { name: 'Crítico', value: filteredDashboardDocFleet.filter(v => v.overallStatus === 'critico').length, color: '#f97316' },
                                  { name: 'Vencido', value: filteredDashboardDocFleet.filter(v => v.overallStatus === 'vencido').length, color: '#ef4444' },
                                ].filter(d => d.value > 0)}
                                cx="50%" cy="50%" innerRadius={70} outerRadius={90} paddingAngle={8} dataKey="value" stroke="none"
                              >
                                {[
                                  { color: '#22c55e' }, { color: '#f59e0b' }, { color: '#f97316' }, { color: '#ef4444' }
                                ].map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                              </Pie>
                              <Tooltip />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-3xl font-black text-slate-800 tracking-tighter">
                              {Math.round((filteredDashboardDocFleet.filter(v => v.overallStatus === 'ok').length / (filteredDashboardDocFleet.length || 1)) * 100)}%
                            </span>
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Regular</span>
                          </div>
                        </div>
                        <div className="mt-6 grid grid-cols-2 gap-3 shrink-0 relative z-10">
                          {[
                            { label: 'Regular', color: 'bg-green-500', count: filteredDashboardDocFleet.filter(v => v.overallStatus === 'ok').length, lightColor: 'bg-green-50' },
                            { label: 'Atenção', color: 'bg-amber-500', count: filteredDashboardDocFleet.filter(v => v.overallStatus === 'atencao').length, lightColor: 'bg-amber-50' },
                            { label: 'Crítico', color: 'bg-orange-500', count: filteredDashboardDocFleet.filter(v => v.overallStatus === 'critico').length, lightColor: 'bg-orange-50' },
                            { label: 'Vencido', color: 'bg-red-500', count: filteredDashboardDocFleet.filter(v => v.overallStatus === 'vencido').length, lightColor: 'bg-red-50' },
                          ].map(item => (
                            <div key={item.label} className={cn("p-2 rounded-xl border border-slate-100 flex flex-col gap-1", item.lightColor)}>
                              <div className="flex items-center gap-1.5">
                                <div className={cn("w-1.5 h-1.5 rounded-full", item.color)}></div>
                                <span className="text-[9px] font-bold text-slate-500 uppercase">{item.label}</span>
                              </div>
                              <span className="text-sm font-black text-slate-800">{item.count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {(activeTab === "licencas_detalhadas" || activeTab === "licencas_documentos") && fleet.length > 0 && (
            <motion.div 
              key="fleet"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-4xl font-display font-black text-slate-900 tracking-tight">
                    {activeTab === "licencas_detalhadas" ? "Licenças Detalhadas" : "Documentação Detalhada"}
                  </h1>
                  <p className="text-sm text-slate-500 font-medium">
                    {activeTab === "licencas_detalhadas" ? "Gestão de veículos e conformidade" : "Documentação do sistema (DOC_SISTEMA)"}
                  </p>
                </div>
                <div className="flex gap-2 items-center">
                  {activeTab === "licencas_documentos" && (
                    <button
                      onClick={() => setExibirDocsSemPlaca(!exibirDocsSemPlaca)}
                      className={cn(
                        "flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all border shadow-sm bg-white hover:bg-slate-50",
                        exibirDocsSemPlaca 
                          ? "text-blue-600 border-blue-100 hover:border-blue-200" 
                          : "text-slate-500 border-slate-200 hover:border-slate-300"
                      )}
                    >
                      {exibirDocsSemPlaca ? <Eye size={14} /> : <EyeOff size={14} />}
                      {exibirDocsSemPlaca ? "Exibindo Docs sem Placa" : "Ocultando Docs sem Placa"}
                    </button>
                  )}
                  <button 
                    onClick={() => setIsFilterVisible(!isFilterVisible)}
                    className={cn(
                      "flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-black transition-all border shadow-sm",
                      isFilterVisible 
                        ? "bg-slate-900 text-white border-slate-900 shadow-slate-200" 
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                    )}
                  >
                    {isFilterVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    {isFilterVisible ? "Ocultar Filtros" : "Mostrar Filtros"}
                  </button>
                  <button 
                    onClick={() => {
                      setSelectedOperation([]);
                      setSelectedStatus([]);
                      setSelectedCity([]);
                      setSelectedDriver([]);
                      setSelectedEmpresa([]);
                      setSelectedRazaoSocial([]);
                      setSelectedEstado([]);
                      setSelectedFleetDoc([]);
                      setSelectedPlateDoc([]);
                      setSelectedDescDoc([]);
                      setSelectedObsDoc([]);
                      setSelectedVencimentoDoc([]);
                      setSelectedPagamentoDoc([]);
                      setSelectedParcelaDoc([]);
                      setSelectedStatusDoc([]);
                      setIsPagos100(false);
                      setIsParcelaUnica(false);
                      setSearchTerm("");
                    }}
                    className="px-6 py-3 text-slate-500 hover:text-red-600 hover:bg-white rounded-2xl text-sm font-black transition-all border border-transparent hover:border-red-100 hover:shadow-md flex items-center gap-2"
                  >
                    <RotateCcw size={16} />
                    Limpar
                  </button>
                </div>
              </div>

                <AnimatePresence mode="wait">
                  {isFilterVisible && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto', transitionEnd: { overflow: 'visible' } }}
                      exit={{ opacity: 0, height: 0, transition: { overflow: 'hidden' } }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                      className="overflow-hidden relative z-40"
                      key="filter-panel"
                    >
                      <div className="glass-card p-8 rounded-3xl space-y-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-6 items-end">
                          {activeTab === "licencas_detalhadas" ? (
                            <>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Operação"
                                  options={operations}
                                  selected={selectedOperation}
                                  onChange={setSelectedOperation}
                                />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Status Documental"
                                  options={['ok', 'atencao', 'critico', 'vencido']}
                                  selected={selectedStatus}
                                  onChange={setSelectedStatus}
                                  formatOption={(opt) => {
                                    if (opt === 'ok') return 'OK (Regular)';
                                    if (opt === 'atencao') return 'Atenção (30 dias)';
                                    if (opt === 'critico') return 'Crítico (7 dias)';
                                    if (opt === 'vencido') return 'Vencido';
                                    return opt;
                                  }}
                                />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Cidade / Base"
                                  options={cities}
                                  selected={selectedCity}
                                  onChange={setSelectedCity}
                                />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Motorista"
                                  options={drivers}
                                  selected={selectedDriver}
                                  onChange={setSelectedDriver}
                                />
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="space-y-2">
                                 <MultiSelect 
                                   label="Status"
                                   options={['vencido', 'critico', 'atencao', 'ok']}
                                   selected={selectedStatusDoc}
                                   onChange={setSelectedStatusDoc}
                                   formatOption={(opt) => {
                                     if (opt === 'vencido') return 'Vencido';
                                     if (opt === 'critico') return 'Crítico (7d)';
                                     if (opt === 'atencao') return 'Atenção (30d)';
                                     if (opt === 'ok') return 'OK (Regular)';
                                     return opt;
                                   }}
                                 />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Frota"
                                  options={frotasDoc}
                                  selected={selectedFleetDoc}
                                  onChange={setSelectedFleetDoc}
                                />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Placa"
                                  options={placasDoc}
                                  selected={selectedPlateDoc}
                                  onChange={setSelectedPlateDoc}
                                />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Documento"
                                  options={descricoesDoc}
                                  selected={selectedDescDoc}
                                  onChange={setSelectedDescDoc}
                                />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Prazo / Validade"
                                  options={vencimentosDoc}
                                  selected={selectedVencimentoDoc}
                                  onChange={setSelectedVencimentoDoc}
                                  formatOption={formatDaysRemain}
                                />
                              </div>
                              <div className="space-y-2">
                                 <MultiSelect 
                                  label="Parcela"
                                  options={parcelasDoc}
                                  selected={selectedParcelaDoc}
                                  onChange={setSelectedParcelaDoc}
                                />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Observações"
                                  options={observacoesDoc}
                                  selected={selectedObsDoc}
                                  onChange={setSelectedObsDoc}
                                />
                              </div>
                              <div className="space-y-2">
                                <MultiSelect 
                                  label="Data Pagamento"
                                  options={pagamentosDoc}
                                  selected={selectedPagamentoDoc}
                                  onChange={setSelectedPagamentoDoc}
                                  formatOption={formatBRDate}
                                />
                              </div>
                            </>
                          )}
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Busca Rápida</label>
                            <div className="relative">
                              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                              <input 
                                type="text" 
                                placeholder="Placa..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-2xl text-sm outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm h-[48px]"
                              />
                            </div>
                          </div>

                          {/* Toggle Buttons aligned at the end of the grid */}
                          {activeTab === "licencas_documentos" && (
                            <div className="lg:col-span-2 xl:col-span-2 flex items-center gap-3 h-[48px]">
                              <button
                                onClick={() => setIsParcelaUnica(!isParcelaUnica)}
                                className={cn(
                                  "flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border shadow-sm h-full",
                                  isParcelaUnica 
                                    ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-200 scale-[1.02]" 
                                    : "bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:shadow-md"
                                )}
                              >
                                <ShieldCheck size={16} />
                                {isParcelaUnica ? "Única" : "Parcela Única"}
                              </button>
                              <button
                                onClick={() => setIsPagos100(!isPagos100)}
                                className={cn(
                                  "flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border shadow-sm h-full",
                                  isPagos100 
                                    ? "bg-green-600 text-white border-green-600 shadow-lg shadow-green-200 scale-[1.02]" 
                                    : "bg-white text-slate-600 border-slate-200 hover:border-green-300 hover:shadow-md"
                                )}
                              >
                                <CheckCircle2 size={16} />
                                {isPagos100 ? "Pagos" : "100% Pagos"}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="glass-card rounded-3xl flex flex-col h-[700px] overflow-hidden relative">
                  <div className="p-8 border-b border-white/20 flex items-center justify-between shrink-0">
                    <h2 className="text-2xl font-display font-black text-slate-900">Frota e Documentação</h2>
                    <div className="flex items-center gap-4">
                      <div className="flex glass p-1.5 rounded-2xl mr-4 shadow-inner">
                        <button 
                          onClick={exportToExcel}
                          className="flex items-center gap-2 px-4 py-2 text-[10px] font-black text-slate-600 hover:bg-white hover:text-green-600 hover:shadow-md rounded-xl transition-all uppercase tracking-widest"
                          title="Exportar Planilha de Frota"
                        >
                          <FileSpreadsheet size={16} />
                          Excel
                        </button>
                        <button 
                          onClick={exportToPDF}
                          className="flex items-center gap-2 px-4 py-2 text-[10px] font-black text-slate-600 hover:bg-white hover:text-red-600 hover:shadow-md rounded-xl transition-all uppercase tracking-widest"
                          title="Exportar Relatório PDF"
                        >
                          <FileText size={16} />
                          PDF
                        </button>
                        <button 
                          onClick={handlePrint}
                          className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-white hover:shadow-sm rounded-md transition-all"
                          title="Imprimir"
                        >
                          <Printer size={14} className="text-blue-600" />
                          IMPRIMIR
                        </button>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-4 text-[10px] font-bold uppercase text-slate-400">
                          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-green-500"></div> OK</div>
                          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-amber-500"></div> 30 Dias</div>
                          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-orange-500"></div> 7 Dias</div>
                          <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-red-500"></div> Vencido</div>
                        </div>
                        <span className="text-xs text-slate-500 font-medium">
                          Exibindo {filteredFleet.length} de {fleet.length} veículos
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Top Scrollbar */}
                  <div 
                    className="overflow-x-auto border-b border-slate-100 bg-slate-50/50 scrollbar-none"
                    onScroll={(e) => {
                      const bottomScroll = document.getElementById('fleet-table-container');
                      if (bottomScroll) bottomScroll.scrollLeft = e.currentTarget.scrollLeft;
                    }}
                  >
                    <div style={{ width: '1500px', height: '8px' }}></div>
                  </div>

                  <div 
                    id="fleet-table-container"
                    className="overflow-x-scroll overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent"
                    onScroll={(e) => {
                      const topScroll = e.currentTarget.previousElementSibling;
                      if (topScroll) topScroll.scrollLeft = e.currentTarget.scrollLeft;
                    }}
                  >
                    <table className="w-full text-left border-collapse min-w-[1500px]">
                      <thead className="sticky top-0 z-30">
                        <tr className="bg-slate-50 text-slate-500 text-[10px] uppercase tracking-wider">
                          {activeTab === "licencas_documentos" ? (
                            <>
                              <th className="px-6 py-4 font-bold border-b border-slate-100 sticky left-0 bg-slate-50 z-40">Frota</th>
                              <th className="px-6 py-4 font-bold border-b border-slate-100 sticky left-[80px] bg-slate-50 z-40">Placa</th>
                              {DOC_SISTEMA_COLUMNS.filter(c => c !== "Frota" && c !== "Placa").map(col => (
                                <th key={col} className="px-4 py-4 font-bold border-b border-slate-100 text-center min-w-[120px] bg-slate-50">
                                  {col === "Vencimento" ? "Validade" : col}
                                </th>
                              ))}
                            </>
                          ) : (
                            <>
                              <th className="px-6 py-4 font-bold border-b border-slate-100 sticky left-0 bg-slate-50 z-40">Frota</th>
                              <th className="px-6 py-4 font-bold border-b border-slate-100 sticky left-[80px] bg-slate-50 z-40">Placa</th>
                              <th className="px-6 py-4 font-bold border-b border-slate-100 bg-slate-50">Operação</th>
                              <th className="px-6 py-4 font-bold border-b border-slate-100 bg-slate-50">Motorista</th>
                              <th className="px-6 py-4 font-bold border-b border-slate-100 bg-slate-50">Banheiro</th>
                              {/* Dynamic Document Headers */}
                              {visibleDocumentTypes.map(({ type, validity }) => (
                                <th key={type} className="px-4 py-4 font-bold border-b border-slate-100 text-center min-w-[130px] group/header relative bg-slate-50">
                                  <div className="flex flex-col items-center">
                                    <span className="whitespace-nowrap">{type}</span>
                                    {validity && (
                                      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 opacity-0 group-hover/header:opacity-100 transition-opacity bg-slate-800 text-white text-[8px] px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap z-50">
                                        Validade: {validity}
                                      </div>
                                    )}
                                  </div>
                                </th>
                              ))}
                              <th className="px-6 py-4 font-bold border-b border-slate-100 bg-slate-50">Cidade / Base</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredFleet.map((v) => (
                          <tr key={v.id} className="hover:bg-slate-50 transition-colors group">
                            <td className="px-6 py-4 sticky left-0 bg-white group-hover:bg-slate-50 z-20 border-r border-slate-100">
                              <span className="text-[11px] font-bold text-blue-600">{v.fleet}</span>
                            </td>
                            <td className="px-6 py-4 sticky left-[80px] bg-white group-hover:bg-slate-50 z-20 border-r border-slate-100">
                              <div className="flex items-center gap-2">
                                {v.plate && (
                                  <div className={cn(
                                    "w-2 h-2 rounded-full",
                                    v.overallStatus === 'ok' ? "bg-green-500" :
                                    v.overallStatus === 'atencao' ? "bg-amber-500" :
                                    v.overallStatus === 'critico' ? "bg-orange-500" : "bg-red-500"
                                  )}></div>
                                )}
                                <p className="font-bold text-sm tracking-wide">{v.plate}</p>
                              </div>
                            </td>

                            {activeTab === "licencas_documentos" ? (
                              <>
                                {DOC_SISTEMA_COLUMNS.filter(c => c !== "Frota" && c !== "Placa").map(col => {
                                  // Flexible lookup for extraData
                                  let val = v.extraData?.[col];
                                  if (val === undefined || val === null || val === "") {
                                    // Try case-insensitive and accent-insensitive match
                                    const normalizedCol = col.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
                                    const foundKey = Object.keys(v.extraData || {}).find(k => 
                                      k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() === normalizedCol
                                    );
                                    if (foundKey) val = v.extraData[foundKey];
                                  }

                                  // Format dates to BR format
                                  if (col === "Emissão" || col === "Vencimento" || col === "Pagamento") {
                                    val = formatBRDate(val);
                                  }

                                  const isDateCol = col === "Emissão" || col === "Vencimento" || col === "Pagamento";
                                  const isVencimento = col === "Vencimento";
                                  const isPagamento = col === "Pagamento";

                                  if (isDateCol) {
                                    // Use row-specific status if available, otherwise fallback to first doc
                                    const status = v.extraData?._status || v.documents[0]?.status;
                                    const days = v.extraData?._daysRemaining !== undefined ? v.extraData._daysRemaining : v.documents[0]?.daysRemaining;

                                    return (
                                      <td key={col} className="px-4 py-4 text-center whitespace-nowrap">
                                        <div className="flex flex-col items-center gap-1">
                                          <span className={cn(
                                            "text-[11px] font-bold px-3 py-1 rounded-full",
                                            col === "Emissão" ? "bg-slate-100 text-slate-600" : (
                                              status === 'ok' ? "bg-green-100 text-green-700" :
                                              status === 'atencao' ? "bg-amber-100 text-amber-700" :
                                              status === 'critico' ? "bg-orange-100 text-orange-700" : "bg-red-100 text-red-700"
                                            )
                                          )}>
                                            {val || "-"}
                                          </span>
                                          {(isVencimento || isPagamento) && val && val !== "-" && (
                                            <span className="text-[9px] font-black text-slate-400 uppercase">
                                              {status === 'vencido' ? `VENCIDO ${Math.abs(days || 0)}D` : (days !== undefined && days < 999 ? `${days}D` : "")}
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                    );
                                  }

                                  let displayVal = val || "-";
                                  if (col === "Observações" && typeof displayVal === "string" && displayVal.length > 50) {
                                    displayVal = displayVal.substring(0, 47) + "...";
                                  }

                                  return (
                                    <td key={col} className="px-4 py-4 text-center text-[11px] font-medium text-slate-600 whitespace-nowrap">
                                      <div className={cn(col === "Observações" && "max-w-[250px] overflow-hidden text-ellipsis")} title={val && val.length > 50 ? val : undefined}>
                                        {displayVal}
                                      </div>
                                    </td>
                                  );
                                })}
                              </>
                            ) : (
                              <>
                                <td className="px-6 py-4">
                                  <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-[10px] font-bold uppercase whitespace-nowrap">
                                    {v.operation}
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-[11px] font-bold text-slate-700 whitespace-nowrap">{v.driver}</td>
                                <td className="px-6 py-4 text-[11px] font-bold text-slate-700 whitespace-nowrap">{v.hasBathroom || "-"}</td>
                                
                                {/* Dynamic Document Cells */}
                                {visibleDocumentTypes.map(({ type }) => {
                                  const doc = v.documents.find(d => d.type === type);
                                  return (
                                    <td key={type} className="px-4 py-4 text-center">
                                      {doc ? (
                                        <div className="flex flex-col items-center gap-1">
                                          <span className={cn(
                                            "text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap",
                                            doc.status === 'ok' ? "bg-green-100 text-green-700" :
                                            doc.status === 'atencao' ? "bg-amber-100 text-amber-700" :
                                            doc.status === 'critico' ? "bg-orange-100 text-orange-700" : "bg-red-100 text-red-700"
                                          )}>
                                            {doc.expiryDate}
                                          </span>
                                          {doc.status !== 'ok' && (
                                            <span className="text-[8px] uppercase font-bold text-slate-400">
                                              {doc.status === 'vencido' ? 'Vencido' : `${doc.daysRemaining}d`}
                                            </span>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-slate-200 text-[10px]">-</span>
                                      )}
                                    </td>
                                  );
                                })}
                                
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium whitespace-nowrap">
                                    <MapIcon size={12} />
                                    {v.cityBase}
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  
                  {/* Validity Legend */}
                  {visibleDocumentTypes.some(t => t.validity) && (
                    <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Prazos de Validade:</span>
                      {visibleDocumentTypes.filter(t => t.validity).map(t => (
                        <div key={t.type} className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-slate-600">{t.type}:</span>
                          <span className="text-[10px] font-medium text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">{t.validity}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === "settings" && fleet.length > 0 && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-5xl mx-auto space-y-8"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900">Configurações do Sistema</h1>
                    <p className="text-sm text-slate-500">Gerencie as preferências e parâmetros do LogiFleet</p>
                  </div>
                  <button className="px-6 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all shadow-md shadow-blue-100">
                    Salvar Alterações
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                  <div className="md:col-span-1 space-y-4">
                    <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
                      <nav className="space-y-1">
                        {[
                          { id: 'geral', label: 'Geral', icon: Settings },
                          { id: 'notificacoes', label: 'Notificações', icon: Bell },
                          { id: 'operacoes', label: 'Operações', icon: Truck },
                          { id: 'exportacao', label: 'Exportação', icon: FileText },
                          { id: 'seguranca', label: 'Segurança', icon: ShieldCheck },
                        ].map((tab) => (
                          <button 
                            key={tab.id}
                            onClick={() => setActiveSettingsTab(tab.id)}
                            className={cn(
                              "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all text-sm font-bold",
                              activeSettingsTab === tab.id 
                                ? "bg-blue-50 text-blue-700" 
                                : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                            )}
                          >
                            <tab.icon size={18} />
                            {tab.label}
                          </button>
                        ))}
                      </nav>
                    </div>
                    <div className="bg-slate-900 p-6 rounded-2xl text-white shadow-lg relative overflow-hidden">
                      <div className="relative z-10">
                        <p className="text-[10px] font-bold uppercase opacity-60 mb-1">Status da Licença</p>
                        <p className="text-lg font-black text-blue-400">ENTERPRISE</p>
                        <div className="mt-4 flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                          <p className="text-[10px] opacity-70">Sistema Operacional</p>
                        </div>
                      </div>
                      <ShieldCheck className="absolute -right-4 -bottom-4 w-24 h-24 opacity-10 -rotate-12" />
                    </div>
                  </div>

                  <div className="md:col-span-3 space-y-6">
                    {activeSettingsTab === 'geral' && (
                      <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                          <h3 className="font-bold text-lg border-b border-slate-100 pb-4">Preferências Gerais</h3>
                          
                          <div className="space-y-6">
                            <div className="grid grid-cols-2 gap-6">
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">Nome da Empresa</label>
                                <input 
                                  type="text" 
                                  value={settings.companyName} 
                                  onChange={(e) => setSettings({...settings, companyName: e.target.value})}
                                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                                />
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">Fuso Horário</label>
                                <select 
                                  value={settings.timezone}
                                  onChange={(e) => setSettings({...settings, timezone: e.target.value})}
                                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                                >
                                  <option>Brasília (GMT-3)</option>
                                  <option>Manaus (GMT-4)</option>
                                  <option>Fernando de Noronha (GMT-2)</option>
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">Idioma do Sistema</label>
                                <select className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all">
                                  <option>Português (Brasil)</option>
                                  <option>English (US)</option>
                                  <option>Español</option>
                                </select>
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">Intervalo de Atualização (Segundos)</label>
                                <input 
                                  type="number" 
                                  value={settings.refreshInterval} 
                                  onChange={(e) => setSettings({...settings, refreshInterval: parseInt(e.target.value) || 60})}
                                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                                />
                              </div>
                            </div>

                            <div className="pt-4 space-y-4">
                              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Limites de Alerta (Dias)</h4>
                              <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                                  <label className="text-[10px] font-bold text-amber-600 uppercase block mb-2">Atenção</label>
                                  <input 
                                    type="number" 
                                    value={settings.alertAttention} 
                                    onChange={(e) => setSettings({...settings, alertAttention: parseInt(e.target.value) || 30})}
                                    className="w-full px-3 py-1.5 bg-white border border-amber-200 rounded-lg text-sm font-bold outline-none focus:ring-2 focus:ring-amber-500" 
                                  />
                                </div>
                                <div className="p-4 bg-orange-50 rounded-2xl border border-orange-100">
                                  <label className="text-[10px] font-bold text-orange-600 uppercase block mb-2">Crítico</label>
                                  <input 
                                    type="number" 
                                    value={settings.alertCritical} 
                                    onChange={(e) => setSettings({...settings, alertCritical: parseInt(e.target.value) || 7})}
                                    className="w-full px-3 py-1.5 bg-white border border-orange-200 rounded-lg text-sm font-bold outline-none focus:ring-2 focus:ring-orange-500" 
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="pt-4 space-y-4">
                              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Identidade Visual</h4>
                              <div className="space-y-4">
                                <div className="flex items-center gap-6 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                                  <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center border border-slate-200 overflow-hidden shrink-0">
                                    <img src={settings.logoUrl || UNI_LOGO} alt="Logo Preview" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
                                  </div>
                                  <div className="flex-1 space-y-1.5">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase">URL do Logotipo</label>
                                    <input 
                                      type="text" 
                                      value={settings.logoUrl} 
                                      onChange={(e) => setSettings({...settings, logoUrl: e.target.value})}
                                      placeholder="https://exemplo.com/logo.png"
                                      className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                                    />
                                    <p className="text-[10px] text-slate-400 italic">Insira a URL de uma imagem PNG ou JPG para ser exibida nos relatórios.</p>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                                  <div>
                                    <p className="text-sm font-bold text-slate-800">Logo UNI nos Relatórios</p>
                                    <p className="text-[11px] text-slate-500">Exibir marca UNI em PDFs e cabeçalho</p>
                                  </div>
                                  <div 
                                    onClick={() => setSettings({...settings, showLogo: !settings.showLogo})}
                                    className={cn(
                                      "w-12 h-6 rounded-full relative cursor-pointer transition-all duration-300",
                                      settings.showLogo ? "bg-blue-600" : "bg-slate-200"
                                    )}
                                  >
                                    <div className={cn(
                                      "absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-300 shadow-sm",
                                      settings.showLogo ? "right-1" : "left-1"
                                    )}></div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {activeSettingsTab === 'notificacoes' && (
                      <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                            <h3 className="font-bold text-lg">Canais e Contatos de Notificação</h3>
                            <div className="flex items-center gap-3">
                              <button 
                                onClick={handleManualTrigger}
                                className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-200 transition-all"
                              >
                                APENAS RESUMO
                              </button>
                              <button 
                                onClick={handleAutoSendPDF}
                                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all shadow-md shadow-blue-100"
                              >
                                <Send size={16} />
                                GERAR PDF E DISPARAR
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="space-y-6">
                              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ativação de Canais</h4>
                              <div className="space-y-3">
                                {[
                                  { key: 'email', label: 'Alertas por E-mail', desc: 'Habilita o envio do resumo executivo por e-mail', icon: Mail },
                                  { key: 'push', label: 'Push Notifications', desc: 'Alertas em tempo real no navegador', icon: Bell },
                                  { key: 'weekly', label: 'Relatório Semanal', desc: 'Geração automática de PDF consolidado', icon: FileText },
                                  { key: 'whatsapp', label: 'Integração WhatsApp', desc: 'Habilita o compartilhamento via WhatsApp', icon: MessageSquare },
                                ].map((item) => (
                                  <div key={item.key} className="flex items-center justify-between p-3 rounded-xl border border-slate-50 hover:bg-slate-50 transition-all group">
                                    <div className="flex items-center gap-3">
                                      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 group-hover:bg-blue-100 group-hover:text-blue-600 transition-all">
                                        <item.icon size={16} />
                                      </div>
                                      <div>
                                        <p className="text-xs font-bold text-slate-800">{item.label}</p>
                                        <p className="text-[10px] text-slate-500">{item.desc}</p>
                                      </div>
                                    </div>
                                    <div 
                                      onClick={() => setSettings({
                                        ...settings, 
                                        notifications: {
                                          ...settings.notifications, 
                                          [item.key]: !settings.notifications[item.key as keyof typeof settings.notifications]
                                        }
                                      })}
                                      className={cn(
                                        "w-10 h-5 rounded-full relative cursor-pointer transition-all duration-300",
                                        settings.notifications[item.key as keyof typeof settings.notifications] ? "bg-blue-600" : "bg-slate-200"
                                      )}
                                    >
                                      <div className={cn(
                                        "absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all duration-300 shadow-sm",
                                        settings.notifications[item.key as keyof typeof settings.notifications] ? "right-0.5" : "left-0.5"
                                      )}></div>
                                    </div>
                                  </div>
                                ))}
                              </div>

                              <div className="pt-4 space-y-3">
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Frequência de Relatórios</h4>
                                <select 
                                  value={settings.reportFrequency} 
                                  onChange={(e) => setSettings({...settings, reportFrequency: e.target.value})}
                                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                                >
                                  <option value="daily">Diário</option>
                                  <option value="weekly">Semanal</option>
                                  <option value="biweekly">Quinzenal</option>
                                  <option value="monthly">Mensal</option>
                                </select>
                                {settings.lastSentDate && (
                                  <div className="p-3 bg-blue-50 rounded-xl border border-blue-100">
                                    <p className="text-[10px] font-bold text-blue-600 uppercase">Último Envio Automático</p>
                                    <p className="text-xs text-blue-800 font-medium">{format(new Date(settings.lastSentDate), "dd/MM/yyyy HH:mm")}</p>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="space-y-6">
                              <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Lista de E-mails</h4>
                                  <button 
                                    onClick={() => setSettings({...settings, notificationEmails: [...(settings.notificationEmails || []), ""]})}
                                    className="p-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-all"
                                  >
                                    <Plus size={14} />
                                  </button>
                                </div>
                                <div className="space-y-2 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar">
                                  {(settings.notificationEmails || []).map((email: string, index: number) => (
                                    <div key={index} className="flex items-center gap-2">
                                      <div className="relative flex-1">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                        <input 
                                          type="email" 
                                          value={email} 
                                          onChange={(e) => {
                                            const newEmails = [...settings.notificationEmails];
                                            newEmails[index] = e.target.value;
                                            setSettings({...settings, notificationEmails: newEmails});
                                          }}
                                          placeholder="diretoria@empresa.com.br"
                                          className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                                        />
                                      </div>
                                      <button 
                                        onClick={() => {
                                          const newEmails = settings.notificationEmails.filter((_: any, i: number) => i !== index);
                                          setSettings({...settings, notificationEmails: newEmails});
                                        }}
                                        className="p-2 text-slate-400 hover:text-red-500 transition-all"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  ))}
                                  {(!settings.notificationEmails || settings.notificationEmails.length === 0) && (
                                    <p className="text-[10px] text-slate-400 italic text-center py-2">Nenhum e-mail cadastrado.</p>
                                  )}
                                </div>
                              </div>

                              <div className="space-y-4 pt-4 border-t border-slate-100">
                                <div className="flex items-center justify-between">
                                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Lista de WhatsApp</h4>
                                  <button 
                                    onClick={() => setSettings({...settings, notificationWhatsapps: [...(settings.notificationWhatsapps || []), ""]})}
                                    className="p-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-all"
                                  >
                                    <Plus size={14} />
                                  </button>
                                </div>
                                <div className="space-y-2 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar">
                                  {(settings.notificationWhatsapps || []).map((num: string, index: number) => (
                                    <div key={index} className="flex items-center gap-2">
                                      <div className="relative flex-1">
                                        <MessageSquare className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                        <input 
                                          type="text" 
                                          value={num} 
                                          onChange={(e) => {
                                            const newNums = [...settings.notificationWhatsapps];
                                            newNums[index] = e.target.value;
                                            setSettings({...settings, notificationWhatsapps: newNums});
                                          }}
                                          placeholder="5511999999999"
                                          className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                                        />
                                      </div>
                                      <button 
                                        onClick={() => {
                                          const newNums = settings.notificationWhatsapps.filter((_: any, i: number) => i !== index);
                                          setSettings({...settings, notificationWhatsapps: newNums});
                                        }}
                                        className="p-2 text-slate-400 hover:text-red-500 transition-all"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  ))}
                                  {(!settings.notificationWhatsapps || settings.notificationWhatsapps.length === 0) && (
                                    <p className="text-[10px] text-slate-400 italic text-center py-2">Nenhum WhatsApp cadastrado.</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          <p className="text-[10px] text-slate-400 italic pt-4 border-t border-slate-100">
                            * O disparo manual abrirá janelas individuais para cada contato de WhatsApp com um intervalo de 1 segundo entre elas.
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {activeSettingsTab === 'operacoes' && (
                      <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                          <h3 className="font-bold text-lg border-b border-slate-100 pb-4">Gestão de Operações</h3>
                          <div className="space-y-6">
                            <div className="space-y-3">
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Operações Ativas (Detectadas)</label>
                              <div className="flex flex-wrap gap-2">
                                {operations.map(op => (
                                  <div key={op} className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold border border-blue-100">
                                    {op}
                                  </div>
                                ))}
                              </div>
                              <p className="text-[10px] text-slate-400 italic">As operações são detectadas automaticamente a partir dos dados da planilha.</p>
                            </div>
                            
                            <div className="space-y-3">
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Documentos Obrigatórios Monitorados</label>
                              <div className="grid grid-cols-2 gap-3">
                                {["CRLV", "ANTT", "CRONOTACÓGRAFO", "CIV", "CIPP", "OPP"].map(doc => (
                                  <div key={doc} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/50">
                                    <span className="text-xs font-bold text-slate-700">{doc}</span>
                                    <div 
                                      onClick={() => {
                                        const newDocs = settings.requiredDocuments.includes(doc)
                                          ? settings.requiredDocuments.filter(d => d !== doc)
                                          : [...settings.requiredDocuments, doc];
                                        setSettings({...settings, requiredDocuments: newDocs});
                                      }}
                                      className={cn(
                                        "w-10 h-5 rounded-full relative cursor-pointer transition-all",
                                        settings.requiredDocuments.includes(doc) ? "bg-blue-600" : "bg-slate-200"
                                      )}
                                    >
                                      <div className={cn(
                                        "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                                        settings.requiredDocuments.includes(doc) ? "right-1" : "left-1"
                                      )}></div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {activeSettingsTab === 'exportacao' && (
                      <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                          <h3 className="font-bold text-lg border-b border-slate-100 pb-4">Configurações de Exportação</h3>
                          <div className="space-y-6">
                            <div className="space-y-3">
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Formato Padrão de Relatório</label>
                              <div className="grid grid-cols-3 gap-4">
                                {['PDF Gerencial', 'Excel Detalhado', 'CSV'].map(format => (
                                  <button 
                                    key={format} 
                                    onClick={() => setSettings({...settings, exportFormat: format})}
                                    className={cn(
                                      "p-4 rounded-xl border text-center transition-all",
                                      settings.exportFormat === format ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500 hover:border-blue-200"
                                    )}
                                  >
                                    <p className="text-xs font-bold">{format}</p>
                                  </button>
                                ))}
                              </div>
                            </div>
                            
                            <div className="space-y-4">
                              <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100">
                                <div>
                                  <p className="text-sm font-bold text-slate-800">Incluir Gráficos no PDF</p>
                                  <p className="text-[11px] text-slate-500">Adiciona sumário visual ao início do documento</p>
                                </div>
                                <div 
                                  onClick={() => setSettings({...settings, includeCharts: !settings.includeCharts})}
                                  className={cn(
                                    "w-12 h-6 rounded-full relative cursor-pointer transition-all",
                                    settings.includeCharts ? "bg-blue-600" : "bg-slate-200"
                                  )}
                                >
                                  <div className={cn(
                                    "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                                    settings.includeCharts ? "right-1" : "left-1"
                                  )}></div>
                                </div>
                              </div>
                              <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100">
                                <div>
                                  <p className="text-sm font-bold text-slate-800">Assinatura Digital</p>
                                  <p className="text-[11px] text-slate-500">Incluir campo de assinatura para diretoria</p>
                                </div>
                                <div 
                                  onClick={() => setSettings({...settings, digitalSignature: !settings.digitalSignature})}
                                  className={cn(
                                    "w-12 h-6 rounded-full relative cursor-pointer transition-all",
                                    settings.digitalSignature ? "bg-blue-600" : "bg-slate-200"
                                  )}
                                >
                                  <div className={cn(
                                    "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                                    settings.digitalSignature ? "right-1" : "left-1"
                                  )}></div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {activeSettingsTab === 'seguranca' && (
                      <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
                          <h3 className="font-bold text-lg border-b border-slate-100 pb-4">Segurança e Acesso</h3>
                          <div className="space-y-6">
                            <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 flex items-start gap-4">
                              <ShieldCheck className="text-blue-600 shrink-0" size={24} />
                              <div>
                                <p className="text-sm font-bold text-blue-900">Proteção de Dados Ativa</p>
                                <p className="text-xs text-blue-700 mt-1">Sua conexão está criptografada e os dados da frota estão protegidos conforme a LGPD.</p>
                              </div>
                            </div>
                            
                            <div className="space-y-4">
                              <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100">
                                <div>
                                  <p className="text-sm font-bold text-slate-800">Autenticação em Duas Etapas (2FA)</p>
                                  <p className="text-[11px] text-slate-500">Exigir código via SMS ou App para login</p>
                                </div>
                                <div 
                                  onClick={() => setSettings({...settings, twoFactor: !settings.twoFactor})}
                                  className={cn(
                                    "w-12 h-6 rounded-full relative cursor-pointer transition-all",
                                    settings.twoFactor ? "bg-blue-600" : "bg-slate-200"
                                  )}
                                >
                                  <div className={cn(
                                    "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                                    settings.twoFactor ? "right-1" : "left-1"
                                  )}></div>
                                </div>
                              </div>
                              <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100">
                                <div>
                                  <p className="text-sm font-bold text-slate-800">Logs de Auditoria</p>
                                  <p className="text-[11px] text-slate-500">Registrar todas as alterações feitas no sistema</p>
                                </div>
                                <div 
                                  onClick={() => setSettings({...settings, auditLogs: !settings.auditLogs})}
                                  className={cn(
                                    "w-12 h-6 rounded-full relative cursor-pointer transition-all",
                                    settings.auditLogs ? "bg-blue-600" : "bg-slate-200"
                                  )}
                                >
                                  <div className={cn(
                                    "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                                    settings.auditLogs ? "right-1" : "left-1"
                                  )}></div>
                                </div>
                              </div>
                            </div>

                            <div className="pt-4">
                              <button className="w-full py-3 border-2 border-red-100 text-red-600 rounded-xl text-sm font-bold hover:bg-red-50 transition-all">
                                Redefinir Todas as Configurações
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "map" && fleet.length > 0 && (
              <motion.div 
                key="map"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="h-full glass-card rounded-3xl relative overflow-hidden flex flex-col"
              >
                {/* Toggle Filters Button */}
                <div className="absolute top-4 right-4 z-[1001] flex flex-col gap-2 pointer-events-none">
                  <button 
                    onClick={() => setShowMapFilters(!showMapFilters)}
                    className="p-3 bg-white/80 backdrop-blur-md border border-slate-200 rounded-2xl shadow-xl text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-all group pointer-events-auto"
                    title={showMapFilters ? "Ocultar Filtros" : "Mostrar Filtros"}
                  >
                    {showMapFilters ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>

                {/* Map Filters Bar - Refined Glass Style */}
                <AnimatePresence>
                  {showMapFilters && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden bg-white/40 border-b border-white/20 backdrop-blur-xl z-10"
                    >
                      <div className="p-5">
                        <div className="flex flex-col lg:flex-row gap-6 items-end">
                          <div className="flex-1 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 w-full">
                            <MultiSelect 
                              label="Operação"
                              options={operations}
                              selected={selectedOperation}
                              onChange={setSelectedOperation}
                              placeholder="Todas as Operações"
                            />
                            <MultiSelect 
                              label="Cidade / Base"
                              options={cities}
                              selected={selectedCity}
                              onChange={setSelectedCity}
                              placeholder="Todas as Cidades"
                            />
                            
                            {/* Route Simulation Section */}
                            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4 bg-blue-50/30 p-3 rounded-[2rem] border border-blue-100/50">
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Rota: Origem</label>
                                <select 
                                  value={originCity}
                                  onChange={(e) => setOriginCity(e.target.value)}
                                  className="w-full bg-white/80 border border-blue-100 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm"
                                >
                                  <option value="">Selecione Origem</option>
                                  {cities.map(city => (
                                    <option key={city} value={city}>{city}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-blue-600 uppercase tracking-widest ml-1">Destino</label>
                                <select 
                                  value={destinationCity}
                                  onChange={(e) => setDestinationCity(e.target.value)}
                                  className="w-full bg-white/80 border border-blue-100 rounded-2xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm"
                                >
                                  <option value="">Selecione Destino</option>
                                  {cities.map(city => (
                                    <option key={city} value={city}>{city}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="flex items-end gap-2">
                                <div className="flex-1 bg-slate-900 text-white rounded-2xl px-4 py-2.5 flex flex-col justify-center shadow-xl shadow-slate-200">
                                  <span className="text-[8px] font-black opacity-50 uppercase tracking-tighter">Distância Estimada</span>
                                  <span className="text-sm font-black">{routeDistance ? `${routeDistance} KM` : "---"}</span>
                                </div>
                                <button 
                                  onClick={() => {
                                    setOriginCity("");
                                    setDestinationCity("");
                                    setRouteDistance(null);
                                  }}
                                  className="p-3 bg-white text-slate-400 rounded-2xl hover:text-red-500 hover:shadow-md transition-all border border-slate-100"
                                  title="Limpar Rota"
                                >
                                  <RefreshCw size={16} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <MapTab 
                  vehicles={fleet} 
                  selectedOperation={selectedOperation}
                  selectedStatus={selectedStatus}
                  selectedCity={selectedCity}
                  selectedDriver={selectedDriver}
                  originCity={originCity}
                  destinationCity={destinationCity}
                  setRouteDistance={setRouteDistance}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function NavItem({ icon, label, active, onClick, collapsed }: { icon: any, label: string, active: boolean, onClick: () => void, collapsed: boolean }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 p-3.5 rounded-2xl transition-all duration-300 relative group",
        active 
          ? "bg-blue-600 text-white shadow-lg shadow-blue-200" 
          : "text-slate-500 hover:bg-white hover:text-blue-600 hover:shadow-sm"
      )}
    >
      <div className={cn("shrink-0 transition-transform duration-300", active ? "scale-110" : "group-hover:scale-110")}>
        {icon}
      </div>
      {!collapsed && <span className="font-bold text-sm tracking-tight">{label}</span>}
      {active && !collapsed && (
        <motion.div 
          layoutId="active-indicator"
          className="ml-auto w-1.5 h-1.5 bg-white rounded-full shadow-sm"
        />
      )}
    </button>
  );
}

function NotificationPopover({ expiredDocs, onClose }: { expiredDocs: any[], onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      className="absolute right-0 mt-4 w-96 glass rounded-[2rem] shadow-2xl z-50 overflow-hidden border border-white/40 backdrop-blur-2xl"
    >
      <div className="p-6 border-b border-white/20 flex items-center justify-between bg-white/20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white shadow-lg shadow-blue-200">
            <Bell size={16} />
          </div>
          <h3 className="font-display font-black text-slate-900 tracking-tight">Notificações</h3>
        </div>
        <span className="bg-red-500 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase shadow-sm">
          {expiredDocs.length} Pendências
        </span>
      </div>
      
      <div className="max-h-[450px] overflow-y-auto p-3 space-y-2 scrollbar-hide">
        {expiredDocs.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-400">
            <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center text-green-500 mb-4 opacity-50">
              <CheckCircle2 size={32} />
            </div>
            <p className="text-sm font-black uppercase tracking-widest opacity-50">Tudo em dia!</p>
          </div>
        ) : (
          expiredDocs.map((doc, idx) => (
            <div 
              key={idx}
              className="p-4 rounded-2xl bg-white/40 hover:bg-white/80 transition-all border border-white/40 hover:border-blue-200 hover:shadow-lg group cursor-pointer"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-red-500 flex items-center justify-center text-white shrink-0 group-hover:scale-110 group-hover:rotate-3 transition-transform shadow-md shadow-red-100">
                  <FileWarning size={22} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-black text-slate-900 text-base tracking-tight">{doc.plate}</span>
                    <span className="text-[10px] font-black text-red-600 bg-red-50 px-2 py-0.5 rounded-full uppercase tracking-wider">{doc.type}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 truncate mb-2">{doc.driver}</p>
                  <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    <Clock size={12} className="text-red-400" />
                    <span>Vencido em {doc.expiryDate}</span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
      
      {expiredDocs.length > 0 && (
        <div className="p-6 bg-white/30 border-t border-white/20">
          <button 
            onClick={onClose}
            className="w-full py-3.5 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 active:scale-95"
          >
            Fechar Notificações
          </button>
        </div>
      )}
    </motion.div>
  );
}

function StatCard({ title, value, icon, trend, variant = "default" }: { title: string, value: number | string, icon: any, trend?: string, variant?: "default" | "warning" | "danger" }) {
  const colors = {
    default: "bg-blue-500 text-white shadow-blue-100",
    warning: "bg-amber-500 text-white shadow-amber-100",
    danger: "bg-red-500 text-white shadow-red-100"
  };

  return (
    <div className="glass-card p-6 rounded-3xl relative overflow-hidden group">
      <div className="flex items-start justify-between mb-6">
        <div className={cn("p-3.5 rounded-2xl shadow-lg transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3", colors[variant])}>
          {icon}
        </div>
        {trend && (
          <span className="text-[10px] font-black text-green-600 bg-green-100 px-2.5 py-1 rounded-full uppercase tracking-wider">
            {trend}
          </span>
        )}
      </div>
      <div>
        <p className="text-slate-500 text-xs font-black uppercase tracking-widest mb-1">{title}</p>
        <h4 className="text-4xl font-display font-black text-slate-900 tracking-tight">{value}</h4>
      </div>
      
      {/* Subtle background accent */}
      <div className={cn("absolute -right-4 -bottom-4 w-24 h-24 rounded-full opacity-5 blur-2xl", variant === 'default' ? 'bg-blue-600' : variant === 'warning' ? 'bg-amber-600' : 'bg-red-600')} />
    </div>
  );
}
