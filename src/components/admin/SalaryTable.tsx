'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileSpreadsheet } from 'lucide-react';
import { SearchInput } from '@/components/ui/SearchInput';
import { Spinner } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import type { SalaryRow } from '@/lib/dashboardApi';
import { downloadExcel, excelFileName } from '@/lib/exportExcel';
import { formatCurrency, formatDate } from '@/lib/format';
import { Card, CardState, MonthYearSelect } from './DashboardUI';
import { DataTable, type Column } from './DataTable';

const STATUS: Record<string, { text: string; cls: string }> = {
  PAID: { text: 'Đã thanh toán', cls: 'bg-green-100 text-green-700' },
  PENDING: { text: 'Chờ thanh toán', cls: 'bg-red-100 text-red-600' },
};
const statusOf = (s: string) => STATUS[s] ?? { text: s, cls: 'bg-gray-100 text-gray-600' };

export function SalaryTable({
  rows,
  loading,
  error,
  month,
  year,
  onPeriodChange,
}: {
  rows: SalaryRow[] | null;
  loading: boolean;
  error: string | null;
  month: number;
  year: number;
  onPeriodChange: (month: number, year: number) => void;
}) {
  const router = useRouter();
  const { error: notifyError } = useFeedback();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [exporting, setExporting] = useState(false);
  const periodLabel = `Tháng ${month}/${year}`;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (status === 'PAID' && r.status !== 'PAID') return false;
      if (status === 'PENDING' && r.status === 'PAID') return false;
      return !q || r.driver_name.toLowerCase().includes(q);
    });
  }, [rows, query, status]);

  const totals = useMemo(() => {
    const salary = (list: SalaryRow[]) => list.reduce((a, r) => a + Number(r.total_salary || 0), 0);
    const paid = filtered.filter((r) => r.status === 'PAID');
    return {
      salary: salary(filtered),
      paid: salary(paid),
      pending: salary(filtered.filter((r) => r.status !== 'PAID')),
      paidCount: paid.length,
      tripsMonth: filtered.reduce((a, r) => a + Number(r.total_trips_month || 0), 0),
      tripsAll: filtered.reduce((a, r) => a + Number(r.total_trips_all || 0), 0),
    };
  }, [filtered]);

  const columns: Column<SalaryRow>[] = [
    {
      key: 'driver_name',
      header: 'Tài xế',
      sortValue: (r) => r.driver_name,
      render: (r) => (
        <Link href={`/admin/salary/${r.driver_id}`} className="font-medium text-brand hover:underline" onClick={(e) => e.stopPropagation()}>
          {r.driver_name}
        </Link>
      ),
    },
    { key: 'trips_month', header: 'Chuyến trong tháng', align: 'right', sortValue: (r) => Number(r.total_trips_month), render: (r) => r.total_trips_month },
    { key: 'trips_all', header: 'Tổng chuyến', align: 'right', sortValue: (r) => Number(r.total_trips_all), render: (r) => <span className="text-gray-500">{r.total_trips_all}</span> },
    {
      key: 'salary',
      header: 'Lương',
      align: 'right',
      sortValue: (r) => Number(r.total_salary),
      render: (r) => <span className="whitespace-nowrap font-semibold text-accent-dark">{formatCurrency(r.total_salary)}</span>,
    },
    {
      key: 'status',
      header: 'Tình trạng',
      sortValue: (r) => r.status,
      render: (r) => <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${statusOf(r.status).cls}`}>{statusOf(r.status).text}</span>,
    },
    { key: 'paid_at', header: 'Ngày thanh toán', sortValue: (r) => (r.paid_at ? new Date(r.paid_at).getTime() : 0), render: (r) => <span className="text-gray-500">{r.paid_at ? formatDate(r.paid_at) : '—'}</span> },
  ];

  const exportExcel = async () => {
    try {
      setExporting(true);
      await downloadExcel(excelFileName(`luong-tai-xe_${month}-${year}`), [
        {
          name: `Lương ${month}-${year}`,
          title: 'Bảng lương tài xế',
          subtitle: `${periodLabel} • ${filtered.length} tài xế • Đã thanh toán ${totals.paidCount}/${filtered.length}`,
          rows: filtered,
          columns: [
            { header: 'Tài xế', width: 28, value: (r) => r.driver_name },
            { header: 'Chuyến trong tháng', width: 20, numFmt: '#,##0', value: (r) => Number(r.total_trips_month) },
            { header: 'Tổng chuyến', width: 15, numFmt: '#,##0', value: (r) => Number(r.total_trips_all) },
            { header: 'Lương (VND)', width: 18, numFmt: '#,##0', value: (r) => Number(r.total_salary) },
            { header: 'Tình trạng', width: 18, value: (r) => statusOf(r.status).text },
            { header: 'Ngày thanh toán', width: 17, numFmt: 'dd/mm/yyyy', value: (r) => (r.paid_at ? new Date(r.paid_at) : null) },
          ],
          totals: ['Tổng cộng', totals.tripsMonth, totals.tripsAll, totals.salary, `${totals.paidCount}/${filtered.length} đã trả`, null],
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
      title="Tài xế và lương"
      subtitle={`${periodLabel} • bấm vào dòng để xem chi tiết tài xế`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <MonthYearSelect month={month} year={year} onChange={onPeriodChange} />
          <button className="btn btn-primary" onClick={exportExcel} disabled={exporting || loading || filtered.length === 0}>
            {exporting ? <Spinner className="h-4 w-4 !text-white" /> : <FileSpreadsheet className="h-4 w-4" />}
            Xuất Excel
          </button>
        </div>
      }
    >
      <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_220px]">
        <SearchInput value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder="Tìm theo tên tài xế..." />
        <select aria-label="Lọc tình trạng lương" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">Tất cả tình trạng</option>
          <option value="PAID">Đã thanh toán</option>
          <option value="PENDING">Chờ thanh toán</option>
        </select>
      </div>

      <CardState loading={loading} error={error}>
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(r) => r.salary_id}
          onRowClick={(r) => router.push(`/admin/salary/${r.driver_id}`)}
          defaultSort={{ key: 'salary', dir: 'desc' }}
          emptyText={`Chưa có dữ liệu lương ${periodLabel.toLowerCase()}`}
          minWidth={720}
          footer={
            <tr>
              <td className="px-3 py-3">Tổng cộng ({filtered.length} tài xế)</td>
              <td className="px-3 py-3 text-right">{totals.tripsMonth.toLocaleString('vi-VN')}</td>
              <td className="px-3 py-3 text-right">{totals.tripsAll.toLocaleString('vi-VN')}</td>
              <td className="whitespace-nowrap px-3 py-3 text-right text-accent-dark">{formatCurrency(totals.salary)}</td>
              <td className="px-3 py-3 text-xs font-medium">{totals.paidCount}/{filtered.length} đã trả</td>
              <td />
            </tr>
          }
        />
      </CardState>
    </Card>
  );
}