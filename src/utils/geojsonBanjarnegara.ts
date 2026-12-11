export interface GeoBBox {
  minLng: number;
  maxLng: number;
  minLat: number;
  maxLat: number;
}

export interface GeoDesaFeature {
  objectId: number;
  namaWilayah: string;
  kecamatanRaw: string;
  kecamatanLabel: string;
  kabupaten: string;
  normDesa: string;
  normKec: string;
  rings: Array<Array<[number, number]>>;
  centroid: { lat: number; lng: number };
  bbox: GeoBBox;
}

export interface GeoBanjarnegaraCollection {
  features: GeoDesaFeature[];
  bbox: GeoBBox;
  kecamatanList: { label: string; norm: string; count: number }[];
}

export const BANJARNEGARA_GEO_BBOX: GeoBBox = {
  minLng: 109.361515,
  maxLng: 109.917709,
  minLat: -7.536993,
  maxLat: -7.170981,
};

export function normalizeDesaKey(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/^(desa|kelurahan|kel\.?)\s*/i, '')
    .replace(/[^a-z0-9]/g, '');
}

export function normalizeKecamatanKey(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/^(kecamatan|kec\.?)\s*/i, '')
    .replace(/[^a-z0-9]/g, '');
}

export function formatKecamatanLabel(raw: string): string {
  const cleaned = (raw || '').replace(/^kec\.?\s*/i, '').trim();
  if (!cleaned) return '-';
  if (cleaned.toLowerCase() === 'purwarejaklampok') return 'Purwareja Klampok';
  return cleaned;
}

interface RawGeoFeature {
  properties?: {
    OBJECTID?: number;
    Nama_Desa_?: string;
    Kecamatan?: string;
    Kabupaten?: string;
  };
  geometry?:
    | { type: 'Polygon'; coordinates: number[][][] }
    | { type: 'MultiPolygon'; coordinates: number[][][][] }
    | { type: 'GeometryCollection'; geometries: Array<{ type: string; coordinates: unknown }> };
}

interface RawGeoFeatureCollection {
  type: string;
  features: RawGeoFeature[];
}

function perpDistance(pt: [number, number], start: [number, number], end: [number, number]): number {
  let dx = end[0] - start[0];
  let dy = end[1] - start[1];
  const mag = Math.hypot(dx, dy);
  if (mag > 0) {
    dx /= mag;
    dy /= mag;
  }
  const pvx = pt[0] - start[0];
  const pvy = pt[1] - start[1];
  const pvdot = dx * pvx + dy * pvy;
  const ax = pvx - pvdot * dx;
  const ay = pvy - pvdot * dy;
  return Math.hypot(ax, ay);
}

function simplifyDP(pts: Array<[number, number]>, eps: number): Array<[number, number]> {
  if (pts.length <= 4) return pts;
  let maxDist = 0;
  let idx = 0;
  const last = pts.length - 1;
  for (let i = 1; i < last; i++) {
    const d = perpDistance(pts[i], pts[0], pts[last]);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > eps) {
    const left = simplifyDP(pts.slice(0, idx + 1), eps);
    const right = simplifyDP(pts.slice(idx), eps);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[last]];
}

function computePolygonCentroid(ring: Array<[number, number]>): { lat: number; lng: number } {
  if (ring.length === 0) return { lat: -7.397, lng: 109.696 };
  let areaSum = 0;
  let cxSum = 0;
  let cySum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    const cross = x0 * y1 - x1 * y0;
    areaSum += cross;
    cxSum += (x0 + x1) * cross;
    cySum += (y0 + y1) * cross;
  }
  if (Math.abs(areaSum) < 1e-10) {
    const avgLng = ring.reduce((s, p) => s + p[0], 0) / ring.length;
    const avgLat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    return { lat: avgLat, lng: avgLng };
  }
  const factor = 1 / (3 * areaSum);
  return {
    lng: cxSum * factor,
    lat: cySum * factor,
  };
}

