'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Check, Map as MapIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { InfoRow, PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiGet, apiSend, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { OrderDetail } from '@/lib/types';

type VehicleOption = {
  vehicle_id: string;
  plate_number: string;
  vehicle_type: string;
  capacity: string;
  driver_full_name: string;
};

export default function PendingOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAdminAuth();
  const { success, error: notifyError } = useFeedback();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [selected, setSelected] = useState<VehicleOption | null>(null);
  const [assigning, setAssigning] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<{ order?: OrderDetail }>(`/get-order-detail/${id}`);
      if (!data.order) throw new Error('Không tìm thấy đơn hàng');
      setOrder(data.order);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải chi tiết đơn hàng'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const openSelector = async () => {
    if (!order?.weight) return notifyError('Lỗi', 'Không có thông tin khối lượng đơn hàng');
    setSelected(null);
    setVehicles([]);
    setOpen(true);
    try {
      const data = await apiGet<{ vehicles: VehicleOption[] }>(`/get-available-vehicle?weight=${order.weight}`);
      setVehicles(data.vehicles ?? []);
    } catch (err) {
      notifyError('Lỗi', errorMessage(err, 'Không thể tải danh sách xe'));
    }
  };

  const assign = async () => {
    if (!selected) return notifyError('Thông báo', 'Vui lòng chọn xe trước');
    if (!user?.admin_id) return notifyError('Lỗi', 'Không tìm thấy Admin ID. Vui lòng đăng nhập lại.');
    try {
      setAssigning(true);
      await apiSend('/assign-order', 'POST', { order_id: id, vehicle_id: selected.vehicle_id, admin_id: user.admin_id });
      success('Thành công', 'Đã phân công đơn hàng');
      setOpen(false);
      await load();
    } catch (err) {
      notifyError('Lỗi', errorMessage(err, 'Không thể phân công đơn hàng'));
    } finally {
      setAssigning(false);
    }
  };

  if (loading && !order) return <LoadingState />;
  if (error || !order) return <ErrorState message={error ?? 'Không có dữ liệu'} onRetry={load} showBack />;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Phân công đơn hàng" backHref="/admin/pending-orders" />
      <div className="space-y-4">
        <section className="card">
          <InfoRow label="SĐT người đặt" value={order.phone} />
          <InfoRow label="Trạng thái" value={order.status_name} />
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
          <InfoRow label="Đặt cọc" value={order.deposit_amount == null ? '—' : `${Number(order.deposit_amount).toLocaleString('vi-VN')} đ`} />
          <InfoRow label="Tổng tiền" value={`${Number(order.total_price).toLocaleString('vi-VN')} đ`} />
        </section>
        <Link href={`/admin/orders/${id}/map`} className="btn btn-outline w-full">
          <MapIcon className="h-4 w-4" /> Xem tuyến đường
        </Link>
        <button className="btn btn-primary w-full py-3.5" onClick={openSelector}>
          Phân công xe
        </button>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Chọn xe"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setOpen(false)}>
              Hủy
            </button>
            <button className="btn btn-primary" onClick={assign} disabled={assigning || !selected}>
              {assigning ? 'Đang gán...' : 'Xác nhận'}
            </button>
          </>
        }
      >
        {vehicles.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">Không có xe phù hợp</p>
        ) : (
          <ul className="space-y-2">
            {vehicles.map((v) => {
              const active = selected?.vehicle_id === v.vehicle_id;
              return (
                <li key={v.vehicle_id}>
                  <button
                    onClick={() => setSelected(v)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left ${active ? 'border-accent bg-green-50' : 'border-gray-200 hover:bg-gray-50'}`}
                  >
                    <span className="text-sm">
                      <span className="block font-bold">{v.plate_number}</span>
                      <span className="block text-gray-600">{v.vehicle_type} • {v.capacity}kg</span>
                      <span className="block text-gray-500">Tài xế: {v.driver_full_name}</span>
                    </span>
                    {active && <Check className="h-5 w-5 text-accent" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
    </div>
  );
}
