'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BarChart, compactVnd, Donut } from '@/components/admin/DashboardCharts';
import { PageHeader } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/states';
import { errorMessage } from '@/lib/api';
import {
  currentPeriod,
  fetchDriverSalary,
  fetchOrderStats,
  fetchRevenueStats,
  fetchVehicleStats,
  type Loaded,
  type Period,
  type PeriodMode,
} from '@/lib/dashboardApi';
import { formatCurrency } from '@/lib/format';

/* ------------------------------- tiện ích UI ------------------------------- */

function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    load()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(errorMessage(e, 'Không thể tải dữ liệu')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error };
}

const MODES: { value: PeriodMode; label: string }[] = [
  { value: 'month', label: 'Tháng' },
  { value: 'year', label: 'Năm' },
  { value: 'all', label: 'Toàn thời gian' },
];

const yearOptions = () => {
  const cur = new Date().getFullYear();
  return Array.from({ length: cur - 2020 + 1 }, (_, i) => cur - i);
};

function PeriodControl({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Khoảng thời gian" className="inline-flex rounded-xl bg-gray-100 p-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            onClick={() => onChange({ ...value, mode: m.value })}
            aria-pressed={value.mode === m.value}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              value.mode === m.value ? 'bg-white text-brand shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {value.mode === 'month' && (
        <select
          aria-label="Chọn tháng"
          className="input w-auto py-1.5"
          value={value.month}
          onChange={(e) => onChange({ ...value, month: Number(e.target.value) })}
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>
              Tháng {m}
            </option>
          ))}
        </select>
      )}
      {value.mode !== 'all' && (
        <select
          aria-label="Chọn năm"
          className="input w-auto py-1.5"
          value={value.year}
          onChange={(e) => onChange({ ...value, year: Number(e.target.value) })}
        >
          {yearOptions().map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function Card({
  title,
  subtitle,
  demo,
  actions,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  demo?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
            {title}
            {demo && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Dữ liệu mẫu</span>
            )}
          </h2>
          {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function CardState({ loading, error, children }: { loading: boolean; error: string | null; children: React.ReactNode }) {
  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center" role="status">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }
  if (error) return <p className="py-10 text-center text-sm text-red-600">{error}</p>;
  return <>{children}</>;
}

function Stat({ label, value, tone = 'text-gray-900' }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl bg-gray-50 px-4 py-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`mt-0.5 text-xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

function Kpi({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: string; href: string }) {
  return (
    <Link href={href} className="card block transition-colors hover:border-accent">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-brand">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </Link>
  );
}

const VEHICLE_STATUS: Record<string, { label: string; color: string }> = {
  AVAILABLE: { label: 'Sẵn sàng', color: '#32cd32' },
  IN_USE: { label: 'Đang chạy', color: '#4a148c' },
  ASSIGNED: { label: 'Đã phân công', color: '#3b82f6' },
  MAINTENANCE: { label: 'Bảo trì', color: '#f59e0b' },
};
const VEHICLE_STATUS_ORDER = Object.keys(VEHICLE_STATUS);
const EXTRA_COLORS = ['#9ca3af', '#0ea5e9', '#ec4899', '#14b8a6'];

const periodText = (p: Period) => (p.mode === 'month' ? `Tháng ${p.month}/${p.year}` : p.mode === 'year' ? `Năm ${p.year}` : 'Toàn thời gian');
const unitText = (p: Period) => (p.mode === 'month' ? 'theo ngày' : p.mode === 'year' ? 'theo tháng' : 'theo năm');

/* ------------------------------ các khối thống kê ----------------------------- */

function OrdersCard() {
  const [period, setPeriod] = useState<Period>(currentPeriod);
  const { data, loading, error } = useLoad<Loaded<Awaited<ReturnType<typeof fetchOrderStats>>['data']>>(
    () => fetchOrderStats(period),
    [period.mode, period.month, period.year],
  );

  const sums = useMemo(() => {
    const total = data?.data.reduce((a, p) => a + p.total, 0) ?? 0;
    const assigned = data?.data.reduce((a, p) => a + p.assigned, 0) ?? 0;
    return { total, assigned, pending: Math.max(total - assigned, 0), rate: total ? Math.round((assigned / total) * 100) : 0 };
  }, [data]);

  return (
    <Card
      title="Đơn hàng: tổng số và đã phân công"
      subtitle={`${periodText(period)} • ${unitText(period)}`}
      demo={data?.demo}
      actions={<PeriodControl value={period} onChange={setPeriod} />}
      className="lg:col-span-2"
    >
      <CardState loading={loading} error={error}>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Tổng đơn" value={sums.total.toLocaleString('vi-VN')} tone="text-brand" />
          <Stat label="Đã phân công" value={sums.assigned.toLocaleString('vi-VN')} tone="text-accent-dark" />
          <Stat label="Chưa phân công" value={sums.pending.toLocaleString('vi-VN')} tone="text-amber-600" />
          <Stat label="Tỷ lệ phân công" value={`${sums.rate}%`} />
        </div>
        <BarChart
          ariaLabel={`Biểu đồ tổng đơn và đơn đã phân công, ${periodText(period)}`}
          minMax={4}
          series={[
            { name: 'Tổng đơn', color: '#4a148c' },
            { name: 'Đã phân công', color: '#32cd32' },
          ]}
          data={(data?.data ?? []).map((p) => ({ label: p.label, values: [p.total, p.assigned] }))}
        />
      </CardState>
    </Card>
  );
}

function RevenueCard() {
  const [period, setPeriod] = useState<Period>(currentPeriod);
  const { data, loading, error } = useLoad(() => fetchRevenueStats(period), [period.mode, period.month, period.year]);

  const sums = useMemo(() => {
    const rows = data?.data ?? [];
    const total = rows.reduce((a, p) => a + p.amount, 0);
    const active = rows.filter((p) => p.amount > 0);
    const best = rows.reduce<(typeof rows)[number] | null>((b, p) => (!b || p.amount > b.amount ? p : b), null);
    return { total, avg: active.length ? total / active.length : 0, best };
  }, [data]);

  return (
    <Card
      title="Tổng tiền đã thu"
      subtitle={`${periodText(period)} • ${unitText(period)}`}
      demo={data?.demo}
      actions={<PeriodControl value={period} onChange={setPeriod} />}
    >
      <CardState loading={loading} error={error}>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label="Tổng thu" value={formatCurrency(sums.total)} tone="text-accent-dark" />
          <Stat label={`Trung bình ${unitText(period).replace('theo ', 'mỗi ')}`} value={formatCurrency(Math.round(sums.avg))} />
          <Stat
            label="Cao nhất"
            value={sums.best && sums.best.amount > 0 ? `${compactVnd(sums.best.amount)} (${sums.best.label})` : '—'}
          />
        </div>
        <BarChart
          ariaLabel={`Biểu đồ tiền đã thu, ${periodText(period)}`}
          series={[{ name: 'Tiền đã thu', color: '#9c27b0' }]}
          formatValue={(n) => formatCurrency(n)}
          formatAxis={compactVnd}
          minMax={1_000_000}
          data={(data?.data ?? []).map((p) => ({ label: p.label, values: [p.amount] }))}
        />
      </CardState>
    </Card>
  );
}

const STATUS_STYLE: Record<string, { text: string; cls: string }> = {
  PAID: { text: 'Đã thanh toán', cls: 'bg-green-100 text-green-700' },
  PENDING: { text: 'Chờ thanh toán', cls: 'bg-red-100 text-red-600' },
};

/* ---------------------------------- trang ---------------------------------- */

export default function DashboardPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const vehicles = useLoad(fetchVehicleStats, []);
  const salary = useLoad(() => fetchDriverSalary(month, year), [month, year]);

  const salarySums = useMemo(() => {
    const rows = salary.data ?? [];
    const paid = rows.filter((r) => r.status === 'PAID');
    const pending = rows.filter((r) => r.status !== 'PAID');
    const sum = (list: typeof rows) => list.reduce((a, r) => a + Number(r.total_salary || 0), 0);
    const total = sum(rows);
    return { paid: sum(paid), pending: sum(pending), pendingCount: pending.length, paidCount: paid.length, total, pct: total ? Math.round((sum(paid) / total) * 100) : 0 };
  }, [salary.data]);

  const v = vehicles.data;

  return (
    <div>
      <PageHeader title="Tổng quan" subtitle="Thống kê xe, đơn hàng, doanh thu và lương tài xế" />

      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Tổng số xe" value={v ? v.total : '…'} hint={v ? `${v.byStatus.AVAILABLE ?? 0} sẵn sàng` : undefined} href="/admin/vehicles" />
        <Kpi label="Xe đang chạy" value={v ? (v.byStatus.IN_USE ?? 0) : '…'} hint={v ? `${v.byStatus.MAINTENANCE ?? 0} đang bảo trì` : undefined} href="/admin/map/vehicles" />
        <Kpi label="Tài xế chờ nhận lương" value={salary.data ? salarySums.pendingCount : '…'} hint={`Tháng ${month}/${year}`} href="/admin/salary" />
        <Kpi label="Lương chưa thanh toán" value={salary.data ? compactVnd(salarySums.pending) : '…'} hint={salary.data ? formatCurrency(salarySums.pending) : undefined} href="/admin/salary" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Thống kê xe" subtitle="Theo tình trạng hiện tại">
          <CardState loading={vehicles.loading} error={vehicles.error}>
            {v && (
              <>
                <Donut
                  centerLabel="xe"
                  segments={Object.entries(v.byStatus)
                    .sort(([x], [y]) => {
                      const ix = VEHICLE_STATUS_ORDER.indexOf(x);
                      const iy = VEHICLE_STATUS_ORDER.indexOf(y);
                      return (ix === -1 ? 99 : ix) - (iy === -1 ? 99 : iy);
                    })
                    .map(([status, count], i) => ({
                      label: VEHICLE_STATUS[status]?.label ?? status,
                      value: count,
                      color: VEHICLE_STATUS[status]?.color ?? EXTRA_COLORS[i % EXTRA_COLORS.length],
                    }))}
                />
                {v.byType.length > 0 && (
                  <div className="mt-5 border-t border-gray-100 pt-4">
                    <p className="mb-2 text-sm font-semibold text-gray-700">Theo loại xe</p>
                    <ul className="space-y-2">
                      {v.byType.map((t) => (
                        <li key={t.type} className="text-sm">
                          <div className="mb-1 flex justify-between text-gray-600">
                            <span>{t.type}</span>
                            <span className="font-semibold text-gray-900">{t.count}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-gray-100">
                            <div className="h-full rounded-full bg-brand-light" style={{ width: `${(t.count / v.total) * 100}%` }} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </CardState>
        </Card>

        <OrdersCard />
      </div>

      <div className="mt-4">
        <RevenueCard />
      </div>

      <div className="mt-4">
        <Card
          title="Tài xế và tình trạng lương"
          subtitle={`Tháng ${month}/${year}`}
          actions={
            <div className="flex gap-2">
              <select aria-label="Chọn tháng" className="input w-auto py-1.5" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
              <select aria-label="Chọn năm" className="input w-auto py-1.5" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {yearOptions().map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          <CardState loading={salary.loading} error={salary.error}>
            {(salary.data ?? []).length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-500">Chưa có dữ liệu lương tháng {month}/{year}</p>
            ) : (
              <>
                <div className="mb-4 grid gap-3 sm:grid-cols-3">
                  <Stat label="Tổng lương" value={formatCurrency(salarySums.total)} />
                  <Stat label={`Đã thanh toán (${salarySums.paidCount})`} value={formatCurrency(salarySums.paid)} tone="text-green-600" />
                  <Stat label={`Chờ thanh toán (${salarySums.pendingCount})`} value={formatCurrency(salarySums.pending)} tone="text-red-600" />
                </div>
                <div className="mb-5">
                  <div className="mb-1 flex justify-between text-xs text-gray-500">
                    <span>Tiến độ thanh toán</span>
                    <span className="font-semibold text-gray-700">{salarySums.pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100" role="progressbar" aria-valuenow={salarySums.pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-accent" style={{ width: `${salarySums.pct}%` }} />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
                        <th className="py-2 pr-3 font-semibold">Tài xế</th>
                        <th className="px-3 py-2 text-right font-semibold">Chuyến tháng</th>
                        <th className="px-3 py-2 text-right font-semibold">Tổng chuyến</th>
                        <th className="px-3 py-2 text-right font-semibold">Lương</th>
                        <th className="py-2 pl-3 font-semibold">Tình trạng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {salary.data!.map((r) => {
                        const st = STATUS_STYLE[r.status] ?? { text: r.status, cls: 'bg-gray-100 text-gray-600' };
                        return (
                          <tr key={r.salary_id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                            <td className="py-2.5 pr-3 font-medium">
                              <Link href={`/admin/salary/${r.driver_id}`} className="hover:text-brand hover:underline">
                                {r.driver_name}
                              </Link>
                            </td>
                            <td className="px-3 py-2.5 text-right">{r.total_trips_month}</td>
                            <td className="px-3 py-2.5 text-right text-gray-500">{r.total_trips_all}</td>
                            <td className="px-3 py-2.5 text-right font-semibold">{formatCurrency(r.total_salary)}</td>
                            <td className="py-2.5 pl-3">
                              <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${st.cls}`}>{st.text}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardState>
        </Card>
      </div>
    </div>
  );
}