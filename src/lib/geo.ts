export type LatLng = [number, number];

const PALETTE = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57', '#FF9FF3', '#54A0FF', '#5F27CD',
  '#00D2D3', '#FF9F43', '#10AC84', '#EE5A24', '#0984E3', '#A29BFE', '#FD79A8', '#2ECC71',
  '#E74C3C', '#F39C12', '#9B59B6', '#1ABC9C',
];

/** Màu ổn định theo id (dùng cho xe / tuyến đường). */
export const colorFromId = (id: string) =>
  PALETTE[id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % PALETTE.length];

/** Khoảng cách Haversine (mét). */
export function distanceMeters(a: LatLng, b: LatLng) {
  const R = 6371e3;
  const φ1 = (a[0] * Math.PI) / 180;
  const φ2 = (b[0] * Math.PI) / 180;
  const Δφ = ((b[0] - a[0]) * Math.PI) / 180;
  const Δλ = ((b[1] - a[1]) * Math.PI) / 180;
  const h = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export type RouteResult = { path: LatLng[]; distanceKm: number; durationMin: number };

/** Lấy tuyến đường thực tế từ OSRM; null nếu không tìm được. */
export async function fetchOsrmRoute(start: LatLng, end: LatLng): Promise<RouteResult | null> {
  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`;
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) return null;
    const data = await response.json();
    const route = data?.routes?.[0];
    if (data?.code !== 'Ok' || !route?.geometry?.coordinates?.length) return null;
    return {
      path: route.geometry.coordinates.map((c: number[]) => [c[1], c[0]] as LatLng),
      distanceKm: route.distance / 1000,
      durationMin: route.duration / 60,
    };
  } catch {
    return null;
  }
}

/** Đường thẳng dự phòng khi OSRM lỗi. */
export const straightLine = (start: LatLng, end: LatLng): LatLng[] => [start, end];

export type PlaceResult = { display_name: string; lat: string; lon: string };

async function searchNominatim(query: string): Promise<PlaceResult[]> {
  const url =
    `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&countrycodes=vn` +
    `&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Nominatim trả về lỗi ${response.status}`);
  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

/**
 * Photon (komoot) — dữ liệu OSM, không cần key. Khung bbox chỉ là hình chữ nhật nên vẫn lọt nước lân cận
 * (Thái Lan, Campuchia, Lào, Trung Quốc) → lọc lại theo mã quốc gia VN.
 */
async function searchPhoton(query: string): Promise<PlaceResult[]> {
  const url =
    `https://photon.komoot.io/api/?limit=15&bbox=102.14,8.18,109.47,23.39&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Photon trả về lỗi ${response.status}`);
  const data = await response.json();
  const features: any[] = Array.isArray(data?.features) ? data.features : [];
  return features
    .filter((f) => Array.isArray(f?.geometry?.coordinates) && f?.properties?.countrycode === 'VN')
    .slice(0, 5)
    .map((f) => {
      const p = f.properties ?? {};
      const street = [p.housenumber, p.street].filter(Boolean).join(' ');
      const name = [p.name, street, p.district, p.city ?? p.county, p.state, p.country]
        .filter((v, i, arr) => v && arr.indexOf(v) === i)
        .join(', ');
      return { display_name: name, lat: String(f.geometry.coordinates[1]), lon: String(f.geometry.coordinates[0]) };
    });
}

/**
 * Tìm địa điểm theo văn bản. Thử lần lượt Nominatim rồi Photon; chỉ ném lỗi khi mọi nguồn đều lỗi.
 * Trả mảng rỗng nếu có nguồn phản hồi được nhưng không có kết quả.
 */
export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const errors: string[] = [];
  let answered = false;

  // Photon trước: nhiều mạng (kể cả DNS mặc định ở đây) không phân giải được nominatim.openstreetmap.org.
  for (const search of [searchPhoton, searchNominatim]) {
    try {
      const results = await search(query);
      answered = true;
      if (results.length) return results;
    } catch (err) {
      errors.push(err instanceof TypeError ? 'không kết nối được (bị chặn mạng/CORS)' : String((err as Error).message));
    }
  }

  if (answered) return [];
  throw new Error(`Các dịch vụ tìm kiếm đều lỗi: ${errors.join('; ')}`);
}