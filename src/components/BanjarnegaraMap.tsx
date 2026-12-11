import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  MapPin,
  Layers,
  CheckCircle2,
  Clock,
  AlertCircle,
  Truck,
  Warehouse,
  Plus,
} from 'lucide-react';
import { DesaItem } from '../types/simad';
import { PortalShipmentStage } from '../types/portalOrder';
import {
  BANJARNEGARA_GEO_BBOX,
  GeoBanjarnegaraCollection,
  GeoBBox,
  GeoDesaFeature,
  loadBanjarnegaraGeoJson,
  normalizeDesaKey,
  normalizeKecamatanKey,
} from '../utils/geojsonBanjarnegara';

export type MapStyleId = 'streets-v12' | 'satellite-streets-v12' | 'outdoors-v12' | 'light-v11' | 'dark-v11';

export interface MapShipmentRoute {
  orderId: number;
  orderCode: string;
  shipmentResi?: string;
  namaDesa: string;
  desaId: number;
  kecamatan: string;
  stage: PortalShipmentStage;
  progressPct: number;
  kurir?: string;
  currentLocation?: string;
  estimasiTiba?: string;
}

export const HUB_GUDANG_BANJARNEGARA = {
  lat: -7.397,
  lng: 109.696,
  label: 'Gudang SIMAD Banjarnegara',
};

const STAGE_LABEL_SHORT: Record<PortalShipmentStage, string> = {
  menunggu_konfirmasi: 'Menunggu Konfirmasi',
  dikemas: 'Sedang Dikemas',
  siap_kirim: 'Siap Kirim',
  dalam_perjalanan: 'Dalam Perjalanan',
  tiba_di_desa: 'Tiba di Desa',
  selesai_diterima: 'Selesai Diterima',
};

interface BanjarnegaraMapProps {
  desaList: DesaItem[];
  focusedKecamatan: string | null;
  selectedDesaId: number | null;
  onSelectDesa: (desa: DesaItem | null) => void;
  heightClass?: string;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (lat: number, lng: number) => void;
  shipments?: MapShipmentRoute[];
  selectedShipmentId?: number | null;
  onSelectShipment?: (shipment: MapShipmentRoute | null) => void;
  showActivationPins?: boolean;
  showShipmentRoutes?: boolean;
  focusedGeoDesaObjectId?: number | null;
  onGeoDataLoaded?: (collection: GeoBanjarnegaraCollection) => void;
  onAddDesaFromGeo?: (geo: GeoDesaFeature) => void;
}

const STYLE_OPTIONS: { id: MapStyleId; label: string }[] = [
  { id: 'streets-v12', label: 'Streets' },
  { id: 'satellite-streets-v12', label: 'Satellite' },
  { id: 'outdoors-v12', label: 'Outdoors' },
  { id: 'light-v11', label: 'Light' },
  { id: 'dark-v11', label: 'Dark' },
];

const STYLE_THEMES: Record<
  MapStyleId,
  {
    bg: string;
    grid: string;
    land: string;
    landHover: string;
    landStroke: string;
    focusFill: string;
    focusStroke: string;
    selectedFill: string;
    selectedStroke: string;
    syncFill: string;
    pendingFill: string;
    belumFill: string;
    text: string;
    geoLabel: string;
  }
> = {
  'streets-v12': {
    bg: '#eef2f6',
    grid: '#dde4ed',
    land: '#f8fafc',
    landHover: '#e0f2fe',
    landStroke: '#94a3b8',
    focusFill: '#eff6ff',
    focusStroke: '#3b82f6',
    selectedFill: '#bfdbfe',
    selectedStroke: '#1d4ed8',
    syncFill: '#dbeafe',
    pendingFill: '#fef3c7',
    belumFill: '#e2e8f0',
    text: '#475569',
    geoLabel: '#334155',
  },
  'satellite-streets-v12': {
    bg: '#0f172a',
    grid: '#1e293b',
    land: '#243b2c',
    landHover: '#2f523a',
    landStroke: '#4b6b56',
    focusFill: '#2b4c39',
    focusStroke: '#6ee7b7',
    selectedFill: '#1e40af',
    selectedStroke: '#93c5fd',
    syncFill: '#1e3a5f',
    pendingFill: '#4d3a16',
    belumFill: '#334155',
    text: '#e2e8f0',
    geoLabel: '#cbd5e1',
  },
  'outdoors-v12': {
    bg: '#ecfdf5',
    grid: '#d1fae5',
    land: '#f7fee7',
    landHover: '#d9f99d',
    landStroke: '#84cc16',
    focusFill: '#dcfce7',
    focusStroke: '#16a34a',
    selectedFill: '#bbf7d0',
    selectedStroke: '#15803d',
    syncFill: '#dbeafe',
    pendingFill: '#fef3c7',
    belumFill: '#e2e8f0',
    text: '#1e293b',
    geoLabel: '#365314',
  },
  'light-v11': {
    bg: '#f8fafc',
    grid: '#e2e8f0',
    land: '#ffffff',
    landHover: '#f1f5f9',
    landStroke: '#cbd5e1',
    focusFill: '#f1f5f9',
    focusStroke: '#64748b',
    selectedFill: '#dbeafe',
    selectedStroke: '#2563eb',
    syncFill: '#eff6ff',
    pendingFill: '#fffbeb',
    belumFill: '#f1f5f9',
    text: '#64748b',
    geoLabel: '#475569',
  },
  'dark-v11': {
    bg: '#0b1120',
    grid: '#1e293b',
    land: '#1e293b',
    landHover: '#334155',
    landStroke: '#475569',
    focusFill: '#273549',
    focusStroke: '#60a5fa',
    selectedFill: '#1d4ed8',
    selectedStroke: '#93c5fd',
    syncFill: '#172554',
    pendingFill: '#451a03',
    belumFill: '#334155',
    text: '#94a3b8',
    geoLabel: '#cbd5e1',
  },
};

