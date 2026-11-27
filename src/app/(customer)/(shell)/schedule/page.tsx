'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { OrderRow } from '@/components/shared/OrderRow';
import { PageHeader } from '@/components/ui/misc';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useCustomerAuth } from '@/context/CustomerAuthContext';
import { useCustomerProfile } from '@/context/CustomerProfileContext';
import { apiGet, errorMessage } from '@/lib/api';
import { STATUS_OPTIONS } from '@/lib/format';
import type { Order } from '@/lib/types';

export default function SchedulePage() {
  const { userId } = useCustomerAuth();
  const { user, isLoading: profileLoading, error: profileError, reload } = useCustomerProfile();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');

  const isDriver = user?.role === 'DRIVER' && Boolean(user.driver_id);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      setError(null);
      const endpoint = isDriver
        ? `/get-assigned-order-by-driverid?driver_id=${user.driver_id}`
        : `/get-order-by-userid?user_id=${user.user_id ?? userId}`;
      const data = await apiGet<{ orders?: Order[]; order?: Order[] }>(endpoint);
      setOrders(data.orders || data.order || []);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải danh sách đơn hàng'));
    } finally {
      setLoading(false);
    }
  }, [user, isDriver, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const statusId = STATUS_OPTIONS.find((o) => o.value === status)?.id ?? null;
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusId && o.status_id !== statusId) return false;
      if (!q) return true;
      return [o.start_point, o.end_point, o.driver_fullname, o.vehicle_plate].some((f) => f?.toLowerCase().includes(q));
    });
  }, [orders, status, query]);

  if (profileLoading && !user) return <LoadingState text="Đang tải lịch trình..." />;
  if (profileError && !user) return <ErrorState message={profileError} onRetry={reload} />;

  return (
    <div>
      <PageHeader
        title={isDriver ? 'Đơn hàng được giao' : 'Lịch trình của tôi'}
        subtitle={isDriver ? 'Các đơn hàng được phân công' : 'Quản lý các đơn hàng của bạn'}
        actions={
          <button className="btn btn-outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Làm mới
          </button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]">
        <SearchInput
          value={query}
          onChange={setQuery}
          onClear={() => setQuery('')}
          placeholder="Tìm theo tuyến đường, tài xế, xe..."
        />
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

      {loading && orders.length === 0 ? (
        <LoadingState text="Đang tải lịch trình..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <p className="mb-2 text-sm text-gray-500">{filtered.length} đơn hàng</p>
          {filtered.length === 0 ? (
            <EmptyState text="Không có đơn hàng nào" />
          ) : (
            <ul className="space-y-3">
              {filtered.map((o) => (
                <li key={o.order_id}>
                  <OrderRow order={o} href={`/order/${o.order_id}`} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
