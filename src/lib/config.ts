const trimSlash = (value: string) => value.replace(/\/+$/, '');

const API_PORT = process.env.NEXT_PUBLIC_API_PORT || '4040';

/**
 * Nếu NEXT_PUBLIC_API_URL để trống, API được suy ra từ chính địa chỉ đang mở web:
 *   mở web bằng http://localhost:3000       -> API http://localhost:4040
 *   mở web bằng http://192.168.1.10:3000    -> API http://192.168.1.10:4040
 * nên cùng một cấu hình chạy được cả trên máy chủ lẫn các thiết bị khác trong mạng LAN.
 */
export function getApiBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_API_URL;
  if (fromEnv) return trimSlash(fromEnv);
  if (typeof window !== 'undefined') return `http://${window.location.hostname}:${API_PORT}`;
  return `http://localhost:${API_PORT}`;
}

export const getApiFallbackUrl = () => trimSlash(process.env.NEXT_PUBLIC_API_FALLBACK_URL || '');
export const getSocketUrl = () => trimSlash(process.env.NEXT_PUBLIC_SOCKET_URL || '') || getApiBaseUrl();

export const MAP_TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const MAP_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export type TileProvider =
  | { id: string; kind: 'raster'; url: string; attribution: string; subdomains?: string }
  | { id: string; kind: 'vector'; styleUrl: string; attribution: string };

const TRACKASIA_KEY = process.env.NEXT_PUBLIC_TRACKASIA_KEY || '';
const TRACKASIA_STYLE =
  process.env.NEXT_PUBLIC_TRACKASIA_STYLE_URL || 'https://api.trackasia.com/styles/trackasia/street-v1';

const withKey = (url: string, key: string) => `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(key)}`;

/**
 * Thứ tự thử nguồn bản đồ. Nguồn đứng trước lỗi → tự chuyển sang nguồn kế tiếp.
 *  1. TrackAsia (vector, cần NEXT_PUBLIC_TRACKASIA_KEY) — chỉ dùng khi có key
 *  2. Tile raster chính (NEXT_PUBLIC_MAP_TILE_URL hoặc OpenStreetMap)
 *  3. OSM France (HOT)  4. Esri — dự phòng, không cần key
 * Tile công cộng chỉ phù hợp mức dùng nhẹ/phát triển.
 */
export const MAP_TILE_PROVIDERS: TileProvider[] = [
  ...(TRACKASIA_KEY
    ? [
        {
          id: 'trackasia',
          kind: 'vector' as const,
          styleUrl: withKey(TRACKASIA_STYLE, TRACKASIA_KEY),
          attribution: '&copy; <a href="https://trackasia.com">TrackAsia</a> &copy; OpenStreetMap contributors',
        },
      ]
    : []),
  { id: 'primary', kind: 'raster', url: MAP_TILE_URL, attribution: MAP_ATTRIBUTION, subdomains: 'abc' },
  {
    id: 'osm-hot',
    kind: 'raster',
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, tiles by <a href="https://www.openstreetmap.fr">OSM France</a>',
    subdomains: 'abc',
  },
  {
    id: 'esri',
    kind: 'raster',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
];

/** Hà Nội */
export const DEFAULT_CENTER: [number, number] = [21.0285, 105.8542];