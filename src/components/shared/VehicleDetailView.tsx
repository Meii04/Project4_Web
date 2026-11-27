'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Check, Map as MapIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { InfoRow, PageHeader, Section, TruckThumb, VehicleStatusBadge } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiGet, apiSend, errorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import type { VehicleDetail } from '@/lib/types';

type DriverOption = { driver_id: string; full_name: string };

/** `admin` được phép gán/đổi tài xế; `readonly` chỉ xem thông tin. */
export function VehicleDetailView({
  vehicleId,
  mode,
  backHref,
  mapHref,
}: {
  vehicleId: string;
  mode: 'admin' | 'readonly';
  backHref: string;
  mapHref: string;
}) {
  const { error: notifyError, success } = useFeedback();
  const [vehicle, setVehicle] = useState<VehicleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectorOpen, setSelectorOpen] = useState(false);
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [selected, setSelected] = useState<DriverOption | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<{ vehicle: VehicleDetail }>(`/get-vehicle-detail/${vehicleId}`);
      setVehicle(data.vehicle);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải thông tin xe'));
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openSelector = async () => {
    setSelected(null);
    setSelectorOpen(true);
    try {
      const data = await apiGet<{ data: DriverOption[] }>('/get-unassigned-driver');
      setDrivers(data.data ?? []);
    } catch (err) {
      notifyError('Lỗi', errorMessage(err, 'Không thể tải danh sách tài xế'));
    }
  };

  const assign = async () => {
    if (!selected || !vehicle) return;
    try {
      setSaving(true);
      await apiSend('/update-driver-info', 'PUT', { vehicle_id: vehicle.vehicle_id, driver_id: selected.driver_id });
      success('Thành công', 'Tài xế đã được gán thành công!');
      setSelectorOpen(false);
      await load();
    } catch (err) {
      notifyError('Lỗi', errorMessage(err, 'Không thể gán tài xế'));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !vehicle) return <LoadingState text="Đang tải thông tin xe..." />;
  if (error || !vehicle) return <ErrorState message={error ?? 'Không tìm thấy xe'} onRetry={load} showBack />;

  const isAdmin = mode === 'admin';

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={vehicle.plate_number} subtitle={vehicle.vehicle_type} backHref={backHref} actions={<VehicleStatusBadge status={vehicle.status} />} />

      <div className="space-y-4">
        <Section title="Thông tin xe">
          <div className="mb-2 flex justify-center">
            <TruckThumb />
          </div>
          <InfoRow label="Biển số" value={vehicle.plate_number} />
          <InfoRow label="Loại xe" value={vehicle.vehicle_type} />
          <InfoRow label="Tải trọng" value={`${vehicle.capacity} tấn`} />
          <InfoRow label="Ngày tạo" value={formatDate(vehicle.created_at)} />
        </Section>

        {vehicle.driver_id ? (
          <Section
            title="Thông tin tài xế"
            action={
              isAdmin && (
                <button className="btn btn-outline px-3 py-1.5" onClick={openSelector}>
                  Đổi tài xế
                </button>
              )
            }
          >
            <InfoRow label="Tên" value={vehicle.driver_full_name} />
            <InfoRow label="Email" value={vehicle.driver_email} />
            <InfoRow label="Số điện thoại" value={vehicle.driver_phone} />
            <InfoRow label="Địa chỉ" value={vehicle.driver_address} />
            <InfoRow label="Số bằng lái" value={vehicle.driver_license_number} />
            <InfoRow label="Tổng chuyến đi" value={vehicle.driver_total_trips} />
            <InfoRow label="Chuyến đi tháng này" value={vehicle.driver_total_trips_this_month} />
            <InfoRow label="Ngày tham gia" value={formatDate(vehicle.driver_created_at)} />
            {isAdmin && <InfoRow label="Lương" value={formatCurrency(vehicle.total_salary)} />}
          </Section>
        ) : (
          <Section title="Tài xế">
            <p className="py-2 text-sm text-gray-500">Chưa có tài xế được gán</p>
            {isAdmin && (
              <button className="btn btn-primary" onClick={openSelector}>
                Gán tài xế
              </button>
            )}
          </Section>
        )}

        <Section title="Vị trí xe">
          <Link href={mapHref} className="btn btn-brand w-full">
            <MapIcon className="h-4 w-4" /> Xem bản đồ
          </Link>
        </Section>
      </div>

      {isAdmin && (
        <Modal
          open={selectorOpen}
          onClose={() => setSelectorOpen(false)}
          title="Chọn tài xế"
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setSelectorOpen(false)}>
                Hủy
              </button>
              {selected && (
                <button className="btn btn-primary" onClick={assign} disabled={saving}>
                  {saving ? 'Đang lưu...' : 'Lưu'}
                </button>
              )}
            </>
          }
        >
          {drivers.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">Không có tài xế chưa được gán xe</p>
          ) : (
            <ul className="space-y-2">
              {drivers.map((d) => {
                const active = selected?.driver_id === d.driver_id;
                return (
                  <li key={d.driver_id}>
                    <button
                      onClick={() => setSelected(d)}
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left ${
                        active ? 'border-accent bg-green-50 font-semibold' : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {d.full_name}
                      {active && <Check className="h-4 w-4 text-accent" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Modal>
      )}
    </div>
  );
}
