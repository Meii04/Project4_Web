import { distanceMeters, type LatLng } from './geo';

export type VehicleLocation = {
  vehicle_id: string;
  latitude: number | string;
  longitude: number | string;
  timestamp?: string | Date | null;
};

export type RankedVehicle<T> = T & {
  /** Khoảng cách đường chim bay đến điểm lấy hàng (km); null nếu chưa có vị trí GPS hoặc thiếu điểm lấy hàng */
  distanceKm: number | null;
  /** Số phút kể từ lần cập nhật vị trí cuối; null nếu không biết */
  locationAgeMin: number | null;
  /** Vị trí quá cũ nên khoảng cách có thể không còn đúng */
  stale: boolean;
  /** Xe gần điểm lấy hàng nhất trong số các xe có vị trí còn mới */
  isNearest: boolean;
};

const toNumber = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
};

const timeOf = (t: VehicleLocation['timestamp']) => {
  if (!t) return null;
  const ms = new Date(t).getTime();
  return Number.isNaN(ms) ? null : ms;
};

/**
 * Sắp xếp xe theo khoảng cách đến điểm lấy hàng (gần → xa). Xe chưa có vị trí đứng cuối, giữ nguyên thứ tự gốc.
 * `isNearest` chỉ gán cho xe gần nhất có vị trí mới (không quá `staleAfterMin` phút).
 */
export function rankVehiclesByDistance<T extends { vehicle_id: string }>(
  vehicles: T[],
  locations: VehicleLocation[],
  start: LatLng | null,
  now: number = Date.now(),
  staleAfterMin = 30,
): RankedVehicle<T>[] {
  // mỗi xe lấy bản ghi mới nhất (API đã trả bản mới nhất, nhưng phòng trường hợp trùng)
  const latest = new Map<string, VehicleLocation>();
  for (const loc of locations) {
    const prev = latest.get(loc.vehicle_id);
    if (!prev || (timeOf(loc.timestamp) ?? 0) >= (timeOf(prev.timestamp) ?? 0)) latest.set(loc.vehicle_id, loc);
  }

  const ranked = vehicles.map((vehicle, index) => {
    const loc = latest.get(vehicle.vehicle_id);
    const lat = loc ? toNumber(loc.latitude) : null;
    const lon = loc ? toNumber(loc.longitude) : null;
    const hasPosition = lat !== null && lon !== null && !(lat === 0 && lon === 0);

    const distanceKm =
      hasPosition && start ? Math.round((distanceMeters([lat!, lon!], start) / 1000) * 10) / 10 : null;

    const at = loc ? timeOf(loc.timestamp) : null;
    const locationAgeMin = at === null ? null : Math.max(0, Math.round((now - at) / 60000));
    const stale = hasPosition && locationAgeMin !== null && locationAgeMin > staleAfterMin;

    return { vehicle: { ...vehicle, distanceKm, locationAgeMin, stale, isNearest: false } as RankedVehicle<T>, index };
  });

  ranked.sort((a, b) => {
    const da = a.vehicle.distanceKm;
    const db = b.vehicle.distanceKm;
    if (da === null && db === null) return a.index - b.index;
    if (da === null) return 1;
    if (db === null) return -1;
    return da - db || a.index - b.index;
  });

  const result = ranked.map((r) => r.vehicle);
  const nearest = result.find((v) => v.distanceKm !== null && !v.stale);
  if (nearest) nearest.isNearest = true;
  return result;
}

export const formatDistanceKm = (km: number) =>
  `${km.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 1 })} km`;

export function formatAge(min: number | null): string {
  if (min === null) return '';
  if (min < 1) return 'vừa cập nhật';
  if (min < 60) return `${min} phút trước`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}