function extractRings(geom: RawGeoFeature['geometry']): Array<Array<[number, number]>> {
  if (!geom) return [];
  const rawRings: number[][][] = [];
  if (geom.type === 'Polygon') {
    for (const r of geom.coordinates) rawRings.push(r);
  } else if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates) {
      for (const r of poly) rawRings.push(r);
    }
  } else if (geom.type === 'GeometryCollection') {
    for (const sub of geom.geometries) {
      if (sub.type === 'Polygon' && Array.isArray(sub.coordinates)) {
        for (const r of sub.coordinates as number[][][]) rawRings.push(r);
      } else if (sub.type === 'MultiPolygon' && Array.isArray(sub.coordinates)) {
        for (const poly of sub.coordinates as number[][][][]) {
          for (const r of poly) rawRings.push(r);
        }
      }
    }
  }

  return rawRings
    .map((ring) => {
      const pairs: Array<[number, number]> = ring
        .filter((pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
        .map((pt) => [pt[0], pt[1]]);
      if (pairs.length < 3) return pairs;
      const simplified = simplifyDP(pairs, 0.00018);
      return simplified.length >= 4 ? simplified : pairs;
    })
    .filter((ring) => ring.length >= 3);
}

let cachedPromise: Promise<GeoBanjarnegaraCollection> | null = null;

export function loadBanjarnegaraGeoJson(): Promise<GeoBanjarnegaraCollection> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = fetch('/data/peta_desa.geojson')
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Gagal memuat peta_desa.geojson (${res.status})`);
      }
      return res.json() as Promise<RawGeoFeatureCollection>;
    })
    .then((raw) => {
      let minLng = Infinity;
      let maxLng = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;

      const kecCountMap = new Map<string, { label: string; norm: string; count: number }>();
      const features: GeoDesaFeature[] = [];

      raw.features.forEach((feat, index) => {
        const rings = extractRings(feat.geometry);
        if (rings.length === 0) return;

        let fMinLng = Infinity;
        let fMaxLng = -Infinity;
        let fMinLat = Infinity;
        let fMaxLat = -Infinity;

        for (const ring of rings) {
          for (const [lng, lat] of ring) {
            if (lng < fMinLng) fMinLng = lng;
            if (lng > fMaxLng) fMaxLng = lng;
            if (lat < fMinLat) fMinLat = lat;
            if (lat > fMaxLat) fMaxLat = lat;
          }
        }

        if (fMinLng < minLng) minLng = fMinLng;
        if (fMaxLng > maxLng) maxLng = fMaxLng;
        if (fMinLat < minLat) minLat = fMinLat;
        if (fMaxLat > maxLat) maxLat = fMaxLat;

        const props = feat.properties ?? {};
        const namaWilayah = (props.Nama_Desa_ ?? `Wilayah ${index + 1}`).trim();
        const kecamatanRaw = (props.Kecamatan ?? '-').trim();
        const kecamatanLabel = formatKecamatanLabel(kecamatanRaw);
        const normKec = normalizeKecamatanKey(kecamatanRaw);

        const prevKec = kecCountMap.get(normKec);
        if (prevKec) {
          prevKec.count += 1;
        } else {
          kecCountMap.set(normKec, { label: kecamatanLabel, norm: normKec, count: 1 });
        }

        features.push({
          objectId: props.OBJECTID ?? index + 1,
          namaWilayah,
          kecamatanRaw,
          kecamatanLabel,
          kabupaten: (props.Kabupaten ?? 'Banjarnegara').trim(),
          normDesa: normalizeDesaKey(namaWilayah),
          normKec,
          rings,
          centroid: computePolygonCentroid(rings[0]),
          bbox: { minLng: fMinLng, maxLng: fMaxLng, minLat: fMinLat, maxLat: fMaxLat },
        });
      });

      const bbox =
        Number.isFinite(minLng) && Number.isFinite(maxLng)
          ? { minLng, maxLng, minLat, maxLat }
          : BANJARNEGARA_GEO_BBOX;

      const kecamatanList = Array.from(kecCountMap.values()).sort((a, b) =>
        a.label.localeCompare(b.label, 'id')
      );

      return { features, bbox, kecamatanList };
    })
    .catch((err) => {
      cachedPromise = null;
      throw err;
    });

  return cachedPromise;
}
