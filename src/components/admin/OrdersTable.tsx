'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileSpreadsheet } from 'lucide-react';
import { OrderStatusBadge } from '@/components/shared/OrderRow';
import { SearchInput } from '@/components/ui/SearchInput';
import { Spinner } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import type { OrderTableRow } from '@/lib/dashboardApi';
import { downloadExcel, excelFileName } from '@/lib/exportExcel'
import { formatCurrency, formatDateTime, STATUS_OPTIONS } from '@/lib/format';
import { Card, CardState } from './DashboardUI';
import { DataTable, type Column } from './DataTable';

export function OrdersTable({
  rows,
  loading,
  error,
  periodLabel,
}: {
  rows: OrderTableRow[] | null;
  loading: boolean;
  error: string | null;
  periodLabel: string;
}) {
  const router = useRouter();
  const { error: notifyError } = useFeedback();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [exporting, setExporting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (status !== 'all' && r.status_name !== status) return false;
      if (!q) return true;
      return [r.order_id, r.start_point, r.end_point, r.driver_fullname, r.vehicle_plate, r.receiver_title, r.receiver_phone].some((f) => f.toLowerCase().includes(q));
    });
  }, [rows, query, status]);

  const totals = useMemo(
    () => ({
      price: filtered.reduce((a, r) => a + r.total_price, 0),
      weight: filtered.reduce((a, r) => a + r.weight, 0),
      distance: filtered.reduce((a, r) => a + r.distance, 0),
    }),
    [filtered],
  );

  const columns: Column<OrderTableRow>[] = [
    {
      key: 'created_at',
      header: 'Ngày tạo',
      sortValue: (r) => (r.created_at ? new Date(r.created_at).getTime() : 0),
      render: (r) => <span className="whitespace-nowrap text-gray-600">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: 'order_id',
      header: 'Mã đơn',
      sortValue: (r) => r.order_id,
      render: (r) => (
        <Link href={`/admin/orders/${r.order_id}`} title={r.order_id} className="font-mono text-xs font-semibold text-brand hover:underline" onClick={(e) => e.stopPropagation()}>
          #{r.order_id.slice(0, 8)}
        </Link>
      ),
    },
    {
      key: 'route',
      header: 'Tuyến đường',
      sortValue: (r) => r.start_point,
      className: 'max-w-xs',
      render: (r) => (
        <div className="space-y-0.5">
          <p className="line-clamp-1" title={r.start_point}>
            <span className="text-gray-400">Đi: </span>
            {r.start_point || '—'}
          </p>
          <p className="line-clamp-1" title={r.end_point}>
            <span className="text-gray-400">Đến: </span>
            {r.end_point || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'driver',
      header: 'Tài xế / Xe',
      sortValue: (r) => r.driver_fullname,
      render: (r) => (
        <div>
          <p className="font-medium">{r.driver_fullname || <span className="text-gray-400">Chưa phân công</span>}</p>
          {r.vehicle_plate && <p className="text-xs text-gray-500">{r.vehicle_plate}</p>}
        </div>
      ),
    },
    {
      key: 'receiver',
      header: 'Người nhận',
      sortValue: (r) => r.receiver_title,
      render: (r) =>
        r.receiver_title || r.receiver_phone ? (
          <div>
            <p className="font-medium">{r.receiver_title || '—'}</p>
            {r.receiver_phone && <p className="text-xs text-gray-500">{r.receiver_phone}</p>}
          </div>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    { key: 'weight', header: 'Khối lượng', align: 'right', sortValue: (r) => r.weight, render: (r) => `${r.weight.toLocaleString('vi-VN')} ton` },
    { key: 'distance', header: 'Khoảng cách', align: 'right', sortValue: (r) => r.distance, render: (r) => `${r.distance.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} km` },
    { key: 'status', header: 'Trạng thái', sortValue: (r) => r.status_name, render: (r) => <OrderStatusBadge status={r.status_name} /> },
    {
      key: 'total_price',
      header: 'Tổng tiền',
      align: 'right',
      sortValue: (r) => r.total_price,
      render: (r) => <span className="whitespace-nowrap font-semibold text-accent-dark">{formatCurrency(r.total_price)}</span>,
    },
  ];

  const statusLabel = (s: string) => STATUS_OPTIONS.find((o) => o.value === s)?.label ?? s;

  const exportExcel = async () => {
    try {
      setExporting(true);
      await downloadExcel(excelFileName(`don-hang_${periodLabel}`), [
        {
          name: 'Đơn hàng',
          title: 'Danh sách đơn hàng',
          subtitle: `${periodLabel} • ${filtered.length} đơn`,
          rows: filtered,
          columns: [
            { header: 'Mã đơn', width: 38, value: (r) => r.order_id },
            { header: 'Ngày tạo', width: 18, numFmt: 'dd/mm/yyyy hh:mm', value: (r) => (r.created_at ? new Date(r.created_at) : null) },
            { header: 'Điểm đi', width: 45, value: (r) => r.start_point },
            { header: 'Điểm đến', width: 45, value: (r) => r.end_point },
            { header: 'Tài xế', width: 22, value: (r) => r.driver_fullname },
            { header: 'Biển số xe', width: 14, value: (r) => r.vehicle_plate },
            { header: 'Người nhận', width: 24, value: (r) => r.receiver_title },
            { header: 'SĐT người nhận', width: 16, value: (r) => r.receiver_phone },
            { header: 'Khối lượng (ton)', width: 16, numFmt: '#,##0.##', value: (r) => r.weight },
            { header: 'Khoảng cách (km)', width: 17, numFmt: '#,##0.0', value: (r) => r.distance },
            { header: 'Trạng thái', width: 16, value: (r) => statusLabel(r.status_name) },
            { header: 'Tổng tiền (VND)', width: 18, numFmt: '#,##0', value: (r) => r.total_price },
          ],
          totals: ['Tổng cộng', null, null, null, null, null, null, null, totals.weight, totals.distance, `${filtered.length} đơn`, totals.price],
        },
      ]);
    } catch {
      notifyError('Lỗi', 'Không thể xuất file Excel. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card
      title="Đơn hàng và tiền"
      subtitle={`${periodLabel} • bấm vào dòng để xem chi tiết đơn`}
      actions={
        <button className="btn btn-primary" onClick={exportExcel} disabled={exporting || loading || filtered.length === 0}>
          {exporting ? <Spinner className="h-4 w-4 !text-white" /> : <FileSpreadsheet className="h-4 w-4" />}
          Xuất Excel
        </button>
      }
    >
      <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_220px]">
        <SearchInput value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder="Tìm mã đơn, tuyến đường, tài xế, người nhận, biển số..." />
        <select aria-label="Lọc trạng thái" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <CardState loading={loading} error={error}>
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(r) => r.order_id}
          minWidth={1400}
          onRowClick={(r) => router.push(`/admin/orders/${r.order_id}`)}
          defaultSort={{ key: 'created_at', dir: 'desc' }}
          emptyText={`Không có đơn hàng nào trong ${periodLabel.toLowerCase()}`}
          footer={
            <tr>
              <td colSpan={5} className="px-3 py-3">
                Tổng cộng ({filtered.length} đơn)
              </td>
              <td className="px-3 py-3 text-right">{totals.weight.toLocaleString('vi-VN')} t</td>
              <td className="px-3 py-3 text-right">{totals.distance.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} km</td>
              <td />
              <td className="whitespace-nowrap px-3 py-3 text-right text-accent-dark">{formatCurrency(totals.price)}</td>
            </tr>
          }
        />
      </CardState>
    </Card>
  );
}