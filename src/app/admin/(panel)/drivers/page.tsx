'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Banknote } from 'lucide-react';
import { MonthYearModal } from '@/components/shared/MonthYearModal';
import { PageHeader, TruckThumb } from '@/components/ui/misc';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { apiGet, apiSend, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';

type Driver = {
  driver_id: string;
  full_name: string;
  address: string;
  license_number: string;
  total_trips_this_month: number;
  total_trips: number;
  created_at: string;
};

export default function DriversPage() {
  const { confirm, success, error: notifyError } = useFeedback();
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [original, setOriginal] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<{ drivers: Driver[] }>('/getall-driver');
      setDrivers(data.drivers ?? []);
      setOriginal(data.drivers ?? []);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải danh sách tài xế'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const search = useDebouncedCallback(async (value: string) => {
    if (!value.trim()) return setDrivers(original);
    try {
      setSearching(true);
      const data = await apiGet<{ drivers: Driver[] }>(`/get-driver-by-name/${encodeURIComponent(value)}`);
      setDrivers(data.drivers ?? []);
    } catch (err) {
      notifyError('Lỗi tìm kiếm', errorMessage(err, 'Không thể tìm kiếm tài xế'));
    } finally {
      setSearching(false);
    }
  }, 500);

  const closeSalary = async () => {
    setPickerOpen(false);
    const ok = await confirm({
      title: 'Xác nhận chốt lương',
      message: `Bạn có chắc chắn muốn chốt lương cho tháng ${month}/${year}?`,
    });
    if (!ok) return;
    try {
      setClosing(true);
      await apiSend('/close-all-driver-salary', 'POST', { month, year });
      success('Thành công', 'Chốt lương thành công cho tất cả tài xế');
      await load();
    } catch (err) {
      notifyError('Lỗi', errorMessage(err, 'Không thể chốt lương'));
    } finally {
      setClosing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Thông tin tài xế"
        actions={
          <button className="btn btn-brand" onClick={() => setPickerOpen(true)} disabled={closing}>
            <Banknote className="h-4 w-4" /> {closing ? 'Đang chốt lương...' : 'Chốt lương tất cả tài xế'}
          </button>
        }
      />
      <div className="mb-4">
        <SearchInput
          value={query}
          onChange={(v) => {
            setQuery(v);
            search(v);
          }}
          onClear={() => {
            setQuery('');
            setDrivers(original);
          }}
          placeholder="Tìm kiếm theo tên tài xế..."
          loading={searching}
        />
      </div>

      {loading ? (
        <LoadingState text="Đang tải danh sách tài xế..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : drivers.length === 0 ? (
        <EmptyState text="Không có tài xế nào" />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {drivers.map((d) => (
            <li key={d.driver_id}>
              <Link href={`/admin/drivers/${d.driver_id}`} className="list-row">
                <TruckThumb />
                <div className="min-w-0 text-sm">
                  <p className="text-lg font-bold">{d.full_name}</p>
                  <p className="text-gray-600">Bằng lái: {d.license_number}</p>
                  <p className="text-gray-500">{d.address}</p>
                  <p className="font-medium text-accent-dark">
                    Tháng này: {d.total_trips_this_month} (Tổng chuyến: {d.total_trips})
                  </p>
                  <p className="text-xs text-gray-400">Tham gia: {formatDate(d.created_at)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <MonthYearModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Thời gian chốt lương"
        month={month}
        year={year}
        onChange={(m, y) => {
          setMonth(m);
          setYear(y);
        }}
        onConfirm={closeSalary}
      />
    </div>
  );
}
