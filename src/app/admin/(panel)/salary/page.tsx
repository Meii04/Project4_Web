'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MonthYearModal } from '@/components/shared/MonthYearModal';
import { PageHeader, TruckThumb } from '@/components/ui/misc';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { apiGet, errorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';

type Salary = {
  salary_id: string;
  driver_id: string;
  driver_name: string;
  total_trips_month: number;
  total_trips_all: number;
  total_salary: number;
  status: string;
  paid_at: string | null;
  created_at: string;
};

export default function SalaryPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [items, setItems] = useState<Salary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<{ salary: Salary[] }>(`/get-all-salary-card?month=${month}&year=${year}`);
      setItems(data.salary ?? []);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải bảng lương'));
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Thông tin lương"
        actions={
          <button className="btn btn-outline" onClick={() => setPickerOpen(true)}>
            Tháng {month}/{year} <ChevronDown className="h-4 w-4" />
          </button>
        }
      />

      {loading ? (
        <LoadingState text="Đang tải bảng lương..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState text={`Không có dữ liệu lương cho tháng ${month}/${year}`} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {items.map((s) => (
            <li key={s.salary_id}>
              <Link href={`/admin/salary/${s.driver_id}`} className="list-row">
                <TruckThumb />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-lg font-bold">{s.driver_name}</p>
                  <p className="text-gray-600">
                    Chuyến tháng này: {s.total_trips_month} • Tổng chuyến: {s.total_trips_all}
                  </p>
                  <p className="font-semibold text-accent-dark">Lương: {formatCurrency(s.total_salary)}</p>
                  <p className={`font-semibold ${s.status === 'PAID' ? 'text-green-600' : s.status === 'PENDING' ? 'text-red-500' : 'text-gray-500'}`}>
                    {s.status === 'PENDING' ? 'Chờ thanh toán' : s.status === 'PAID' ? 'Đã thanh toán' : s.status}
                    {s.paid_at && <span className="ml-2 text-xs font-normal text-gray-400">({formatDate(s.paid_at)})</span>}
                  </p>
                  <p className="text-xs text-gray-400">Tạo lúc: {formatDate(s.created_at)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <MonthYearModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Chọn tháng/năm"
        month={month}
        year={year}
        onChange={(m, y) => {
          setMonth(m);
          setYear(y);
        }}
      />
    </div>
  );
}
