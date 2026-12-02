/**
 * Lớp dữ liệu cho trang Admin Dashboard — dùng API có sẵn của server:
 *   GET /getall-vehicle                         → thống kê xe
 *   GET /get-all-order                              → "Tổng đơn" (chỉ dùng cho thống kê đơn hàng)
 *   GET /get-order-by-status?status_id=<assigned>   → "Đã phân công"
 *   GET /get-order-by-status?status_id=<completed>  → "Tiền đã thu" (tổng total_price; KHÔNG dùng get-all-order)
 *   GET /get-all-salary-card?month=&year=       → lương tài xế
 *
 * Quy ước thống kê (sửa tại các hàm bên dưới nếu bạn muốn tính khác):
 *   - Tổng đơn        : mọi đơn từ /get-all-order, tính theo ngày tạo (created_at)
 *   - Đã phân công    : đơn ở trạng thái assigned (id ad1970cf-...), tính theo ngày tạo (created_at)
 *   - Tiền đã thu     : tổng total_price của đơn completed, tính theo ngày cập nhật (updated_at; không có thì created_at)
 */
import { apiGet } from './api';
import { STATUS_IDS } from './format';

export const DASHBOARD_ENDPOINTS = {
  allOrders: '/get-all-order',
  ordersByStatus: '/get-order-by-status',
  vehicles: '/getall-vehicle',
  salary: '/get-all-salary-card',
};

export type PeriodMode = 'month' | 'year' | 'all';
export type Period = { mode: PeriodMode; month: number; year: number };

export const currentPeriod = (): Period => {
  const now = new Date();
  return { mode: 'month', month: now.getMonth() + 1, year: now.getFullYear() };
};

export type OrderPoint = { label: string; total: number; assigned: number };
export type RevenuePoint = { label: string; amount: number };

/** `demo` luôn false — giữ lại để giao diện có thể gắn nhãn "Dữ liệu mẫu" nếu cần trong tương lai. */
export type Loaded<T> = { data: T; demo: boolean };

/* ------------------------------ cache ngắn hạn ------------------------------ */

const CACHE_MS = 30_000;
const cache = new Map<string, { at: number; promise: Promise<unknown> }>();

/** Đổi tháng/năm liên tục không phải gọi lại API; tự làm mới sau 30 giây hoặc khi tải lại trang. */
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise as Promise<T>;
  const promise = load();
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => cache.delete(key));
  return promise;
}

/* --------------------------------- helpers ---------------------------------- */

type Raw = Record<string, any>;

