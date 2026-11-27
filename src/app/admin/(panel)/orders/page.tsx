'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Map as MapIcon } from 'lucide-react';
import { OrderRow } from '@/components/shared/OrderRow';
import { PageHeader } from '@/components/ui/misc';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { apiGet, errorMessage } from '@/lib/api';
import { STATUS_OPTIONS } from '@/lib/format';
import type { Order } from '@/lib/types';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const statusId = STATUS_OPTIONS.find((o) => o.value === status)?.id;
      const data = await apiGet<{ orders?: Order[]; order?: Order[] }>(
        statusId ? `/get-order-by-status?status_id=${statusId}` : '/get-all-order',
      );
      setOrders(data.orders || data.order || []);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải danh sách đơn hàng'));
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) => [o.start_point, o.end_point, o.driver_fullname, o.vehicle_plate].some((f) => f?.toLowerCase().includes(q)));
  }, [orders, query]);

  return (
    <div>
      <PageHeader
        title="Danh sách đơn hàng"
        actions={
          <Link href="/admin/map/routes" className="btn btn-brand">
            <MapIcon className="h-4 w-4" /> Xem tất cả tuyến đường
          </Link>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]">
        <SearchInput value={query} onChange={setQuery} onClear={() => setQuery('')} placeholder="Tìm theo tuyến đường, tài xế, xe..." />
        <label className="flex items-center gap-2 text-sm font-medium text-gray-600">
          <span className="shrink-0">Trạng thái:</span>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <LoadingState text="Đang tải đơn hàng..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState text="Không có đơn hàng nào" />
      ) : (
        <ul className="space-y-3">
          {filtered.map((o) => (
            <li key={o.order_id}>
              <OrderRow order={o} href={`/admin/orders/${o.order_id}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
