'use client';

import { useMemo, useState } from 'react';
import { SalaryTable } from '@/components/admin/SalaryTable';
import { Stat, useLoad } from '@/components/admin/DashboardUI';
import { PageHeader } from '@/components/ui/misc';
import { fetchDriverSalary } from '@/lib/dashboardApi';
import { formatCurrency } from '@/lib/format';

export default function SalaryPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const salary = useLoad(() => fetchDriverSalary(month, year), [month, year]);

  const sums = useMemo(() => {
    const rows = salary.data ?? [];
    const sum = (list: typeof rows) => list.reduce((a, r) => a + Number(r.total_salary || 0), 0);
    const paid = rows.filter((r) => r.status === 'PAID');
    const pending = rows.filter((r) => r.status !== 'PAID');
    const total = sum(rows);
    return {
      total,
      paid: sum(paid),
      pending: sum(pending),
      paidCount: paid.length,
      pendingCount: pending.length,
      pct: total ? Math.round((sum(paid) / total) * 100) : 0,
    };
  }, [salary.data]);

  return (
    <div className="space-y-4">
      <PageHeader title="Thông tin lương" subtitle={`Bảng lương tài xế tháng ${month}/${year}`} />

      {salary.data && salary.data.length > 0 && (
        <div className="card">
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Tổng lương" value={formatCurrency(sums.total)} />
            <Stat label={`Đã thanh toán (${sums.paidCount})`} value={formatCurrency(sums.paid)} tone="text-green-600" />
            <Stat label={`Chờ thanh toán (${sums.pendingCount})`} value={formatCurrency(sums.pending)} tone="text-red-600" />
          </div>
          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs text-gray-500">
              <span>Tiến độ thanh toán</span>
              <span className="font-semibold text-gray-700">{sums.pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-gray-100" role="progressbar" aria-valuenow={sums.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-accent" style={{ width: `${sums.pct}%` }} />
            </div>
          </div>
        </div>
      )}

      <SalaryTable
        rows={salary.data}
        loading={salary.loading}
        error={salary.error}
        month={month}
        year={year}
        onPeriodChange={(m, y) => {
          setMonth(m);
          setYear(y);
        }}
      />
    </div>
  );
}