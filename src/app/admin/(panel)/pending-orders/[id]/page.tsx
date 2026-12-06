'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, MapPin, Map as MapIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { InfoRow, PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState, Spinner } from '@/components/ui/states';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { useFeedback } from '@/context/FeedbackProvider';
import { usePendingOrders } from '@/context/PendingOrdersContext';
import { apiGet, apiSend, errorMessage } from '@/lib/api';
import { formatAge, formatDistanceKm, rankVehiclesByDistance, type VehicleLocation } from '@/lib/dispatch';
import { formatDateTime } from '@/lib/format';
import type { LatLng } from '@/lib/geo';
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
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [locations, setLocations] = useState<VehicleLocation[]>([]);
  const [start, setStart] = useState<LatLng | null>(null);
  const [rankNote, setRankNote] = useState<string | null>(null);
  const { refresh: refreshPending } = usePendingOrders();
  const openIdRef = useRef(0);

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
    const openId = ++openIdRef.current;
    setSelected(null);
    setVehicles([]);
    setLocations([]);
    setStart(null);
    setRankNote(null);
    setOpen(true);
    setLoadingVehicles(true);

    // Xe phù hợp tải trọng + vị trí GPS mới nhất của các xe + toạ độ điểm lấy hàng (để gợi ý xe gần nhất)
    const [veh, locs, route] = await Promise.allSettled([
      apiGet<{ vehicles: VehicleOption[] }>(`/get-available-vehicle?weight=${order.weight}`),
      apiGet<{ data?: VehicleLocation[] }>('/get-all-location'),
      apiGet<{ data?: { latitude_start: string; longtitude_start: string } }>(`/get-order-route-by-id?order_id=${id}`),
    ]);
    if (openId !== openIdRef.current) return; // đã đóng hoặc mở lại hộp

    if (veh.status === 'rejected') {
      notifyError('Lỗi', errorMessage(veh.reason, 'Không thể tải danh sách xe'));
      setLoadingVehicles(false);
      return;
    }
    setVehicles(veh.value.vehicles ?? []);

    const point: LatLng | null =
      route.status === 'fulfilled' && route.value.data
        ? [parseFloat(route.value.data.latitude_start), parseFloat(route.value.data.longtitude_start)]
        : null;
    const validPoint = point && Number.isFinite(point[0]) && Number.isFinite(point[1]) ? point : null;

    if (locs.status === 'rejected') setRankNote('Không lấy được vị trí GPS của các xe');
    else if (!validPoint) setRankNote('Không lấy được điểm lấy hàng của đơn');
    setLocations(locs.status === 'fulfilled' ? (locs.value.data ?? []) : []);
    setStart(validPoint);
    setLoadingVehicles(false);
  };

  const ranked = useMemo(() => rankVehiclesByDistance(vehicles, locations, start), [vehicles, locations, start]);
  const nearest = ranked.find((v) => v.isNearest) ?? null;

  const assign = async () => {
    if (!selected) return notifyError('Thông báo', 'Vui lòng chọn xe trước');
    if (!user?.admin_id) return notifyError('Lỗi', 'Không tìm thấy Admin ID. Vui lòng đăng nhập lại.');
    try {
      setAssigning(true);
      await apiSend('/assign-order', 'POST', { order_id: id, vehicle_id: selected.vehicle_id, admin_id: user.admin_id });
      success('Thành công', 'Đã phân công đơn hàng');
      setOpen(false);
      await load();
      void refreshPending(); // cập nhật số đơn chờ trên thanh điều hướng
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
        {loadingVehicles ? (
          <div className="flex justify-center py-10" role="status">
            <Spinner className="h-7 w-7" />
          </div>
        ) : ranked.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">Không có xe phù hợp</p>
        ) : (
          <>
            {rankNote ? (
              <p role="status" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {rankNote} nên danh sách chưa được sắp xếp theo khoảng cách.
              </p>
            ) : (
              <p className="mb-3 text-xs text-gray-500">
                Sắp xếp theo khoảng cách (đường chim bay) từ vị trí xe đến điểm lấy hàng của đơn.
              </p>
            )}
            {nearest && selected?.vehicle_id !== nearest.vehicle_id && (
              <button className="btn btn-outline mb-3 w-full" onClick={() => setSelected(nearest)}>
                <MapPin className="h-4 w-4 text-accent" /> Chọn xe gần nhất: {nearest.plate_number} ({formatDistanceKm(nearest.distanceKm!)})
              </button>
            )}
            <ul className="space-y-2">
              {ranked.map((v) => {
                const active = selected?.vehicle_id === v.vehicle_id;
                return (
                  <li key={v.vehicle_id}>
                    <button
                      onClick={() => setSelected(v)}
                      aria-pressed={active}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left ${active ? 'border-accent bg-green-50' : 'border-gray-200 hover:bg-gray-50'}`}
                    >
                      <span className="min-w-0 text-sm">
                        <span className="flex items-center gap-2 font-bold">
                          {v.plate_number}
                          {v.isNearest && (
                            <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">Gần nhất</span>
                          )}
                        </span>
                        <span className="block text-gray-600">{v.vehicle_type} • {v.capacity}kg</span>
                        <span className="block text-gray-500">Tài xế: {v.driver_full_name}</span>
                        {v.distanceKm !== null ? (
                          <span className={`mt-0.5 block text-xs ${v.stale ? 'text-amber-700' : 'text-accent-dark'}`}>
                            <span className="font-semibold">Cách điểm lấy hàng {formatDistanceKm(v.distanceKm)}</span>
                            {v.locationAgeMin !== null && ` • vị trí ${v.stale ? 'cũ: ' : ''}${formatAge(v.locationAgeMin)}`}
                          </span>
                        ) : (
                          start &&
                          !rankNote && <span className="mt-0.5 block text-xs text-gray-400">Chưa có vị trí GPS</span>
                        )}
                      </span>
                      {active && <Check className="h-5 w-5 shrink-0 text-accent" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Modal>
    </div>
  );
}