interface ProjectionParams {
  bbox: GeoBBox;
  cosLat: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

function createProjection(bbox: GeoBBox): ProjectionParams {
  const midLat = (bbox.minLat + bbox.maxLat) / 2;
  const cosLat = Math.cos((midLat * Math.PI) / 180);
  const spanX = Math.max(0.001, (bbox.maxLng - bbox.minLng) * cosLat);
  const spanY = Math.max(0.001, bbox.maxLat - bbox.minLat);
  const padX = 48;
  const padY = 34;
  const availW = 1000 - padX * 2;
  const availH = 540 - padY * 2;
  const scale = Math.min(availW / spanX, availH / spanY);
  const drawW = spanX * scale;
  const drawH = spanY * scale;
  const offsetX = (1000 - drawW) / 2;
  const offsetY = (540 - drawH) / 2;
  return { bbox, cosLat, scale, offsetX, offsetY };
}

function projectCoord(lat: number, lng: number, p: ProjectionParams) {
  const x = p.offsetX + (lng - p.bbox.minLng) * p.cosLat * p.scale;
  const y = p.offsetY + (p.bbox.maxLat - lat) * p.scale;
  return { x, y };
}

function unprojectCoord(x: number, y: number, p: ProjectionParams) {
  const lng = p.bbox.minLng + (x - p.offsetX) / (p.cosLat * p.scale);
  const lat = p.bbox.maxLat - (y - p.offsetY) / p.scale;
  return { lat, lng };
}

export const BanjarnegaraMap: React.FC<BanjarnegaraMapProps> = ({
  desaList,
  focusedKecamatan,
  selectedDesaId,
  onSelectDesa,
  heightClass = 'h-[460px]',
  pickerMode = false,
  pickedCoords = null,
  onPickCoords,
  shipments = [],
  selectedShipmentId = null,
  onSelectShipment,
  showActivationPins = true,
  showShipmentRoutes,
  focusedGeoDesaObjectId = null,
  onGeoDataLoaded,
  onAddDesaFromGeo,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [mapStyle, setMapStyle] = useState<MapStyleId>('streets-v12');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const [geoCollection, setGeoCollection] = useState<GeoBanjarnegaraCollection | null>(null);
  const [geoLoading, setGeoLoading] = useState<boolean>(true);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [hoveredGeo, setHoveredGeo] = useState<GeoDesaFeature | null>(null);
  const [selectedGeoFeature, setSelectedGeoFeature] = useState<GeoDesaFeature | null>(null);

  const routesEnabled = showShipmentRoutes ?? shipments.length > 0;
  const onGeoLoadedRef = useRef(onGeoDataLoaded);
  onGeoLoadedRef.current = onGeoDataLoaded;

  useEffect(() => {
    let active = true;
    setGeoLoading(true);
    loadBanjarnegaraGeoJson()
      .then((collection) => {
        if (!active) return;
        setGeoCollection(collection);
        setGeoError(null);
        setGeoLoading(false);
        onGeoLoadedRef.current?.(collection);
      })
      .catch((err) => {
        if (!active) return;
        setGeoError(err instanceof Error ? err.message : 'Gagal memuat peta GeoJSON');
        setGeoLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const proj = useMemo(
    () => createProjection(geoCollection?.bbox ?? BANJARNEGARA_GEO_BBOX),
    [geoCollection]
  );

  // Build quick lookup from normalized village/kecamatan key to registered DesaItem
  const desaByCompositeKey = useMemo(() => {
    const composite = new Map<string, DesaItem>();
    const byNameOnly = new Map<string, DesaItem>();
    desaList.forEach((d) => {
      const dk = normalizeDesaKey(d.nama_desa);
      const kk = normalizeKecamatanKey(d.kecamatan);
      composite.set(`${dk}|${kk}`, d);
      if (!byNameOnly.has(dk)) {
        byNameOnly.set(dk, d);
      }
    });
    return { composite, byNameOnly };
  }, [desaList]);

  const findMatchedDesa = useCallback(
    (feat: GeoDesaFeature): DesaItem | null => {
      return (
        desaByCompositeKey.composite.get(`${feat.normDesa}|${feat.normKec}`) ??
        desaByCompositeKey.byNameOnly.get(feat.normDesa) ??
        null
      );
    },
    [desaByCompositeKey]
  );

  const renderedGeoPolygons = useMemo(() => {
    if (!geoCollection) return [];
    return geoCollection.features.map((feat) => {
      const pathParts: string[] = [];
      for (const ring of feat.rings) {
        if (ring.length === 0) continue;
        const cmd: string[] = [];
        for (let i = 0; i < ring.length; i++) {
          const [lng, lat] = ring[i];
          const pt = projectCoord(lat, lng, proj);
          cmd.push(`${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
        }
        cmd.push('Z');
        pathParts.push(cmd.join(''));
      }
      const centroidPt = projectCoord(feat.centroid.lat, feat.centroid.lng, proj);
      return {
        feature: feat,
        pathD: pathParts.join(' '),
        cx: centroidPt.x,
        cy: centroidPt.y,
      };
    });
  }, [geoCollection, proj]);

  // Clear selected unregistered geo feature if an external DesaItem gets selected
  useEffect(() => {
    if (selectedDesaId != null) {
      setSelectedGeoFeature(null);
    }
  }, [selectedDesaId]);

  const prevFocusedGeoRef = useRef<number | null>(focusedGeoDesaObjectId);
  const prevFocusedKecRef = useRef<string | null>(focusedKecamatan);

  // Focus on specific GeoJSON village by objectId if requested from sidebar
  useEffect(() => {
    const prev = prevFocusedGeoRef.current;
    prevFocusedGeoRef.current = focusedGeoDesaObjectId;

    if (focusedGeoDesaObjectId == null) {
      if (prev != null && !focusedKecamatan) {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setSelectedGeoFeature(null);
      }
      return;
    }
    if (!geoCollection) return;
    const feat = geoCollection.features.find((f) => f.objectId === focusedGeoDesaObjectId);
    if (!feat) return;
    setSelectedGeoFeature(feat);
    const minPt = projectCoord(feat.bbox.maxLat, feat.bbox.minLng, proj);
    const maxPt = projectCoord(feat.bbox.minLat, feat.bbox.maxLng, proj);
    const boxW = Math.max(12, maxPt.x - minPt.x);
    const boxH = Math.max(12, maxPt.y - minPt.y);
    const targetZoom = Math.min(5.5, Math.max(2.2, Math.min(620 / boxW, 340 / boxH)));
    const centerX = (minPt.x + maxPt.x) / 2;
    const centerY = (minPt.y + maxPt.y) / 2;
    setZoom(Number(targetZoom.toFixed(2)));
    setPan({
      x: (500 - centerX) * targetZoom,
      y: (270 - centerY) * targetZoom,
    });
  }, [focusedGeoDesaObjectId, focusedKecamatan, geoCollection, proj]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      // Triggers responsive SVG viewport adaptation on container resize
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Mouse wheel zoom centered on stage
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setZoom((prev) => {
        const next = Math.max(0.85, Math.min(6, Number((prev + delta).toFixed(2))));
        if (next === prev) return prev;
        const ratio = next / prev;
        setPan((p) => ({ x: p.x * ratio, y: p.y * ratio }));
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Focus on Kecamatan using actual GeoJSON boundaries if available
  useEffect(() => {
    const prev = prevFocusedKecRef.current;
    prevFocusedKecRef.current = focusedKecamatan;

    if (!focusedKecamatan) {
      if (prev != null && focusedGeoDesaObjectId == null) {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
      return;
    }
    const normFocus = normalizeKecamatanKey(focusedKecamatan);
    const geoMatches = geoCollection
      ? geoCollection.features.filter((f) => f.normKec === normFocus)
      : [];

    if (geoMatches.length > 0) {
      let minLng = Infinity;
      let maxLng = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      for (const f of geoMatches) {
        if (f.bbox.minLng < minLng) minLng = f.bbox.minLng;
        if (f.bbox.maxLng > maxLng) maxLng = f.bbox.maxLng;
        if (f.bbox.minLat < minLat) minLat = f.bbox.minLat;
        if (f.bbox.maxLat > maxLat) maxLat = f.bbox.maxLat;
      }
      const minPt = projectCoord(maxLat, minLng, proj);
      const maxPt = projectCoord(minLat, maxLng, proj);
      const boxW = Math.max(20, maxPt.x - minPt.x);
      const boxH = Math.max(20, maxPt.y - minPt.y);
      const targetZoom = Math.min(4.2, Math.max(1.6, Math.min(720 / boxW, 390 / boxH)));
      const centerX = (minPt.x + maxPt.x) / 2;
      const centerY = (minPt.y + maxPt.y) / 2;
      setZoom(Number(targetZoom.toFixed(2)));
      setPan({
        x: (500 - centerX) * targetZoom,
        y: (270 - centerY) * targetZoom,
      });
      return;
    }

    const matching = desaList.filter(
      (d) => normalizeKecamatanKey(d.kecamatan) === normFocus
    );
    if (matching.length === 0) return;
    const avgLat = matching.reduce((s, d) => s + d.latitude, 0) / matching.length;
    const avgLng = matching.reduce((s, d) => s + d.longitude, 0) / matching.length;
    const pt = projectCoord(avgLat, avgLng, proj);
    const targetZoom = 1.9;
    setZoom(targetZoom);
    setPan({
      x: (500 - pt.x) * targetZoom * 0.7,
      y: (270 - pt.y) * targetZoom * 0.7,
    });
  }, [focusedKecamatan, desaList, geoCollection, proj]);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSelectedGeoFeature(null);
    onSelectDesa(null);
    onSelectShipment?.(null);
  };

  const selectedDesa = useMemo(
    () => desaList.find((d) => d.id === selectedDesaId) ?? null,
    [desaList, selectedDesaId]
  );

  const selectedShipment = useMemo(
    () => shipments.find((s) => s.orderId === selectedShipmentId) ?? null,
    [shipments, selectedShipmentId]
  );

  const hubPt = useMemo(
    () => projectCoord(HUB_GUDANG_BANJARNEGARA.lat, HUB_GUDANG_BANJARNEGARA.lng, proj),
    [proj]
  );

  const resolvedRoutes = useMemo(() => {
    if (!routesEnabled) return [];
    return shipments
      .map((s) => {
        const dest = desaList.find((d) => d.id === s.desaId);
        if (!dest) return null;
        const destPt = projectCoord(dest.latitude, dest.longitude, proj);
        const t = Math.max(0, Math.min(1, s.progressPct / 100));
        const curX = hubPt.x + (destPt.x - hubPt.x) * t;
        const curY = hubPt.y + (destPt.y - hubPt.y) * t;
        const isDone = s.stage === 'selesai_diterima' || s.stage === 'tiba_di_desa';
        const isMoving = s.stage === 'dalam_perjalanan' || s.stage === 'siap_kirim';
        return {
          shipment: s,
          dest,
          destPt,
          curX,
          curY,
          isDone,
          isMoving,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, [routesEnabled, shipments, desaList, hubPt, proj]);

  const theme = STYLE_THEMES[mapStyle];
  const focusedKecNorm = focusedKecamatan ? normalizeKecamatanKey(focusedKecamatan) : null;

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-marker="true"]')) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !dragStart.current) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setPan({ x: dragStart.current.panX + dx, y: dragStart.current.panY + dy });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pickerMode && dragStart.current) {
      const moved = Math.hypot(e.clientX - dragStart.current.x, e.clientY - dragStart.current.y);
      if (moved < 5 && onPickCoords && stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        // Map client pointer accurately to 1000x540 viewBox with preserveAspectRatio="xMidYMid meet"
        const viewAspect = 1000 / 540;
        const boxAspect = rect.width / rect.height;
        let renderW = rect.width;
        let renderH = rect.height;
        let offsetX = 0;
        let offsetY = 0;
        if (boxAspect > viewAspect) {
          renderW = rect.height * viewAspect;
          offsetX = (rect.width - renderW) / 2;
        } else {
          renderH = rect.width / viewAspect;
          offsetY = (rect.height - renderH) / 2;
        }
        const relX = ((e.clientX - rect.left - offsetX) / renderW) * 1000;
        const relY = ((e.clientY - rect.top - offsetY) / renderH) * 540;
        const svgX = (relX - 500 - pan.x) / zoom + 500;
        const svgY = (relY - 270 - pan.y) / zoom + 270;
        const { lat, lng } = unprojectCoord(svgX, svgY, proj);
        onPickCoords(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
      }
    }
    setDragging(false);
    dragStart.current = null;
  };

  const handleGeoClick = (feat: GeoDesaFeature) => {
    if (pickerMode) return;
    const matched = findMatchedDesa(feat);
    if (matched) {
      setSelectedGeoFeature(null);
      onSelectDesa(matched);
      if (routesEnabled && onSelectShipment) {
        const matchShip = shipments.find((s) => s.desaId === matched.id);
        if (matchShip) onSelectShipment(matchShip);
      }
    } else {
      onSelectDesa(null);
      onSelectShipment?.(null);
      setSelectedGeoFeature(feat);
    }
  };

  const labelTextColor =
    mapStyle === 'dark-v11' || mapStyle === 'satellite-streets-v12' ? '#f8fafc' : '#0f172a';

  const hoveredMatchedDesa = hoveredGeo ? findMatchedDesa(hoveredGeo) : null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center gap-1.5 px-3 py-2.5 bg-slate-50 border-b border-slate-200">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1 whitespace-nowrap">
          <Layers className="w-3.5 h-3.5 text-slate-500" />
          Jenis Peta:
        </span>
        {STYLE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setMapStyle(opt.id)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mapStyle === opt.id
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-blue-50 hover:text-blue-700'
            }`}
          >
            {opt.label}
          </button>
        ))}
        <span className="ml-auto text-[11px] font-medium text-slate-500 whitespace-nowrap">
          {geoLoading
            ? 'Memuat batas desa GeoJSON...'
            : geoError
              ? 'Peta Skematik (Fallback)'
              : routesEnabled
                ? `GeoJSON ${geoCollection?.features.length ?? 0} Desa & Rute Pengiriman`
                : `GeoJSON Kab. Banjarnegara (${geoCollection?.features.length ?? 0} Desa/Kelurahan)`}
        </span>
      </div>

      {/* FR-05: Isolated relative container with explicit height and z-index: 1 */}
      <div
        ref={stageRef}
        id="map"
        className={`relative w-full ${heightClass} z-[1] isolate overflow-hidden select-none`}
        style={{ backgroundColor: theme.bg }}
      >
        <svg
          viewBox="0 0 1000 540"
          preserveAspectRatio="xMidYMid meet"
          className={`w-full h-full block ${pickerMode ? 'cursor-crosshair' : dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            setDragging(false);
            dragStart.current = null;
            setHoveredGeo(null);
          }}
        >
          <g transform={`translate(${500 + pan.x}, ${270 + pan.y}) scale(${zoom}) translate(-500, -270)`}>
            {[100, 200, 300, 400, 500, 600, 700, 800, 900].map((gx) => (
              <line key={`gx-${gx}`} x1={gx} y1={0} x2={gx} y2={540} stroke={theme.grid} strokeWidth={1 / Math.sqrt(zoom)} />
            ))}
            {[80, 160, 240, 320, 400, 480].map((gy) => (
              <line key={`gy-${gy}`} x1={0} y1={gy} x2={1000} y2={gy} stroke={theme.grid} strokeWidth={1 / Math.sqrt(zoom)} />
            ))}

            {/* Layer Poligon Batas Desa dari peta_desa.geojson */}
            {renderedGeoPolygons.length > 0 ? (
              <g>
                {renderedGeoPolygons.map(({ feature, pathD }) => {
                  const matchedDesa = findMatchedDesa(feature);
                  const isHovered = hoveredGeo?.objectId === feature.objectId;
                  const isSelectedPolygon =
                    (matchedDesa && selectedDesa?.id === matchedDesa.id) ||
                    selectedGeoFeature?.objectId === feature.objectId;
                  const isFocusedKec = focusedKecNorm !== null && feature.normKec === focusedKecNorm;
                  const isDimmed = focusedKecNorm !== null && !isFocusedKec;

                  let fill = theme.land;
                  if (matchedDesa && showActivationPins) {
                    fill =
                      matchedDesa.opendata_sync === 'sinkron'
                        ? theme.syncFill
                        : matchedDesa.opendata_sync === 'pending'
                          ? theme.pendingFill
                          : theme.belumFill;
                  } else if (isFocusedKec) {
                    fill = theme.focusFill;
                  }

                  if (isHovered && !isSelectedPolygon) {
                    fill = theme.landHover;
                  }
                  if (isSelectedPolygon) {
                    fill = theme.selectedFill;
                  }

                  const stroke = isSelectedPolygon
                    ? theme.selectedStroke
                    : isFocusedKec
                      ? theme.focusStroke
                      : theme.landStroke;

                  const strokeW =
                    (isSelectedPolygon ? 1.8 : isFocusedKec ? 1.0 : isHovered ? 1.2 : 0.55) /
                    Math.sqrt(zoom);

                  return (
                    <path
                      key={`geo-${feature.objectId}`}
                      d={pathD}
                      fill={fill}
                      fillRule="evenodd"
                      fillOpacity={isDimmed ? 0.35 : 0.94}
                      stroke={stroke}
                      strokeWidth={strokeW}
                      strokeLinejoin="round"
                      className={pickerMode ? 'cursor-crosshair' : 'cursor-pointer transition-opacity'}
                      onMouseEnter={() => setHoveredGeo(feature)}
                      onMouseLeave={() => {
                        setHoveredGeo((curr) => (curr?.objectId === feature.objectId ? null : curr));
                      }}
                      onClick={(ev) => {
                        if (pickerMode) return;
                        ev.stopPropagation();
                        handleGeoClick(feature);
                      }}
                    />
                  );
                })}

                {/* Label nama desa GeoJSON saat zoom diperbesar atau sedang dipilih */}
                {zoom >= 2.25 &&
                  renderedGeoPolygons.map(({ feature, cx, cy }) => {
                    if (focusedKecNorm && feature.normKec !== focusedKecNorm) return null;
                    return (
                      <text
                        key={`glabel-${feature.objectId}`}
                        x={cx}
                        y={cy}
                        textAnchor="middle"
                        fill={theme.geoLabel}
                        fontSize={8.5 / Math.sqrt(zoom)}
                        fontWeight="500"
                        opacity={0.85}
                        className="pointer-events-none"
                      >
                        {feature.namaWilayah.replace(/^(Desa|Kel\.?)\s*/i, '')}
                      </text>
                    );
                  })}
              </g>
            ) : (
              /* Fallback skematik saat GeoJSON masih dimuat atau gagal diakses */
              <path
                d="M 85 390 L 120 315 L 190 250 L 265 180 L 385 110 L 530 92 L 690 78 L 835 112 L 905 180 L 895 275 L 820 355 L 705 405 L 555 435 L 405 445 L 245 435 L 125 425 Z"
                fill={theme.land}
                stroke={theme.landStroke}
                strokeWidth={2}
              />
            )}

            {/* Layer Jalur Pengiriman Pesanan */}
            {routesEnabled &&
              resolvedRoutes.map(({ shipment, destPt, curX, curY, isDone }) => {
                const isSelectedRoute = selectedShipmentId === shipment.orderId;
                const activeStroke = isDone ? '#10b981' : '#2563eb';
                const remainingStroke = isSelectedRoute ? '#f59e0b' : '#94a3b8';
                return (
                  <g key={`route-${shipment.orderId}`} className="pointer-events-auto">
                    <line
                      x1={curX}
                      y1={curY}
                      x2={destPt.x}
                      y2={destPt.y}
                      stroke={remainingStroke}
                      strokeWidth={(isSelectedRoute ? 3.5 : 2) / Math.sqrt(zoom)}
                      strokeDasharray={`${6 / Math.sqrt(zoom)} ${4 / Math.sqrt(zoom)}`}
                      opacity={isSelectedRoute || !selectedShipmentId ? 0.9 : 0.35}
                    />
                    <line
                      x1={hubPt.x}
                      y1={hubPt.y}
                      x2={curX}
                      y2={curY}
                      stroke={activeStroke}
                      strokeWidth={(isSelectedRoute ? 4.2 : 2.6) / Math.sqrt(zoom)}
                      strokeLinecap="round"
                      opacity={isSelectedRoute || !selectedShipmentId ? 0.95 : 0.4}
                    />
                  </g>
                );
              })}

            {/* Pin Status Keaktifan Desa Terdaftar */}
            {showActivationPins &&
              desaList.map((desa) => {
                const { x, y } = projectCoord(desa.latitude, desa.longitude, proj);
                const isSelected = selectedDesa?.id === desa.id;
                const isRouteTarget = resolvedRoutes.some((r) => r.dest.id === desa.id);
                const isKecMatch =
                  focusedKecNorm !== null &&
                  normalizeKecamatanKey(desa.kecamatan) === focusedKecNorm;
                const fill =
                  desa.opendata_sync === 'sinkron'
                    ? '#2563eb'
                    : desa.opendata_sync === 'pending'
                      ? '#d97706'
                      : '#64748b';

                return (
                  <g
                    key={desa.id}
                    data-marker="true"
                    transform={`translate(${x}, ${y})`}
                    className="cursor-pointer"
                    onClick={(ev) => {
                      if (pickerMode) return;
                      ev.stopPropagation();
                      setSelectedGeoFeature(null);
                      onSelectDesa(desa);
                      if (routesEnabled && onSelectShipment) {
                        const matchShip = shipments.find((s) => s.desaId === desa.id);
                        if (matchShip) onSelectShipment(matchShip);
                      }
                    }}
                  >
                    {(isSelected || isKecMatch || isRouteTarget) && (
                      <circle r={13 / Math.sqrt(zoom)} fill={fill} opacity={0.25} />
                    )}
                    <circle
                      r={(isSelected ? 7.5 : 5.5) / Math.sqrt(zoom)}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth={1.8 / Math.sqrt(zoom)}
                    />
                    {(isSelected || isRouteTarget || isKecMatch || zoom >= 1.35) && (
                      <text
                        y={-10 / Math.sqrt(zoom)}
                        textAnchor="middle"
                        fill={labelTextColor}
                        fontSize={10 / Math.sqrt(zoom)}
                        fontWeight="700"
                      >
                        {desa.nama_desa.replace(/^(Desa|Kel\.?)\s*/i, '')}
                      </text>
                    )}
                  </g>
                );
              })}

            {/* Marker Gudang Hub SIMAD & Penanda Posisi Kurir Pengiriman */}
            {routesEnabled && (
              <g data-marker="true" transform={`translate(${hubPt.x}, ${hubPt.y})`}>
                <circle r={14 / Math.sqrt(zoom)} fill="#4f46e5" opacity={0.2} />
                <rect
                  x={-7 / Math.sqrt(zoom)}
                  y={-7 / Math.sqrt(zoom)}
                  width={14 / Math.sqrt(zoom)}
                  height={14 / Math.sqrt(zoom)}
                  rx={3.5 / Math.sqrt(zoom)}
                  fill="#4338ca"
                  stroke="#ffffff"
                  strokeWidth={1.8 / Math.sqrt(zoom)}
                />
                <text
                  y={17 / Math.sqrt(zoom)}
                  textAnchor="middle"
                  fill={labelTextColor}
                  fontSize={9.5 / Math.sqrt(zoom)}
                  fontWeight="700"
                >
                  Gudang Pusat
                </text>
              </g>
            )}

            {routesEnabled &&
              resolvedRoutes.map(({ shipment, curX, curY, isDone, isMoving }) => {
                const isSelectedRoute = selectedShipmentId === shipment.orderId;
                const badgeFill = isDone ? '#059669' : isMoving ? '#2563eb' : '#d97706';
                return (
                  <g
                    key={`courier-${shipment.orderId}`}
                    data-marker="true"
                    transform={`translate(${curX}, ${curY})`}
                    className="cursor-pointer"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onSelectShipment?.(shipment);
                    }}
                  >
                    {(isSelectedRoute || isMoving) && (
                      <circle
                        r={(isSelectedRoute ? 16 : 12) / Math.sqrt(zoom)}
                        fill={badgeFill}
                        opacity={0.24}
                      />
                    )}
                    <circle
                      r={(isSelectedRoute ? 8.5 : 6.5) / Math.sqrt(zoom)}
                      fill={badgeFill}
                      stroke="#ffffff"
                      strokeWidth={2 / Math.sqrt(zoom)}
                    />
                    <circle
                      r={(isSelectedRoute ? 2.8 : 2.2) / Math.sqrt(zoom)}
                      fill="#ffffff"
                    />
                    {(isSelectedRoute || zoom >= 1.25) && (
                      <text
                        y={-12 / Math.sqrt(zoom)}
                        textAnchor="middle"
                        fill={labelTextColor}
                        fontSize={10 / Math.sqrt(zoom)}
                        fontWeight="700"
                      >
                        {shipment.shipmentResi || shipment.orderCode} ({shipment.progressPct}%)
                      </text>
                    )}
                  </g>
                );
              })}

            {pickerMode && pickedCoords && (
              <g
                transform={`translate(${projectCoord(pickedCoords.lat, pickedCoords.lng, proj).x}, ${
                  projectCoord(pickedCoords.lat, pickedCoords.lng, proj).y
                })`}
                className="pointer-events-none"
              >
                <circle r={13 / Math.sqrt(zoom)} fill="#dc2626" opacity={0.24} />
                <circle
                  r={6.5 / Math.sqrt(zoom)}
                  fill="#dc2626"
                  stroke="#ffffff"
                  strokeWidth={2.2 / Math.sqrt(zoom)}
                />
              </g>
            )}
          </g>
        </svg>

        {/* Kontrol Zoom & Reset */}
        <div className="absolute top-3 left-3 z-10 flex flex-col gap-1 bg-white/95 border border-slate-200 rounded-lg p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(6, Number((z + 0.45).toFixed(2))))}
            className="w-8 h-8 flex items-center justify-center rounded text-slate-700 hover:bg-slate-100"
            title="Perbesar peta"
            aria-label="Perbesar peta"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.45).toFixed(2))))}
            className="w-8 h-8 flex items-center justify-center rounded text-slate-700 hover:bg-slate-100"
            title="Perkecil peta"
            aria-label="Perkecil peta"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="w-8 h-8 flex items-center justify-center rounded text-slate-700 hover:bg-slate-100 border-t border-slate-100"
            title="Reset tampilan peta"
            aria-label="Reset tampilan peta"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Tooltip Wilayah Hover */}
        {hoveredGeo && (
          <div className="absolute top-3 right-3 z-10 pointer-events-none bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-3 py-2 shadow-sm max-w-[240px]">
            <div className="text-xs font-bold text-slate-900 truncate">{hoveredGeo.namaWilayah}</div>
            <div className="text-[11px] text-slate-600 truncate">
              Kec. {hoveredGeo.kecamatanLabel} · Kab. {hoveredGeo.kabupaten}
            </div>
            <div className="text-[10px] mt-1 font-medium">
              {hoveredMatchedDesa ? (
                <span
                  className={
                    hoveredMatchedDesa.opendata_sync === 'sinkron'
                      ? 'text-blue-700'
                      : hoveredMatchedDesa.opendata_sync === 'pending'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                  }
                >
                  Terdaftar SIMAD ({hoveredMatchedDesa.opendata_sync === 'sinkron' ? 'Sinkron' : hoveredMatchedDesa.opendata_sync === 'pending' ? 'Menunggu' : 'Belum Aktif'})
                </span>
              ) : (
                <span className="text-slate-500">Batas Wilayah GeoJSON</span>
              )}
            </div>
          </div>
        )}

        {/* Kartu detail pengiriman jika rute pengiriman dipilih */}
        {selectedShipment && !pickerMode ? (
          <div className="absolute bottom-3 right-3 z-10 w-80 max-w-[calc(100%-1.5rem)] bg-white border border-blue-200 rounded-xl shadow-md p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <h4 className="text-sm font-bold text-slate-900 truncate font-mono">
                    {selectedShipment.shipmentResi || selectedShipment.orderCode}
                  </h4>
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  Tujuan: <span className="font-semibold text-slate-700">{selectedShipment.namaDesa}</span> ({selectedShipment.kecamatan})
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectShipment?.(null)}
                className="text-xs text-slate-400 hover:text-slate-700 px-1"
                aria-label="Tutup detail pengiriman"
              >
                ✕
              </button>
            </div>
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                <span className="text-blue-700">{STAGE_LABEL_SHORT[selectedShipment.stage]}</span>
                <span className="font-mono-tabular text-slate-700">{selectedShipment.progressPct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    selectedShipment.stage === 'selesai_diterima' || selectedShipment.stage === 'tiba_di_desa'
                      ? 'bg-emerald-500'
                      : 'bg-blue-600'
                  }`}
                  style={{ width: `${selectedShipment.progressPct}%` }}
                />
              </div>
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1 text-xs text-slate-600">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Order</span>
                <span className="font-mono font-medium text-slate-900">{selectedShipment.orderCode}</span>
              </div>
              {selectedShipment.kurir && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Kurir / Armada</span>
                  <span className="font-medium text-slate-900 truncate">{selectedShipment.kurir}</span>
                </div>
              )}
              {selectedShipment.currentLocation && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 shrink-0">Posisi</span>
                  <span className="font-medium text-slate-900 text-right truncate">
                    {selectedShipment.currentLocation}
                  </span>
                </div>
              )}
              {selectedShipment.estimasiTiba && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Estimasi Tiba</span>
                  <span className="font-medium text-emerald-700 truncate">{selectedShipment.estimasiTiba}</span>
                </div>
              )}
            </div>
          </div>
        ) : selectedDesa && !pickerMode && showActivationPins ? (
          <div className="absolute bottom-3 right-3 z-10 w-72 max-w-[calc(100%-1.5rem)] bg-white border border-slate-200 rounded-xl shadow-md p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 truncate">{selectedDesa.nama_desa}</h4>
                <p className="text-xs text-slate-500">Kec. {selectedDesa.kecamatan} · {selectedDesa.kabupaten}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectDesa(null)}
                className="text-xs text-slate-400 hover:text-slate-700 px-1"
                aria-label="Tutup detail desa"
              >
                ✕
              </button>
            </div>
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1 text-xs text-slate-600">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Kepala Desa</span>
                <span className="font-medium text-slate-900 truncate">{selectedDesa.nama_kepala_desa}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Admin IT</span>
                <span className="font-medium text-slate-900 truncate">{selectedDesa.nama_admin_it}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Koordinat</span>
                <span className="font-mono-tabular text-slate-800">
                  {selectedDesa.latitude.toFixed(4)}, {selectedDesa.longitude.toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2 pt-1">
                <span className="text-slate-500">OpenData</span>
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    selectedDesa.opendata_sync === 'sinkron'
                      ? 'text-emerald-700'
                      : selectedDesa.opendata_sync === 'pending'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                  }`}
                >
                  {selectedDesa.opendata_sync === 'sinkron' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {selectedDesa.opendata_sync === 'pending' && <Clock className="w-3.5 h-3.5" />}
                  {selectedDesa.opendata_sync === 'belum' && <AlertCircle className="w-3.5 h-3.5" />}
                  {selectedDesa.opendata_sync === 'sinkron'
                    ? 'Tersinkron'
                    : selectedDesa.opendata_sync === 'pending'
                      ? 'Menunggu'
                      : 'Belum Aktif'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          selectedGeoFeature &&
          !pickerMode && (
            <div className="absolute bottom-3 right-3 z-10 w-72 max-w-[calc(100%-1.5rem)] bg-white border border-slate-200 rounded-xl shadow-md p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 truncate">{selectedGeoFeature.namaWilayah}</h4>
                  <p className="text-xs text-slate-500">
                    Kec. {selectedGeoFeature.kecamatanLabel} · Kab. {selectedGeoFeature.kabupaten}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGeoFeature(null)}
                  className="text-xs text-slate-400 hover:text-slate-700 px-1"
                  aria-label="Tutup detail wilayah"
                >
                  ✕
                </button>
              </div>
              <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Titik Tengah</span>
                  <span className="font-mono-tabular text-slate-800">
                    {selectedGeoFeature.centroid.lat.toFixed(4)}, {selectedGeoFeature.centroid.lng.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Status Master SIMAD</span>
                  <span className="text-slate-700 font-medium">Belum Terdaftar</span>
                </div>
                {onAddDesaFromGeo && (
                  <button
                    type="button"
                    onClick={() => onAddDesaFromGeo(selectedGeoFeature)}
                    className="w-full mt-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Daftarkan ke Master Desa
                  </button>
                )}
              </div>
            </div>
          )
        )}
      </div>

      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          {showActivationPins && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                Sinkron OpenData
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                Menunggu Sinkron
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-500" />
                Belum Terhubung
              </span>
            </>
          )}
          {routesEnabled && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <Warehouse className="w-3.5 h-3.5 text-indigo-700" />
                Gudang Pusat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-blue-600" />
                Posisi Kurir / Pengiriman Aktif
              </span>
            </>
          )}
        </div>
        <span>
          {pickerMode
            ? 'Klik area peta GeoJSON untuk memilih titik koordinat kantor desa'
            : routesEnabled
              ? 'Klik poligon desa atau titik kurir untuk melacak rute pengiriman'
              : 'Klik poligon atau pin desa untuk melihat detail wilayah GeoJSON'}
        </span>
      </div>
    </div>
  );
};
