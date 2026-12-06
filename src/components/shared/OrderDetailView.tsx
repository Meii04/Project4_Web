'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { History, Map as MapIcon } from 'lucide-react';
import { InfoRow, PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState, Spinner } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiFetch, apiGet, errorMessage } from '@/lib/api';
import { formatDateTime, STATUS_IDS } from '@/lib/format';
import type { OrderDetail } from '@/lib/types';
import { OrderStatusBadge } from './OrderRow';
import { OrderStatusHistoryModal } from './OrderStatusHistoryModal';

/**
 * - `driver`: khách/tài xế ở khu vực người dùng — tài xế bắt đầu chuyến (assigned → in_transit).
 * - `admin`: quản trị — hoàn tất đơn (in_transit → completed).
 *
 * Hủy đơn (cả hai chế độ): CHỈ khi đơn còn "pending" tức chưa phân công tài xế. Phí hủy bằng tiền đặt cọc.
 * Server cũng chặn quy tắc này (trigger guard_order_cancel), giao diện chỉ ẩn nút cho đúng ngữ cảnh.
 */
export function OrderDetailView({
  orderId,
  mode,
  backHref,
  mapHref,
  canStart = true,
}: {
  orderId: string;
  mode: 'driver' | 'admin';
  backHref: string;
  mapHref: string;
  /** Chế độ `driver`: chỉ tài xế mới được bắt đầu chuyến, khách hàng thì không. */
  canStart?: boolean;
}) {
  const { confirm, success, error: notifyError } = useFeedback();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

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

  const updateStatus = async (statusId: string, successMessage = 'Đã cập nhật trạng thái đơn hàng') => {
    try {
      setUpdating(true);
      // apiFetch (không ném lỗi theo mã HTTP) để đọc được thông báo lỗi chi tiết từ server
      const response = await apiFetch('/update-order-status', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: orderId, order_status_id: statusId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || data.message || `Server trả về lỗi ${response.status}`);
      success('Thành công', successMessage);
      await load();
    } catch (err) {
      notifyError('Không thể cập nhật trạng thái', errorMessage(err, 'Vui lòng thử lại.'));
      await load(); // trạng thái có thể đã đổi (vd: vừa được phân công tài xế)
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
    const deposit = Number(order?.deposit_amount ?? 0) || 0;
    const feeText =
      deposit > 0
        ? `Phí hủy đơn bằng tiền đặt cọc: ${deposit.toLocaleString('vi-VN')} đ. Số tiền này sẽ không được hoàn lại.`
        : 'Đơn chưa có tiền đặt cọc nên không mất phí hủy.';
    const ok = await confirm({
      title: 'Xác nhận hủy đơn',
      message: `${feeText}\nBạn có chắc chắn muốn hủy đơn hàng này?`,
      confirmText: 'Hủy đơn',
      cancelText: 'Không',
      destructive: true,
    });
    if (ok) {
      await updateStatus(
        STATUS_IDS.cancelled,
        deposit > 0
          ? `Đã hủy đơn. Phí hủy bằng tiền đặt cọc: ${deposit.toLocaleString('vi-VN')} đ`
          : 'Đã hủy đơn. Không mất phí hủy.',
      );
    }
  };

  if (loading && !order) return <LoadingState />;
  if (error || !order) return <ErrorState message={error ?? 'Không có dữ liệu đơn hàng'} onRetry={load} showBack />;

  const status = order.status_name;
  const finished = status === 'completed' || status === 'cancelled';
  const canCancel = status === 'pending'; // chưa phân công tài xế
  const canStartTrip = mode === 'driver' && canStart && status === 'assigned';
  const canComplete = mode === 'admin' && status === 'in_transit';
  const hasPrimary = canStartTrip || canComplete;
  const deposit = Number(order.deposit_amount ?? 0) || 0;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Chi tiết đơn hàng"
        backHref={backHref}
        actions={
          <button className="btn btn-outline" onClick={() => setHistoryOpen(true)}>
            <History className="h-4 w-4" /> Lịch sử trạng thái
          </button>
        }
      />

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
          {(canCancel || status === 'cancelled') && (
            <InfoRow
              label={status === 'cancelled' ? 'Phí hủy (bằng tiền đặt cọc)' : 'Phí hủy nếu hủy đơn (= tiền đặt cọc)'}
              value={<span className={deposit > 0 ? 'text-red-600' : undefined}>{`${deposit.toLocaleString('vi-VN')} đ`}</span>}
            />
          )}
          <InfoRow label="Tổng tiền" value={`${Number(order.total_price).toLocaleString('vi-VN')} đ`} />
        </section>

        <Link href={mapHref} className="btn btn-brand w-full py-3.5">
          <MapIcon className="h-5 w-5" /> Xem tuyến đường trên bản đồ
        </Link>

        {finished ? (
          <p className="rounded-2xl bg-gray-100 py-4 text-center font-semibold text-gray-600">
            {status === 'completed' ? '✓ Đơn hàng đã hoàn tất' : '✕ Đơn hàng đã bị hủy'}
          </p>
        ) : (
          <>
            {(hasPrimary || canCancel) && (
              <div className="flex gap-3">
                {hasPrimary && (
                  <button className="btn btn-primary flex-1 py-3.5" onClick={handlePrimary} disabled={updating}>
                    {updating ? <Spinner className="h-5 w-5 !text-white" /> : canStartTrip ? 'Bắt đầu' : 'Hoàn tất'}
                  </button>
                )}
                {canCancel && (
                  <button className="btn btn-danger flex-1 py-3.5" onClick={handleCancel} disabled={updating}>
                    {updating ? <Spinner className="h-5 w-5 !text-white" /> : 'Hủy đơn'}
                  </button>
                )}
              </div>
            )}
            {!canCancel && (
              <p className="rounded-2xl bg-gray-100 px-4 py-3 text-center text-sm text-gray-600">
                {status === 'in_transit' ? '🚚 Đơn hàng đang được vận chuyển. ' : ''}
                Đơn đã được phân công tài xế nên không thể hủy.
              </p>
            )}
          </>
        )}
      </div>

      <OrderStatusHistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} orderId={orderId} />
    </div>
  );
}
