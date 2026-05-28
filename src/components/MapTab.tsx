import { useState, useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Truck, MapPin, Info, AlertTriangle, CheckCircle2, Clock, Filter, Layers, Maximize, Plus, Minus, ChevronLeft, ChevronRight } from "lucide-react";
import type { Vehicle } from "../types";
import { cn } from "@/src/lib/utils";
import { motion, AnimatePresence } from "motion/react";

// Fix for default marker icons in Leaflet with React
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIconRetina from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIconRetina,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MapTabProps {
  vehicles: Vehicle[];
  selectedOperation: string[];
  selectedStatus: string[];
  selectedCity: string[];
  selectedDriver: string[];
  originCity: string;
  destinationCity: string;
  setRouteDistance: (distance: number | null) => void;
}

// Pre-defined coordinates for common Brazilian cities/bases to ensure immediate functionality
const CITY_COORDINATES: Record<string, [number, number]> = {
  "UBERLANDIA": [-18.9186, -48.2772],
  "UBERLÂNDIA": [-18.9186, -48.2772],
  "SAO PAULO": [-23.5505, -46.6333],
  "SÃO PAULO": [-23.5505, -46.6333],
  "CUIABA": [-15.6014, -56.0979],
  "CUIABÁ": [-15.6014, -56.0979],
  "GOIANIA": [-16.6869, -49.2648],
  "GOIÂNIA": [-16.6869, -49.2648],
  "MATO GROSSO": [-12.6819, -56.9211],
  "GOIAS": [-15.827, -49.8362],
  "GOIÁS": [-15.827, -49.8362],
  "RONDONOPOLIS": [-16.4677, -54.6361],
  "RONDONÓPOLIS": [-16.4677, -54.6361],
  "SORRISO": [-12.5444, -55.7231],
  "SINOP": [-11.8608, -55.5095],
  "LUCAS DO RIO VERDE": [-13.0644, -55.9103],
  "NOVA MUTUM": [-13.8303, -56.0822],
  "RIO VERDE": [-17.7912, -50.9208],
  "JATAI": [-17.8814, -51.7144],
  "JATAÍ": [-17.8814, -51.7144],
  "BRASILIA": [-15.7801, -47.9292],
  "BRASÍLIA": [-15.7801, -47.9292],
  "BELO HORIZONTE": [-19.9167, -43.9345],
  "RIO DE JANEIRO": [-22.9068, -43.1729],
  "CURITIBA": [-25.4284, -49.2733],
  "PORTO ALEGRE": [-30.0346, -51.2177],
  "SALVADOR": [-12.9714, -38.5014],
  "RECIFE": [-8.0543, -34.8813],
  "FORTALEZA": [-3.7172, -38.5433],
  "MANAUS": [-3.119, -60.0217],
  "BELEM": [-1.4558, -48.4902],
  "BELÉM": [-1.4558, -48.4902],
  "CAMPO GRANDE": [-20.4428, -54.6464],
  "PALMAS": [-10.1675, -48.3277],
  "TERESINA": [-5.092, -42.8038],
  "SAO LUIS": [-2.5307, -44.3068],
  "SÃO LUÍS": [-2.5307, -44.3068],
  "MACEIO": [-9.6658, -35.7353],
  "MACEIÓ": [-9.6658, -35.7353],
  "ARACAJU": [-10.9472, -37.0731],
  "JOAO PESSOA": [-7.115, -34.8631],
  "JOÃO PESSOA": [-7.115, -34.8631],
  "NATAL": [-5.7945, -35.211],
  "FLORIANOPOLIS": [-27.5948, -48.5482],
  "FLORIANÓPOLIS": [-27.5948, -48.5482],
  "VITORIA": [-20.3155, -40.3128],
  "VITÓRIA": [-20.3155, -40.3128],
  "PORTO VELHO": [-8.7612, -63.9039],
  "RIO BRANCO": [-9.9747, -67.8076],
  "BOA VISTA": [2.8235, -60.6758],
  "MACAPA": [0.034, -51.066],
  "MACAPÁ": [0.034, -51.066],
};

