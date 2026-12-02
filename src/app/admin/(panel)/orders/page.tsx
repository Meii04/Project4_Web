'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Map as MapIcon } from 'lucide-react';
import { PeriodControl, periodText, useLoad } from '@/components/admin/DashboardUI';
import { OrdersTable } from '@/components/admin/OrdersTable';
import { PageHeader } from '@/components/ui/misc';
import { currentPeriod, fetchOrderRows, type Period } from '@/lib/dashboardApi';

export default function AdminOrdersPage() {
  // Trang danh sách mặc định xem toàn bộ đơn; đổi sang Tháng/Năm để lọc theo ngày tạo.
  const [period, setPeriod] = useState<Period>({ ...currentPeriod(), mode: 'all' });
  const rows = useLoad(() => fetchOrderRows(period), [period.mode, period.month, period.year]);

  return (
    <div className="w-full space-y-4">
      <PageHeader
        title="Danh sách đơn hàng"
        subtitle="Tất cả đơn hàng kèm tài xế, tuyến đường và tổng tiền"
        actions={
          <Link href="/admin/map/routes" className="btn btn-brand">
            <MapIcon className="h-4 w-4" /> Xem tất cả tuyến đường
          </Link>
        }
      />

      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-gray-900">Lọc theo ngày tạo đơn</p>
          <p className="text-xs text-gray-500">{periodText(period)}</p>
        </div>
        <PeriodControl value={period} onChange={setPeriod} />
      </div>

      <OrdersTable rows={rows.data} loading={rows.loading} error={rows.error} periodLabel={periodText(period)} />
    </div>
  );
}