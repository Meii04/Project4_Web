'use client';

import { useMemo, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { BarChart, compactVnd, Donut } from '@/components/admin/DashboardCharts';
import { Card, CardState, Kpi, PeriodControl, periodText, Stat, unitText, useLoad } from '@/components/admin/DashboardUI';
import { OrdersTable } from '@/components/admin/OrdersTable';
import { SalaryTable } from '@/components/admin/SalaryTable';
import { PageHeader } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import {
  currentPeriod,
  fetchDriverSalary,
  fetchOrderRows,
  fetchOrderStats,
  fetchRevenueStats,
  fetchVehicleStats,
  type Period,
} from '@/lib/dashboardApi';
import { downloadExcel, excelFileName } from '@/lib/exportExcel';
import { formatCurrency, STATUS_OPTIONS } from '@/lib/format';

const VEHICLE_STATUS: Record<string, { label: string; color: string }> = {
  AVAILABLE: { label: 'Sẵn sàng', color: '#32cd32' },
  IN_USE: { label: 'Đang chạy', color: '#4a148c' },
  ASSIGNED: { label: 'Đã phân công', color: '#3b82f6' },
  MAINTENANCE: { label: 'Bảo trì', color: '#f59e0b' },
};
const VEHICLE_STATUS_ORDER = Object.keys(VEHICLE_STATUS);
const EXTRA_COLORS = ['#9ca3af', '#0ea5e9', '#ec4899', '#14b8a6'];

export default function DashboardPage() {
  const { error: notifyError } = useFeedback();
  const [period, setPeriod] = useState<Period>(currentPeriod);
  const now = new Date();
  const [salaryMonth, setSalaryMonth] = useState(now.getMonth() + 1);
  const [salaryYear, setSalaryYear] = useState(now.getFullYear());
  const [exporting, setExporting] = useState(false);

  const deps = [period.mode, period.month, period.year];
  const orderStats = useLoad(() => fetchOrderStats(period), deps);
  const revenue = useLoad(() => fetchRevenueStats(period), deps);
  const orderRows = useLoad(() => fetchOrderRows(period), deps);
  const vehicles = useLoad(fetchVehicleStats, []);
  const salary = useLoad(() => fetchDriverSalary(salaryMonth, salaryYear), [salaryMonth, salaryYear]);

  const label = periodText(period);

  const orderSums = useMemo(() => {
    const pts = orderStats.data?.data ?? [];
    const total = pts.reduce((a, p) => a + p.total, 0);
    const assigned = pts.reduce((a, p) => a + p.assigned, 0);
    return { total, assigned, pending: Math.max(total - assigned, 0), rate: total ? Math.round((assigned / total) * 100) : 0 };
  }, [orderStats.data]);

  const revenueSums = useMemo(() => {
    const pts = revenue.data?.data ?? [];
    const total = pts.reduce((a, p) => a + p.amount, 0);
    const active = pts.filter((p) => p.amount > 0);
    const best = pts.reduce<(typeof pts)[number] | null>((b, p) => (!b || p.amount > b.amount ? p : b), null);
    return { total, avg: active.length ? total / active.length : 0, best };
  }, [revenue.data]);

  const salarySums = useMemo(() => {
    const rows = salary.data ?? [];
    const sum = (list: typeof rows) => list.reduce((a, r) => a + Number(r.total_salary || 0), 0);
    const pendingRows = rows.filter((r) => r.status !== 'PAID');
    return { pending: sum(pendingRows), pendingCount: pendingRows.length };
  }, [salary.data]);

  const v = vehicles.data;
  const ready = Boolean(orderStats.data && revenue.data && orderRows.data && salary.data && v);

  const exportAll = async () => {
    if (!ready || !orderStats.data || !revenue.data || !orderRows.data || !salary.data || !v) return;
    try {
      setExporting(true);
      const statusLabel = (s: string) => STATUS_OPTIONS.find((o) => o.value === s)?.label ?? s;
      const byLabel = new Map<string, { total: number; assigned: number; amount: number }>();
      orderStats.data.data.forEach((p) => byLabel.set(p.label, { total: p.total, assigned: p.assigned, amount: 0 }));
      revenue.data.data.forEach((p) => byLabel.set(p.label, { ...(byLabel.get(p.label) ?? { total: 0, assigned: 0 }), amount: p.amount }));
      const sal = salary.data;
      const salaryTotal = sal.reduce((a, r) => a + Number(r.total_salary || 0), 0);

      await downloadExcel(excelFileName(`bao-cao-tong-quan_${label}`), [
        {
          name: 'Tổng quan',
          title: 'Báo cáo tổng quan',
          subtitle: `${label} • lương: tháng ${salaryMonth}/${salaryYear}`,
          columns: [
            { header: 'Chỉ tiêu', width: 36, value: (r: [string, string | number]) => r[0] },
            { header: 'Giá trị', width: 24, numFmt: '#,##0', value: (r: [string, string | number]) => r[1] },
          ],
          rows: [
            ['Tổng số xe', v.total],
            ...Object.entries(v.byStatus).map(([k, n]): [string, number] => [`  Xe ${VEHICLE_STATUS[k]?.label.toLowerCase() ?? k}`, n]),
            [`Tổng đơn (${label})`, orderSums.total],
            ['Đơn đã phân công', orderSums.assigned],
            ['Đơn chưa phân công', orderSums.pending],
            ['Tỷ lệ phân công (%)', orderSums.rate],
            ['Tiền đã thu (VND)', revenueSums.total],
            [`Tổng lương tháng ${salaryMonth}/${salaryYear} (VND)`, salaryTotal],
            ['Lương chưa thanh toán (VND)', salarySums.pending],
          ] as [string, string | number][],
        },
        {
          name: 'Thống kê theo kỳ',
          title: `Đơn hàng và tiền đã thu ${unitText(period)}`,
          subtitle: label,
          columns: [
            { header: 'Mốc', width: 12, value: (r: [string, { total: number; assigned: number; amount: number }]) => r[0] },
            { header: 'Tổng đơn', width: 14, numFmt: '#,##0', value: (r: [string, { total: number }]) => r[1].total },
            { header: 'Đã phân công', width: 16, numFmt: '#,##0', value: (r: [string, { assigned: number }]) => r[1].assigned },
            { header: 'Tiền đã thu (VND)', width: 20, numFmt: '#,##0', value: (r: [string, { amount: number }]) => r[1].amount },
          ],
          rows: [...byLabel.entries()],
          totals: ['Tổng cộng', orderSums.total, orderSums.assigned, revenueSums.total],
        },
        {
          name: 'Đơn hàng',
          title: 'Danh sách đơn hàng',
          subtitle: `${label} • ${orderRows.data.length} đơn`,
          rows: orderRows.data,
          columns: [
            { header: 'Mã đơn', width: 38, value: (r) => r.order_id },
            { header: 'Ngày tạo', width: 18, numFmt: 'dd/mm/yyyy hh:mm', value: (r) => (r.created_at ? new Date(r.created_at) : null) },
            { header: 'Điểm đi', width: 45, value: (r) => r.start_point },
            { header: 'Điểm đến', width: 45, value: (r) => r.end_point },
            { header: 'Tài xế', width: 22, value: (r) => r.driver_fullname },
            { header: 'Biển số xe', width: 14, value: (r) => r.vehicle_plate },
            { header: 'Người nhận', width: 24, value: (r) => r.receiver_title },
            { header: 'SĐT người nhận', width: 16, value: (r) => r.receiver_phone },
            { header: 'Khối lượng (t)', width: 16, numFmt: '#,##0.##', value: (r) => r.weight },
            { header: 'Khoảng cách (km)', width: 17, numFmt: '#,##0.0', value: (r) => r.distance },
            { header: 'Trạng thái', width: 16, value: (r) => statusLabel(r.status_name) },
            { header: 'Tổng tiền (VND)', width: 18, numFmt: '#,##0', value: (r) => r.total_price },
          ],
          totals: ['Tổng cộng', null, null, null, null, null, null, null, null, null, null, orderRows.data.reduce((a, r) => a + r.total_price, 0)],
        },
        {
          name: `Lương ${salaryMonth}-${salaryYear}`,
          title: 'Bảng lương tài xế',
          subtitle: `Tháng ${salaryMonth}/${salaryYear}`,
          rows: sal,
          columns: [
            { header: 'Tài xế', width: 28, value: (r) => r.driver_name },
            { header: 'Chuyến trong tháng', width: 20, numFmt: '#,##0', value: (r) => Number(r.total_trips_month) },
            { header: 'Tổng chuyến', width: 15, numFmt: '#,##0', value: (r) => Number(r.total_trips_all) },
            { header: 'Lương (VND)', width: 18, numFmt: '#,##0', value: (r) => Number(r.total_salary) },
            { header: 'Tình trạng', width: 18, value: (r) => (r.status === 'PAID' ? 'Đã thanh toán' : 'Chờ thanh toán') },
            { header: 'Ngày thanh toán', width: 17, numFmt: 'dd/mm/yyyy', value: (r) => (r.paid_at ? new Date(r.paid_at) : null) },
          ],
          totals: ['Tổng cộng', null, null, salaryTotal, null, null],
        },
      ]);
    } catch {
      notifyError('Lỗi', 'Không thể xuất báo cáo Excel. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tổng quan"
        subtitle="Thống kê xe, đơn hàng, doanh thu và lương tài xế"
        actions={
          <button className="btn btn-brand" onClick={exportAll} disabled={!ready || exporting}>
            {exporting ? <Spinner className="h-4 w-4 !text-white" /> : <FileSpreadsheet className="h-4 w-4" />}
            Xuất báo cáo tổng hợp
          </button>
        }
      />

      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-gray-900">Kỳ thống kê đơn hàng và tiền thu</p>
          <p className="text-xs text-gray-500">Áp dụng cho các chỉ số, biểu đồ và bảng đơn hàng bên dưới</p>
        </div>
        <PeriodControl value={period} onChange={setPeriod} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi label="Tổng số xe" value={v ? v.total : '…'} hint={v ? `${v.byStatus.AVAILABLE ?? 0} sẵn sàng • ${v.byStatus.IN_USE ?? 0} đang chạy` : undefined} href="/admin/vehicles" />
        <Kpi label="Tổng đơn" value={orderStats.data ? orderSums.total.toLocaleString('vi-VN') : '…'} hint={label} href="/admin/orders" />
        <Kpi label="Đã phân công" value={orderStats.data ? orderSums.assigned.toLocaleString('vi-VN') : '…'} hint={orderStats.data ? `${orderSums.rate}% tổng đơn` : undefined} href="/admin/pending-orders" />
        <Kpi label="Tiền đã thu" value={revenue.data ? compactVnd(revenueSums.total) : '…'} hint={revenue.data ? formatCurrency(revenueSums.total) : undefined} />
        <Kpi label="Lương chờ thanh toán" value={salary.data ? compactVnd(salarySums.pending) : '…'} hint={salary.data ? `${salarySums.pendingCount} tài xế • T${salaryMonth}/${salaryYear}` : undefined} href="/admin/salary" />
      </div>

      <OrdersTable rows={orderRows.data} loading={orderRows.loading} error={orderRows.error} periodLabel={label} />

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
                  <ul className="mt-5 space-y-2 border-t border-gray-100 pt-4">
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
                )}
              </>
            )}
          </CardState>
        </Card>

        <Card title="Đơn hàng: tổng số và đã phân công" subtitle={`${label} • ${unitText(period)}`} className="lg:col-span-2">
          <CardState loading={orderStats.loading} error={orderStats.error}>
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Tổng đơn" value={orderSums.total.toLocaleString('vi-VN')} tone="text-brand" />
              <Stat label="Đã phân công" value={orderSums.assigned.toLocaleString('vi-VN')} tone="text-accent-dark" />
              <Stat label="Chưa phân công" value={orderSums.pending.toLocaleString('vi-VN')} tone="text-amber-600" />
              <Stat label="Tỷ lệ phân công" value={`${orderSums.rate}%`} />
            </div>
            <BarChart
              ariaLabel={`Biểu đồ tổng đơn và đơn đã phân công, ${label}`}
              minMax={4}
              series={[
                { name: 'Tổng đơn', color: '#4a148c' },
                { name: 'Đã phân công', color: '#32cd32' },
              ]}
              data={(orderStats.data?.data ?? []).map((p) => ({ label: p.label, values: [p.total, p.assigned] }))}
            />
          </CardState>
        </Card>
      </div>


      <SalaryTable
        rows={salary.data}
        loading={salary.loading}
        error={salary.error}
        month={salaryMonth}
        year={salaryYear}
        onPeriodChange={(m, y) => {
          setSalaryMonth(m);
          setSalaryYear(y);
        }}
      />



      <Card title="Tiền đã thu" subtitle={`${label} • ${unitText(period)}`}>
        <CardState loading={revenue.loading} error={revenue.error}>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat label="Tổng thu" value={formatCurrency(revenueSums.total)} tone="text-accent-dark" />
            <Stat label={`Trung bình ${unitText(period).replace('theo ', 'mỗi ')}`} value={formatCurrency(Math.round(revenueSums.avg))} />
            <Stat label="Cao nhất" value={revenueSums.best && revenueSums.best.amount > 0 ? `${compactVnd(revenueSums.best.amount)} (${revenueSums.best.label})` : '—'} />
          </div>
          <BarChart
            ariaLabel={`Biểu đồ tiền đã thu, ${label}`}
            series={[{ name: 'Tiền đã thu', color: '#9c27b0' }]}
            formatValue={(n) => formatCurrency(n)}
            formatAxis={compactVnd}
            minMax={1_000_000}
            data={(revenue.data?.data ?? []).map((p) => ({ label: p.label, values: [p.amount] }))}
          />
        </CardState>
      </Card>
    </div>
  );
}