const OPERATION_COLORS: Record<string, string> = {
  "BAYER MT": "#00bcff", // Bayer Blue
  "BAYER GO": "#00bcff",
  "CITROSUCO - UBERLANDIA": "#f58220", // Citrosuco Orange
  "CITROSUCO - SÃO PAULO": "#f58220",
  "AMBEV": "#ffcc00",
  "BRF": "#ffde00",
  "JBS": "#004a99",
  "RAIZEN": "#6e2d91",
  "RAÍZEN": "#6e2d91",
  "VALE": "#007a33",
  "default": "#3b82f6"
};

// Helper to create custom colored markers
const createColoredIcon = (color: string) => {
  return L.divIcon({
    html: `<div style="background-color: ${color}; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 4px rgba(0,0,0,0.3);"></div>`,
    className: "custom-marker-icon",
    iconSize: [12, 12],
    iconAnchor: [6, 6]
  });
};

export default function MapTab({ 
  vehicles, 
  selectedOperation, 
  selectedStatus, 
  selectedCity, 
  selectedDriver,
  originCity,
  destinationCity,
  setRouteDistance
}: MapTabProps) {
  const [geocodedVehicles, setGeocodedVehicles] = useState<Vehicle[]>([]);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [routePath, setRoutePath] = useState<[number, number][]>([]);
  const [simulatedPositions, setSimulatedPositions] = useState<Record<string, [number, number]>>({});
  const [simulationActive, setSimulationActive] = useState(false);
  const [mapType, setMapType] = useState<'light' | 'dark' | 'satellite'>('light');
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [showVehicleList, setShowVehicleList] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);

  const mapTiles = {
    light: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    satellite: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
  };

  // Filter vehicles by all criteria and source
  const filteredVehicles = useMemo(() => {
    return vehicles.filter(v => {
      const isLicenca = v.source === "LICENCAS";
      const matchOp = selectedOperation.length === 0 || selectedOperation.includes(v.operation);
      const matchStatus = selectedStatus.length === 0 || selectedStatus.includes(v.overallStatus);
      const matchCity = selectedCity.length === 0 || selectedCity.includes(v.cityBase);
      const matchDriver = selectedDriver.length === 0 || selectedDriver.includes(v.driver);
      return isLicenca && matchOp && matchStatus && matchCity && matchDriver;
    });
  }, [vehicles, selectedOperation, selectedStatus, selectedCity, selectedDriver]);

  // Route simulation logic
  useEffect(() => {
    const calculateRoute = async () => {
      if (!originCity || !destinationCity) {
        setRoutePath([]);
        setRouteDistance(null);
        return;
      }

      const originCoords = CITY_COORDINATES[originCity.toUpperCase().trim()];
      const destCoords = CITY_COORDINATES[destinationCity.toUpperCase().trim()];

      if (originCoords && destCoords) {
        setRoutePath([originCoords, destCoords]);
        
        // Simple Haversine distance calculation
        const R = 6371; // Earth's radius in km
        const dLat = (destCoords[0] - originCoords[0]) * Math.PI / 180;
        const dLon = (destCoords[1] - originCoords[1]) * Math.PI / 180;
        const a = 
          Math.sin(dLat/2) * Math.sin(dLat/2) +
          Math.cos(originCoords[0] * Math.PI / 180) * Math.cos(destCoords[0] * Math.PI / 180) * 
          Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;
        
        setRouteDistance(Math.round(distance));
      } else {
        setRoutePath([]);
        setRouteDistance(null);
      }
    };

    calculateRoute();
  }, [originCity, destinationCity, setRouteDistance]);

  useEffect(() => {
    const geocode = async () => {
      setIsGeocoding(true);
      const updated = await Promise.all(filteredVehicles.map(async (v) => {
        // If already has lat/lng from server, use it
        if (v.lat && v.lng && v.lat !== 0 && v.lng !== 0) return v;

        // Try local cache
        const cityKey = v.cityBase?.toUpperCase().trim() || "";
        if (CITY_COORDINATES[cityKey]) {
          const [lat, lng] = CITY_COORDINATES[cityKey];
          // Add a small random offset to prevent markers from being exactly on top of each other
          const offset = (Math.random() - 0.5) * 0.01;
          return { ...v, lat: lat + offset, lng: lng + offset };
        }

        // Fallback: Default to center of Brazil if no city info
        return { ...v, lat: -14.235, lng: -51.9253 };
      }));
      setGeocodedVehicles(updated);
      setIsGeocoding(false);
    };

    geocode();
  }, [filteredVehicles]);

  // City Simulation Effect
  useEffect(() => {
    if (selectedCity.length > 0) {
      setSimulationActive(true);
      const interval = setInterval(() => {
        setSimulatedPositions(prev => {
          const next: Record<string, [number, number]> = { ...prev };
          geocodedVehicles.forEach(v => {
            if (selectedCity.includes(v.cityBase)) {
              const current = prev[v.id] || [v.lat!, v.lng!];
              // Move slightly (approx 10-20 meters)
              const latOffset = (Math.random() - 0.5) * 0.0002;
              const lngOffset = (Math.random() - 0.5) * 0.0002;
              next[v.id] = [current[0] + latOffset, current[1] + lngOffset];
            }
          });
          return next;
        });
      }, 2000);
      return () => clearInterval(interval);
    } else {
      setSimulationActive(false);
      setSimulatedPositions({});
    }
  }, [selectedCity, geocodedVehicles]);

  useEffect(() => {
    setSelectedVehicleId(null);
  }, [selectedOperation, selectedCity]);

  const stats = useMemo(() => {
    const counts: Record<string, number> = {};
    geocodedVehicles.forEach(v => {
      counts[v.operation] = (counts[v.operation] || 0) + 1;
    });
    return {
      total: geocodedVehicles.length,
      byOperation: counts
    };
  }, [geocodedVehicles]);

  return (
    <div className="flex flex-col h-full bg-slate-50 relative">
      {/* Top Controls Overlay */}
      <div className="absolute top-4 left-4 z-[1001] flex flex-col gap-3 pointer-events-none">
        {/* Map Type Selector */}
        <div className="glass p-1.5 rounded-2xl shadow-xl border border-white/40 flex items-center gap-1 pointer-events-auto">
          <div className="px-3 py-1.5 flex items-center gap-2 border-r border-slate-100 mr-1">
            <Layers size={14} className="text-slate-400" />
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Mapa</span>
          </div>
          {(['light', 'dark', 'satellite'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setMapType(type)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all",
                mapType === type 
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-200" 
                  : "text-slate-500 hover:bg-white/50"
              )}
            >
              {type === 'light' ? 'Claro' : type === 'dark' ? 'Escuro' : 'Satélite'}
            </button>
          ))}
        </div>

        {/* Custom Zoom Controls */}
        <div className="flex flex-col gap-1 pointer-events-auto">
          <ZoomControl map={map} />
          <button 
            onClick={() => setShowVehicleList(!showVehicleList)}
            className={cn(
              "glass p-3 rounded-2xl shadow-xl border border-white/40 transition-all",
              showVehicleList ? "bg-blue-600 text-white border-blue-600" : "text-slate-600 hover:text-blue-600"
            )}
            title={showVehicleList ? "Ocultar Lista" : "Mostrar Lista"}
          >
            <Filter size={18} />
          </button>
        </div>
      </div>

      {/* Vehicle List Sidebar Overlay */}
      <AnimatePresence>
        {showVehicleList && (
          <motion.div
            initial={{ x: -320, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -320, opacity: 0 }}
            className="absolute top-4 bottom-24 left-4 w-80 z-[1002] glass rounded-3xl shadow-2xl border border-white/40 overflow-hidden flex flex-col pointer-events-auto"
          >
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white/50">
              <h3 className="font-black text-slate-900 text-sm uppercase tracking-widest">Veículos na Área</h3>
              <span className="px-2 py-0.5 bg-blue-600 text-white text-[10px] font-black rounded-full">{geocodedVehicles.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2 scrollbar-hide">
              {geocodedVehicles.map(v => (
                <div 
                  key={v.id}
                  onClick={() => {
                    setSelectedVehicleId(v.id);
                    setRecenterTrigger(prev => prev + 1);
                  }}
                  className={cn(
                    "p-3 rounded-2xl border transition-all cursor-pointer group",
                    selectedVehicleId === v.id 
                      ? "bg-blue-50 border-blue-200" 
                      : "bg-white/50 border-transparent hover:border-blue-200 hover:bg-white"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-2 h-2 rounded-full shrink-0",
                      v.overallStatus === 'ok' ? "bg-green-500" :
                      v.overallStatus === 'vencido' ? "bg-red-500" : "bg-amber-500"
                    )} />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center">
                        <p className="font-black text-slate-900 text-xs tracking-wide">{v.plate}</p>
                        <span className="text-[9px] font-bold text-slate-400 uppercase">{v.fleet}</span>
                      </div>
                      <p className="text-[10px] text-slate-500 truncate">{v.operation}</p>
                    </div>
                    <ChevronRight size={14} className="text-slate-300 group-hover:text-blue-500 transition-colors" />
                  </div>
                </div>
              ))}
              {geocodedVehicles.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 p-8 text-center">
                  <Truck size={32} className="mb-2 opacity-20" />
                  <p className="text-xs font-bold uppercase tracking-widest">Nenhum veículo encontrado</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Map Header/Stats - Floating Style at Bottom */}
      <div className="absolute bottom-8 left-4 right-4 flex items-center justify-between z-[1000] pointer-events-none">
        <div className="flex items-center gap-3 pointer-events-auto">
          <div className="glass px-4 py-2 rounded-2xl shadow-xl border border-white/40 flex items-center gap-3 overflow-x-auto max-w-[60vw] scrollbar-hide">
            <button 
              onClick={() => {
                setSelectedVehicleId(null);
                setRecenterTrigger(prev => prev + 1);
              }}
              className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-all shrink-0"
              title="Centralizar Mapa"
            >
              <Maximize size={16} />
            </button>
            <div className="h-4 w-px bg-slate-200 shrink-0" />
            <div className="flex items-center gap-2 px-2 py-1 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase tracking-widest shrink-0">
              <Truck size={12} />
              <span>{stats.total}</span>
            </div>
            <div className="h-4 w-px bg-slate-200 shrink-0" />
            {routePath.length === 2 && (
              <>
                <div className="flex items-center gap-1.5 px-2 py-1 bg-blue-50 text-blue-600 rounded-lg text-[10px] font-black uppercase tracking-widest shrink-0">
                  <MapPin size={12} />
                  <span>Rota Ativa</span>
                </div>
                <div className="h-4 w-px bg-slate-200 shrink-0" />
              </>
            )}
            <div className="flex items-center gap-4 shrink-0">
              {Object.entries(stats.byOperation).map(([op, count]) => (
                <div key={op} className="flex items-center gap-1.5 whitespace-nowrap">
                  <div 
                    className="w-2 h-2 rounded-full" 
                    style={{ backgroundColor: OPERATION_COLORS[op] || OPERATION_COLORS.default }} 
                  />
                  <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider">{op}: {count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        
        {isGeocoding && (
          <div className="glass px-4 py-2 rounded-2xl shadow-xl border border-white/40 flex items-center gap-2 text-blue-600 text-[10px] font-black uppercase tracking-widest animate-pulse pointer-events-auto">
            <Clock size={12} />
            <span>Sincronizando...</span>
          </div>
        )}

        {simulationActive && (
          <div className="glass px-4 py-2 rounded-2xl shadow-xl border border-green-200 flex items-center gap-2 text-green-600 text-[10px] font-black uppercase tracking-widest pointer-events-auto">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-ping"></div>
            <span>Simulação Ativa</span>
          </div>
        )}

        {routePath.length === 2 && (
          <div className="glass px-4 py-2 rounded-2xl shadow-xl border border-blue-200 flex flex-col items-center gap-0.5 text-blue-600 pointer-events-auto">
            <div className="flex items-center gap-2">
              <MapPin size={14} className="text-blue-500" />
              <span className="text-[10px] font-black uppercase tracking-widest">Rota Simulada</span>
            </div>
            <div className="text-lg font-black leading-none">
              {Math.round(L.latLng(routePath[0]).distanceTo(L.latLng(routePath[1])) / 1000)} KM
            </div>
            <span className="text-[8px] font-bold text-slate-400 uppercase">Distância em linha reta</span>
          </div>
        )}
      </div>

      {/* Map Container */}
      <div className="flex-1 relative z-0">
        <MapContainer 
          center={[-15.7801, -47.9292]} // Center of Brazil (Brasília)
          zoom={4} 
          style={{ height: "100%", width: "100%", background: mapType === 'dark' ? "#111827" : "#f8fafc" }}
          scrollWheelZoom={true}
          zoomControl={false}
        >
          <TileLayer
            attribution={mapType === 'satellite' 
              ? 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
              : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'}
            url={mapTiles[mapType]}
          />
          
          <MarkerClusterGroup
            chunkedLoading
            maxClusterRadius={50}
            iconCreateFunction={(cluster) => {
              const count = cluster.getChildCount();
              return L.divIcon({
                html: `<div class="flex items-center justify-center w-10 h-10 rounded-full ${mapType === 'dark' ? 'bg-blue-600/20 border-blue-500/50 text-blue-400' : 'bg-blue-500/10 border-blue-500/30 text-blue-600'} border backdrop-blur-sm font-black text-xs shadow-lg">${count}</div>`,
                className: "custom-cluster-icon",
                iconSize: [40, 40]
              });
            }}
          >
            {geocodedVehicles.map((vehicle) => {
              const pos = simulatedPositions[vehicle.id] || [vehicle.lat!, vehicle.lng!];
              if (!pos[0] || !pos[1]) return null;
              
              const color = OPERATION_COLORS[vehicle.operation] || OPERATION_COLORS.default;
              const icon = L.divIcon({
                html: `
                  <div class="relative group">
                    <div class="absolute -inset-2 rounded-full blur-md opacity-0 group-hover:opacity-100 transition-all duration-500" style="background-color: ${color}44;"></div>
                    <div style="background-color: ${color}; width: 16px; height: 16px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 4px 10px ${color}66; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);" class="${simulationActive ? 'animate-pulse scale-110' : 'group-hover:scale-125'}"></div>
                    ${simulationActive ? `<div class="absolute -inset-1.5 border-2 rounded-full animate-ping" style="border-color: ${color}33;"></div>` : ''}
                  </div>
                `,
                className: "custom-marker-icon",
                iconSize: [16, 16],
                iconAnchor: [8, 8]
              });

              return (
                <Marker 
                  key={vehicle.id} 
                  position={pos as [number, number]}
                  icon={icon}
                >
                  <Popup className="custom-popup">
                    <div className="p-2 min-w-[220px]">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: color }}></div>
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Status Atual</span>
                        </div>
                        <div className={cn(
                          "px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider shadow-sm",
                          vehicle.overallStatus === 'ok' ? "bg-green-500 text-white" :
                          vehicle.overallStatus === 'vencido' ? "bg-red-500 text-white" :
                          "bg-amber-500 text-white"
                        )}>
                          {vehicle.overallStatus}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4 mb-4 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-slate-400 shadow-sm border border-slate-100">
                          <Truck className="w-7 h-7" />
                        </div>
                        <div>
                          <h3 className="font-black text-slate-900 text-base leading-tight">Frota {vehicle.fleet}</h3>
                          <p className="text-xs text-blue-600 font-black tracking-widest uppercase">{vehicle.plate}</p>
                        </div>
                      </div>

                      <div className="space-y-3 px-1">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 text-slate-500 font-bold">
                            <Info size={14} />
                            <span>Operação</span>
                          </div>
                          <span className="text-slate-900 font-black uppercase text-[10px]">{vehicle.operation}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 text-slate-500 font-bold">
                            <MapPin size={14} />
                            <span>Base</span>
                          </div>
                          <span className="text-slate-900 font-black uppercase text-[10px]">{vehicle.cityBase || "N/A"}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 text-slate-500 font-bold">
                            <Truck size={14} />
                            <span>Motorista</span>
                          </div>
                          <span className="text-slate-900 font-black uppercase text-[10px] truncate max-w-[100px]">{vehicle.driver || "N/A"}</span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-center gap-2">
                        <Clock size={12} className="text-slate-300" />
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                          Sincronizado: {new Date(vehicle.lastUpdate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MarkerClusterGroup>

          {routePath.length === 2 && (
            <>
              <Polyline 
                positions={routePath} 
                color="#3b82f6" 
                weight={4} 
                dashArray="10, 10" 
                opacity={0.6}
              />
              <Marker position={routePath[0]} icon={L.divIcon({
                html: `<div style="background-color: #22c55e; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 8px rgba(0,0,0,0.3);"></div>`,
                className: "route-marker",
                iconSize: [16, 16],
                iconAnchor: [8, 8]
              })}>
                <Popup>Origem: {originCity}</Popup>
              </Marker>
              <Marker position={routePath[1]} icon={L.divIcon({
                html: `<div style="background-color: #ef4444; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 8px rgba(0,0,0,0.3);"></div>`,
                className: "route-marker",
                iconSize: [16, 16],
                iconAnchor: [8, 8]
              })}>
                <Popup>Destino: {destinationCity}</Popup>
              </Marker>
            </>
          )}
          
          <MapController 
            vehicles={geocodedVehicles} 
            routePath={routePath} 
            selectedCity={selectedCity} 
            recenterTrigger={recenterTrigger} 
            selectedVehicleId={selectedVehicleId}
            simulatedPositions={simulatedPositions}
            onMapReady={setMap}
          />
        </MapContainer>
      </div>
    </div>
  );
}

// Helper component to handle map view changes
function MapController({ 
  vehicles, 
  routePath, 
  selectedCity, 
  recenterTrigger, 
  selectedVehicleId,
  simulatedPositions,
  onMapReady
}: { 
  vehicles: Vehicle[], 
  routePath: [number, number][], 
  selectedCity: string[], 
  recenterTrigger: number,
  selectedVehicleId: string | null,
  simulatedPositions: Record<string, [number, number]>,
  onMapReady?: (map: L.Map) => void
}) {
  const map = useMap();

  useEffect(() => {
    if (onMapReady) {
      onMapReady(map);
    }
  }, [map, onMapReady]);

  useEffect(() => {
    if (selectedVehicleId) {
      const vehicle = vehicles.find(v => v.id === selectedVehicleId);
      if (vehicle) {
        const pos = simulatedPositions[selectedVehicleId] || [vehicle.lat!, vehicle.lng!];
        if (pos[0] && pos[1]) {
          map.setView(pos as [number, number], 16, { animate: true, duration: 1 });
          return;
        }
      }
    }

    if (selectedCity.length === 1) {
      // Find city coordinates for the single selected city
      const city = selectedCity[0];
      const cityCoords = CITY_COORDINATES[city.toUpperCase().trim()];
      if (cityCoords) {
        map.setView(cityCoords, 14, { animate: true, duration: 1.5 });
      }
    } else if (selectedCity.length > 1) {
      // Fit bounds to show all selected cities if possible
      const citiesWithCoords = selectedCity
        .map(c => CITY_COORDINATES[c.toUpperCase().trim()])
        .filter(coords => !!coords);
      
      if (citiesWithCoords.length > 0) {
        const bounds = L.latLngBounds(citiesWithCoords as [number, number][]);
        map.fitBounds(bounds, { padding: [50, 50], animate: true });
      }
    } else if (routePath.length === 2) {
      const bounds = L.latLngBounds(routePath);
      map.fitBounds(bounds, { padding: [100, 100], maxZoom: 10 });
    } else if (vehicles.length > 0) {
      const bounds = L.latLngBounds(vehicles.map(v => [v.lat!, v.lng!]));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 });
    }
  }, [vehicles, routePath, map, selectedCity, recenterTrigger]);

  return null;
}

function ZoomControl({ map }: { map: L.Map | null }) {
  return (
    <div className="flex flex-col gap-2">
      <button 
        onClick={() => map?.zoomIn()}
        className="glass p-3 rounded-2xl shadow-xl border border-white/40 text-slate-600 hover:text-blue-600 transition-all"
        title="Aumentar Zoom"
      >
        <Plus size={18} />
      </button>
      <button 
        onClick={() => map?.zoomOut()}
        className="glass p-3 rounded-2xl shadow-xl border border-white/40 text-slate-600 hover:text-blue-600 transition-all"
        title="Diminuir Zoom"
      >
        <Minus size={18} />
      </button>
    </div>
  );
}
