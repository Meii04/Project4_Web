'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Map as MapIcon } from 'lucide-react';
import { InfoRow, PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState, Spinner } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiGet, apiSend, errorMessage } from '@/lib/api';
import { formatDateTime, STATUS_IDS } from '@/lib/format';
import type { OrderDetail } from '@/lib/types';
import { OrderStatusBadge } from './OrderRow';

/**
 * - `driver`: tài xế/khách ở app người dùng — bắt đầu chuyến (assigned → in_transit) hoặc huỷ.
 * - `admin`: quản trị — hoàn tất đơn (in_transit → completed) hoặc huỷ.
 */
export function OrderDetailView({
  orderId,
  mode,
  backHref,
  mapHref,
}: {
  orderId: string;
  mode: 'driver' | 'admin';
  backHref: string;
  mapHref: string;
}) {
  const { confirm, success, error: notifyError } = useFeedback();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<{ order?: OrderDetail }>(`/get-order-detail/${orderId}`);
      if (!data?.order) throw new Error('Không tìm thấy đơn hàng');
      setOrder(data.order);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải chi tiết đơn hàng'));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (statusId: string) => {
    try {
      setUpdating(true);
      await apiSend('/update-order-status', 'PUT', { order_id: orderId, order_status_id: statusId });
      success('Thành công', 'Đã cập nhật trạng thái đơn hàng');
      await load();
    } catch (err) {
      notifyError('Lỗi', errorMessage(err, 'Không thể cập nhật trạng thái đơn hàng'));
    } finally {
      setUpdating(false);
    }
  };

  const handlePrimary = async () => {
    const isDriver = mode === 'driver';
    const ok = await confirm({
      title: 'Xác nhận',
      message: isDriver ? 'Xác nhận bắt đầu chuyến?' : 'Xác nhận hoàn tất đơn hàng?',
      confirmText: isDriver ? 'Bắt đầu' : 'Hoàn tất',
    });
    if (ok) await updateStatus(isDriver ? STATUS_IDS.in_transit : STATUS_IDS.completed);
  };

  const handleCancel = async () => {
    const ok = await confirm({
      title: 'Xác nhận',
      message: 'Xác nhận hủy đơn hàng?',
      confirmText: 'Hủy đơn',
      cancelText: 'Không',
      destructive: true,
    });
    if (ok) await updateStatus(STATUS_IDS.cancelled);
  };

  if (loading && !order) return <LoadingState />;
  if (error || !order) return <ErrorState message={error ?? 'Không có dữ liệu đơn hàng'} onRetry={load} showBack />;

  const status = order.status_name;
  const finished = status === 'completed' || status === 'cancelled';
  const showButtons = mode === 'driver' ? !finished && status !== 'in_transit' : !finished;
  const primaryEnabled = mode === 'driver' ? status === 'assigned' : status === 'in_transit';

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Chi tiết đơn hàng" backHref={backHref} />

      <div className="space-y-4">
        <section className="card">
          <InfoRow label="SĐT người đặt" value={order.phone} />
          <InfoRow label="Trạng thái" value={<OrderStatusBadge status={status} />} />
          <InfoRow label="Ngày tạo" value={formatDateTime(order.created_at)} />
        </section>

        <section className="card">
          <InfoRow label="Người nhận" value={order.receiver_title || '—'} />
          <InfoRow
            label="SĐT người nhận"
            value={
              order.receiver_phone ? (
                <a href={`tel:${order.receiver_phone}`} className="text-brand hover:underline">
                  {order.receiver_phone}
                </a>
              ) : (
                '—'
              )
            }
          />
        </section>

        <section className="card">
          <InfoRow label="Điểm đi" value={order.start_point} />
          <InfoRow label="Điểm đến" value={order.end_point} />
          <InfoRow label="Khoảng cách" value={`${order.distance} km`} />
          <InfoRow label="Khối lượng" value={order.weight} />
          <InfoRow label="Thời gian dự kiến" value={`${order.estimated_time?.hours ?? 0}h ${order.estimated_time?.minutes ?? 0}m`} />
        </section>

        <section className="card">
          <InfoRow
            label="Đặt cọc"
            value={order.deposit_amount == null ? '—' : `${Number(order.deposit_amount).toLocaleString('vi-VN')} đ`}
          />
          <InfoRow label="Tổng tiền" value={`${Number(order.total_price).toLocaleString('vi-VN')} đ`} />
        </section>

        <Link href={mapHref} className="btn btn-brand w-full py-3.5">
          <MapIcon className="h-5 w-5" /> Xem tuyến đường trên bản đồ
        </Link>

        {showButtons ? (
          <div className="flex gap-3">
            <button
              className="btn btn-primary flex-1 py-3.5"
              onClick={handlePrimary}
              disabled={!primaryEnabled || updating}
            >
              {updating ? <Spinner className="h-5 w-5 !text-white" /> : mode === 'driver' ? 'Bắt đầu' : 'Hoàn tất'}
            </button>
            <button className="btn btn-danger flex-1 py-3.5" onClick={handleCancel} disabled={updating}>
              {updating ? <Spinner className="h-5 w-5 !text-white" /> : mode === 'driver' ? 'Hủy chuyến' : 'Hủy đơn'}
            </button>
          </div>
        ) : (
          <p className="rounded-2xl bg-gray-100 py-4 text-center font-semibold text-gray-600">
            {status === 'completed'
              ? '✓ Đơn hàng đã hoàn tất'
              : status === 'cancelled'
                ? '✕ Đơn hàng đã bị hủy'
                : '🚚 Đơn hàng đang được vận chuyển'}
          </p>
        )}
      </div>
    </div>
  );
}
