'use client';

import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/states';
import { apiGet, errorMessage } from '@/lib/api';
import { formatDateTime, STATUS_OPTIONS } from '@/lib/format';
import type { OrderStatusHistoryEntry } from '@/lib/types';
import { OrderStatusBadge } from './OrderRow';

const statusLabel = (s: string) => STATUS_OPTIONS.find((o) => o.value === s)?.label ?? s;

/** Hộp hiển thị lịch sử cập nhật trạng thái của một đơn hàng (mới nhất ở trên cùng). */
export function OrderStatusHistoryModal({
  open,
  onClose,
  orderId,
}: {
  open: boolean;
  onClose: () => void;
  orderId: string;
}) {
  const [items, setItems] = useState<OrderStatusHistoryEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiGet<{ history?: OrderStatusHistoryEntry[] }>(`/get-order-status-history/${orderId}`)
      .then((data) => !cancelled && setItems(data.history ?? []))
      .catch((err) => !cancelled && setError(errorMessage(err, 'Không thể tải lịch sử trạng thái')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, orderId, attempt]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Lịch sử cập nhật trạng thái"
      footer={
        <button className="btn btn-secondary" onClick={onClose}>
          Đóng
        </button>
      }
    >
      {loading ? (
        <div className="flex justify-center py-10" role="status">
          <Spinner className="h-7 w-7" />
        </div>
      ) : error ? (
        <div className="py-8 text-center">
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
          <button className="btn btn-primary mt-3" onClick={() => setAttempt((n) => n + 1)}>
            Thử lại
          </button>
        </div>
      ) : !items || items.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-500">Chưa có lịch sử cập nhật trạng thái.</p>
      ) : (
        <ol className="relative ml-2 space-y-5 border-l-2 border-gray-200 pl-6" aria-label="Các lần cập nhật trạng thái">
          {items.map((item, index) => {
            const fee = item.cancel_fee === null || item.cancel_fee === undefined ? null : Number(item.cancel_fee);
            const showFee = item.to_status_name === 'cancelled' && fee !== null && !Number.isNaN(fee);
            return (
              <li key={item.history_id} className="relative">
                <span
                  className={`absolute -left-[33px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${index === 0 ? 'bg-accent' : 'bg-gray-300'}`}
                  aria-hidden
                />
                <div className="flex flex-wrap items-center gap-2">
                  <OrderStatusBadge status={item.to_status_name} />
                  {item.from_status_name && (
                    <span className="text-xs text-gray-500">từ {statusLabel(item.from_status_name)}</span>
                  )}
                  {index === 0 && (
                    <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold text-green-700">Hiện tại</span>
                  )}
                </div>
                <p className="mt-1 text-sm text-gray-600">{formatDateTime(item.changed_at)}</p>
                {showFee ? (
                  <p className="mt-1 text-sm font-medium text-red-600">
                    Phí hủy: {fee!.toLocaleString('vi-VN')} đ{' '}
                    <span className="font-normal text-gray-500">(bằng tiền đặt cọc)</span>
                  </p>
                ) : (
                  item.note && <p className="mt-1 text-sm text-gray-500">{item.note}</p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Modal>
  );
}
