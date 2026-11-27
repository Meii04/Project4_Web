import { getApiBaseUrl, getApiFallbackUrl } from './config';

const bases = () => [getApiBaseUrl(), getApiFallbackUrl()].filter(Boolean);
const toPath = (endpoint: string) => (endpoint.startsWith('/') ? endpoint : `/${endpoint}`);

/**
 * Gọi API, tự thử URL dự phòng. Ném lỗi nếu mọi URL đều lỗi mạng hoặc trả HTTP lỗi
 * (giống `apiCall` trong app React Native).
 */
export async function apiCall(endpoint: string, options?: RequestInit): Promise<Response> {
  const path = toPath(endpoint);
  let lastError: unknown = new Error('Không thể kết nối đến server');

  for (const base of bases()) {
    try {
      const response = await fetch(`${base}${path}`, options);
      if (response.ok) return response;
      lastError = new Error(`Server trả về lỗi ${response.status} (${base}${path})`);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Không thể kết nối đến server');
}

/**
 * Giống apiCall nhưng KHÔNG ném lỗi khi server trả HTTP 4xx/5xx — dùng cho các endpoint
 * như đăng nhập/OTP, nơi body JSON của lỗi (vd: sai mật khẩu) cần được đọc.
 * Chỉ ném lỗi khi không kết nối được server.
 */
export async function apiFetch(endpoint: string, options?: RequestInit): Promise<Response> {
  const path = toPath(endpoint);
  let lastError: unknown = new Error('Không thể kết nối đến server');

  for (const base of bases()) {
    try {
      return await fetch(`${base}${path}`, options);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Không thể kết nối đến server');
}

export async function apiGet<T = any>(endpoint: string): Promise<T> {
  const response = await apiCall(endpoint);
  return (await response.json()) as T;
}

export async function apiSend<T = any>(
  endpoint: string,
  method: 'POST' | 'PUT' | 'DELETE',
  body?: unknown,
): Promise<T> {
  const response = await apiCall(endpoint, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (await response.json().catch(() => ({}))) as T;
}

export const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;
