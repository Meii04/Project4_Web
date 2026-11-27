'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Map as MapIcon, Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { PageHeader, TruckThumb, VehicleStatusBadge } from '@/components/ui/misc';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { apiGet, apiSend, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Vehicle } from '@/lib/types';

const DEFAULT_TYPES = ['Xe tải lớn', 'Đầu kéo', 'Xe tải nhẹ', 'Xe container', 'Xe ben', 'Xe đông lạnh', 'Xe chở hàng', 'Xe pick-up'];

type Props = {
  detailHref: (id: string) => string;
  /** Lọc theo loại xe (trang khách hàng) */
  type?: string;
  /** Bật thêm xe + nút xem bản đồ (trang quản trị) */
  admin?: boolean;
  allMapHref?: string;
  backHref?: string;
};

export function VehicleListView({ detailHref, type, admin = false, allMapHref, backHref }: Props) {
  const { error: notifyError, success } = useFeedback();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [original, setOriginal] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [plate, setPlate] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [capacity, setCapacity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [types, setTypes] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const endpoint = type ? `/get-vehicle-by-type?type=${encodeURIComponent(type)}` : '/getall-vehicle';
      const data = await apiGet<{ vehicles: Vehicle[] }>(endpoint);
      setVehicles(data.vehicles ?? []);
      setOriginal(data.vehicles ?? []);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải danh sách xe'));
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!admin) return;
    (async () => {
      try {
        const data = await apiGet<{ type?: string[] }>('/get-vehicle-type');
        setTypes(data.type?.length ? data.type : DEFAULT_TYPES);
      } catch {
        setTypes(DEFAULT_TYPES);
      }
    })();
  }, [admin]);

  const search = useDebouncedCallback(async (value: string) => {
    if (!value.trim()) {
      setVehicles(original);
      return;
    }
    try {
      setSearching(true);
      const data = await apiGet<{ vehicles: Vehicle[] }>(`/get-vehicle-by-plate/${encodeURIComponent(value)}`);
      setVehicles(data.vehicles ?? []);
    } catch (err) {
      notifyError('Lỗi tìm kiếm', errorMessage(err, 'Không thể tìm kiếm xe'));
    } finally {
      setSearching(false);
    }
  }, 500);

  const onQueryChange = (value: string) => {
    setQuery(value);
    search(value);
  };

  const clearSearch = () => {
    setQuery('');
    setVehicles(original);
  };

  const closeModal = () => {
    setModalOpen(false);
    setPlate('');
    setVehicleType('');
    setCapacity('');
  };

  const addVehicle = async () => {
    const cap = parseFloat(capacity);
    if (!plate.trim()) return notifyError('Lỗi', 'Vui lòng nhập biển số xe');
    if (!vehicleType.trim()) return notifyError('Lỗi', 'Vui lòng chọn loại xe');
    if (!(cap > 0)) return notifyError('Lỗi', 'Vui lòng nhập tải trọng hợp lệ');

    try {
      setSubmitting(true);
      await apiSend('/add-vehicle-without-driver', 'POST', {
        plate_number: plate.trim(),
        vehicle_type: vehicleType,
        capacity: cap,
      });
      closeModal();
      success('Thành công', 'Thêm xe mới thành công!');
      await load();
    } catch (err) {
      notifyError('Lỗi', errorMessage(err, 'Không thể thêm xe'));
    } finally {
      setSubmitting(false);
    }
  };


  return (
    <div>
      <PageHeader
        title={`Danh sách xe${type ? ` - ${type}` : ''}`}
        backHref={backHref}
        actions={
          admin && (
            <>
              {allMapHref && (
                <Link href={allMapHref} className="btn btn-brand">
                  <MapIcon className="h-4 w-4" /> Xem tất cả trên bản đồ
                </Link>
              )}
              <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" /> Thêm xe
              </button>
            </>
          )
        }
      />

      <div className="mb-4">
        <SearchInput
          value={query}
          onChange={onQueryChange}
          onClear={clearSearch}
          placeholder="Tìm kiếm theo biển số xe..."
          loading={searching}
        />
      </div>

      {loading ? (
        <LoadingState text="Đang tải danh sách xe..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : vehicles.length === 0 ? (
        <EmptyState text="Không có xe nào" />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {vehicles.map((v) => (
            <li key={v.vehicle_id}>
              <Link href={detailHref(v.vehicle_id)} className="list-row">
                <TruckThumb />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-gray-500">Tài xế: {v.driver_name || 'Chưa có'}</p>
                  <p className="text-lg font-bold">{v.plate_number}</p>
                  <p className="text-gray-600">Loại xe: {v.vehicle_type}</p>
                  <p className="font-medium text-accent-dark">Tải trọng: {v.capacity} tấn</p>
                  <p className="text-xs text-gray-400">Ngày tạo: {formatDate(v.created_at)}</p>
                </div>
                <VehicleStatusBadge status={v.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {admin && (
        <Modal
          open={modalOpen}
          onClose={closeModal}
          title="Thêm xe mới"
          footer={
            <>
              <button className="btn btn-secondary" onClick={closeModal}>
                Hủy
              </button>
              <button className="btn btn-primary" onClick={addVehicle} disabled={submitting}>
                {submitting ? 'Đang thêm...' : 'Thêm xe'}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <label className="block text-sm font-medium">
              Biển số xe
              <input className="input mt-1" placeholder="VD: 36C-24195" value={plate} onChange={(e) => setPlate(e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              Loại xe
              <select className="input mt-1" value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
                <option value="">Chọn loại xe</option>
                {types.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              Tải trọng (tấn)
              <input
                className="input mt-1"
                type="number"
                min="0"
                step="0.1"
                placeholder="Tải trọng (tấn)"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </label>
          </div>
        </Modal>
      )}
    </div>
  );
}