const dateOf = (row: Raw, keys: string[]): Date | null => {
  for (const k of keys) {
    const v = row?.[k];
    if (!v) continue;
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
};

/** Nhãn trục X: ngày trong tháng / T1..T12 / các năm (từ năm đầu có dữ liệu đến nay, tối thiểu 4 năm). */
export function periodLabels(p: Period, firstYear?: number): string[] {
  if (p.mode === 'month') return Array.from({ length: new Date(p.year, p.month, 0).getDate() }, (_, i) => `${i + 1}`);
  if (p.mode === 'year') return Array.from({ length: 12 }, (_, i) => `T${i + 1}`);
  const cur = new Date().getFullYear();
  const start = Math.min(firstYear ?? cur - 3, cur - 3);
  return Array.from({ length: cur - start + 1 }, (_, i) => `${start + i}`);
}

function bucketIndex(d: Date, p: Period, labels: string[]): number | null {
  if (p.mode === 'month') return d.getFullYear() === p.year && d.getMonth() + 1 === p.month ? d.getDate() - 1 : null;
  if (p.mode === 'year') return d.getFullYear() === p.year ? d.getMonth() : null;
  const i = labels.indexOf(String(d.getFullYear()));
  return i >= 0 ? i : null;
}

const firstYearOf = (dates: (Date | null)[]) => {
  const years = dates.filter((d): d is Date => d !== null).map((d) => d.getFullYear());
  return years.length ? Math.min(...years) : undefined;
};

const CREATED_KEYS = ['created_at', 'order_created_at'];
const COMPLETED_KEYS = ['updated_at', 'completed_at', 'created_at', 'order_created_at'];

/* --------------------------------- fetchers --------------------------------- */

const loadAllOrders = () =>
  cached('all-orders', async () => {
    const res = await apiGet<{ order?: Raw[]; orders?: Raw[] }>(DASHBOARD_ENDPOINTS.allOrders);
    return res.order ?? res.orders ?? [];
  });

const loadOrdersByStatus = (statusId: string) =>
  cached(`orders-${statusId}`, async () => {
    const res = await apiGet<{ order?: Raw[]; orders?: Raw[] }>(
      `${DASHBOARD_ENDPOINTS.ordersByStatus}?status_id=${statusId}`,
    );
    return res.orders ?? res.order ?? [];
  });

export async function fetchOrderStats(p: Period): Promise<Loaded<OrderPoint[]>> {
  const [allRows, assignedRows] = await Promise.all([loadAllOrders(), loadOrdersByStatus(STATUS_IDS.assigned)]);
  const allDates = allRows.map((o) => dateOf(o, CREATED_KEYS));
  const assignedDates = assignedRows.map((o) => dateOf(o, CREATED_KEYS));
  const labels = periodLabels(p, firstYearOf([...allDates, ...assignedDates]));
  const points: OrderPoint[] = labels.map((label) => ({ label, total: 0, assigned: 0 }));

  const add = (dates: (Date | null)[], field: 'total' | 'assigned') =>
    dates.forEach((d) => {
      if (!d) return;
      const idx = bucketIndex(d, p, labels);
      if (idx !== null && points[idx]) points[idx][field] += 1;
    });

  add(allDates, 'total');
  add(assignedDates, 'assigned');
  return { data: points, demo: false };
}

export type OrderTableRow = {
  order_id: string;
  created_at: string | null;
  start_point: string;
  end_point: string;
  driver_fullname: string;
  vehicle_plate: string;
  weight: number;
  distance: number;
  total_price: number;
  status_name: string;
  receiver_title: string;
  receiver_phone: string;
};

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const inPeriod = (d: Date | null, p: Period) => {
  if (p.mode === 'all') return true;
  if (!d) return false;
  return p.mode === 'year' ? d.getFullYear() === p.year : d.getFullYear() === p.year && d.getMonth() + 1 === p.month;
};

/** Danh sách đơn hàng (từ /get-all-order) trong kỳ đã chọn, mới nhất trước — dùng cho bảng và file Excel. */
export async function fetchOrderRows(p: Period): Promise<OrderTableRow[]> {
  const rows = await loadAllOrders();
  return rows
    .map((o) => ({ o, d: dateOf(o, CREATED_KEYS) }))
    .filter(({ d }) => inPeriod(d, p))
    .sort((a, b) => (b.d?.getTime() ?? 0) - (a.d?.getTime() ?? 0))
    .map(({ o, d }) => ({
      order_id: String(o.order_id ?? ''),
      created_at: d ? d.toISOString() : null,
      start_point: String(o.start_point ?? ''),
      end_point: String(o.end_point ?? ''),
      driver_fullname: String(o.driver_fullname ?? ''),
      vehicle_plate: String(o.vehicle_plate ?? ''),
      weight: num(o.weight),
      distance: num(o.distance),
      total_price: num(o.total_price),
      status_name: String(o.status_name ?? ''),
      receiver_title: String(o.receiver_title ?? ''),
      receiver_phone: String(o.receiver_phone ?? ''),
    }));
}

export async function fetchRevenueStats(p: Period): Promise<Loaded<RevenuePoint[]>> {
  const rows = await loadOrdersByStatus(STATUS_IDS.completed);
  const dates = rows.map((o) => dateOf(o, COMPLETED_KEYS));
  const labels = periodLabels(p, firstYearOf(dates));
  const points: RevenuePoint[] = labels.map((label) => ({ label, amount: 0 }));

  rows.forEach((o, i) => {
    const d = dates[i];
    if (!d) return;
    const idx = bucketIndex(d, p, labels);
    if (idx === null || !points[idx]) return;
    const amount = Number(o.total_price);
    if (!Number.isNaN(amount)) points[idx].amount += amount;
  });

  return { data: points, demo: false };
}

export type VehicleStats = {
  total: number;
  /** Đếm theo đúng giá trị status trả về từ API (AVAILABLE, IN_USE, MAINTENANCE, ASSIGNED, ...). */
  byStatus: Record<string, number>;
  byType: { type: string; count: number }[];
};

export async function fetchVehicleStats(): Promise<VehicleStats> {
  const res = await apiGet<{ vehicles?: { status: string; vehicle_type: string }[] }>(DASHBOARD_ENDPOINTS.vehicles);
  const vehicles = res.vehicles ?? [];
  const byStatus: Record<string, number> = {};
  const types = new Map<string, number>();
  for (const v of vehicles) {
    const status = v.status || 'UNKNOWN';
    byStatus[status] = (byStatus[status] ?? 0) + 1;
    types.set(v.vehicle_type, (types.get(v.vehicle_type) ?? 0) + 1);
  }
  return {
    total: vehicles.length,
    byStatus,
    byType: [...types.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count),
  };
}

export type SalaryRow = {
  salary_id: string;
  driver_id: string;
  driver_name: string;
  total_trips_month: number;
  total_trips_all: number;
  total_salary: number;
  status: string;
  paid_at: string | null;
};

export async function fetchDriverSalary(month: number, year: number): Promise<SalaryRow[]> {
  const res = await apiGet<{ salary?: SalaryRow[] }>(`${DASHBOARD_ENDPOINTS.salary}?month=${month}&year=${year}`);
  return res.salary ?? [];
}