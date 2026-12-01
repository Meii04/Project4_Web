'use client';

import { useCallback, useEffect, useState } from 'react';
import { Banknote } from 'lucide-react';
import { MonthYearModal } from '@/components/shared/MonthYearModal';
import { InfoRow, PageHeader, Section } from '@/components/ui/misc';
import { ErrorState, LoadingState, Spinner } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiFetch, apiGet, errorMessage } from '@/lib/api';
import { fetchDriverSalary } from '@/lib/dashboardApi';
import { formatCurrency, formatDate } from '@/lib/format';

type DriverDetail = {
  full_name: string;
  driver_phone: string;
  address: string;
  license_number: string;
  bank_account_number: string;
  driver_created_at: string;
  total_trips_this_month: number;
  total_trips: number;
  base_salary_per_trip: string;
};

export function DriverDetailView({ driverId, backHref }: { driverId: string; backHref: string }) {
  const [driver, setDriver] = useState<DriverDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { confirm, success, error: notifyError } = useFeedback();
  const today = new Date();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());
  const [closing, setClosing] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<{ driver: DriverDetail }>(`/get-driver-detail/${driverId}`);
      setDriver(data.driver);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải thông tin tài xế'));
    } finally {
      setLoading(false);
    }
  }, [driverId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Chốt lương cho một tài xế: POST /close-driver-salary { driver_id, month, year } */
  const closeSalary = async () => {
    setPickerOpen(false);
    if (!driver) return;

    // Thủ tục close_driver_salary luôn đặt lại trạng thái PENDING → cảnh báo nếu tháng đó đã thanh toán.
    let alreadyPaid = false;
    try {
      const rows = await fetchDriverSalary(month, year);
      alreadyPaid = rows.some((r) => r.driver_id === driverId && r.status === 'PAID');
    } catch {
      /* không kiểm tra được thì vẫn cho chốt, server là nơi quyết định */
    }

    const ok = await confirm({
      title: 'Xác nhận chốt lương',
      message: alreadyPaid
        ? `Lương tháng ${month}/${year} của ${driver.full_name} ĐÃ ĐƯỢC THANH TOÁN.\nChốt lại sẽ tính lại lương và chuyển về trạng thái chờ thanh toán. Bạn có chắc chắn?`
        : `Chốt lương tháng ${month}/${year} cho ${driver.full_name}?\nLương = số chuyến trong tháng × lương cơ bản mỗi chuyến.`,
      confirmText: 'Chốt lương',
      destructive: alreadyPaid,
    });
    if (!ok) return;

    try {
      setClosing(true);
      // apiFetch (không ném lỗi theo HTTP) để đọc được thông báo lỗi chi tiết từ server
      const response = await apiFetch('/close-driver-salary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driver_id: driverId, month, year }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || data.message || `Server trả về lỗi ${response.status}`);
      success('Thành công', `Đã chốt lương tháng ${month}/${year} cho ${driver.full_name}`);
      await load();
    } catch (err) {
      notifyError('Không thể chốt lương', errorMessage(err, 'Vui lòng thử lại.'));
    } finally {
      setClosing(false);
    }
  };

  if (loading && !driver) return <LoadingState text="Đang tải thông tin tài xế..." />;
  if (error || !driver) return <ErrorState message={error ?? 'Không tìm thấy tài xế'} onRetry={load} showBack />;

  const now = new Date();
  const salary = driver.total_trips_this_month * parseFloat(driver.base_salary_per_trip);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={driver.full_name}
        subtitle="Tài xế"
        backHref={backHref}
        actions={
          <button className="btn btn-brand" onClick={() => setPickerOpen(true)} disabled={closing}>
            {closing ? <Spinner className="h-4 w-4 !text-white" /> : <Banknote className="h-4 w-4" />}
            {closing ? 'Đang chốt lương...' : 'Chốt lương'}
          </button>
        }
      />
      <div className="space-y-4">
        <Section title="Thông tin cá nhân">
          <InfoRow label="Họ tên" value={driver.full_name} />
          <InfoRow label="Số điện thoại" value={driver.driver_phone} />
          <InfoRow label="Địa chỉ" value={driver.address} />
          <InfoRow label="Số bằng lái" value={driver.license_number} />
          <InfoRow label="Số tài khoản" value={driver.bank_account_number} />
          <InfoRow label="Ngày tham gia" value={formatDate(driver.driver_created_at)} />
        </Section>
        <Section title="Thống kê chuyến đi">
          <InfoRow label="Tổng chuyến đi" value={driver.total_trips} />
          <InfoRow label="Chuyến đi tháng này" value={driver.total_trips_this_month} />
        </Section>
        <Section title="Thông tin lương">
          <InfoRow label="Tháng/Năm" value={`${now.getMonth() + 1}/${now.getFullYear()}`} />
          <InfoRow label="Lương cơ bản/chuyến" value={formatCurrency(driver.base_salary_per_trip)} />
          <InfoRow label="Tổng lương tạm tính" value={<span className="font-bold text-accent-dark">{formatCurrency(salary)}</span>} />
        </Section>
      </div>

      <MonthYearModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={`Chốt lương: ${driver.full_name}`}
        month={month}
        year={year}
        onChange={(m, y) => {
          setMonth(m);
          setYear(y);
        }}
        confirmText="Tiếp tục"
        onConfirm={closeSalary}
      />
    </div>
  );
}