'use client';

import { useCallback, useEffect, useState } from 'react';
import { OrderRow } from '@/components/shared/OrderRow';
import { PageHeader } from '@/components/ui/misc';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { usePendingOrders } from '@/context/PendingOrdersContext';
import { apiGet, errorMessage } from '@/lib/api';
import { STATUS_IDS } from '@/lib/format';
import type { Order } from '@/lib/types';

export default function PendingOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { version } = usePendingOrders();

  const load = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError(null);
      const data = await apiGet<{ orders?: Order[]; order?: Order[] }>(`/get-order-by-status?status_id=${STATUS_IDS.pending}`);
      setOrders(data.order || data.orders || []);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải đơn hàng đang chờ'));
    } finally {
      setLoading(false);
    }
  }, []);

  // Tải lần đầu, và tải lại (không nhấp nháy) mỗi khi có đơn mới hoặc đơn vừa được phân công
  useEffect(() => {
    void load(version > 1);
  }, [load, version]);

  return (
    <div>
      <PageHeader title="Đơn chờ phân công" subtitle="Chọn đơn để gán xe" />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : orders.length === 0 ? (
        <EmptyState text="Không có đơn nào đang chờ phân công" />
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.order_id}>
              <OrderRow order={o} href={`/admin/pending-orders/${o.order_id}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
