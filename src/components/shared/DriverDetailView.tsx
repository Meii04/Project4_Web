'use client';

import { useCallback, useEffect, useState } from 'react';
import { InfoRow, PageHeader, Section } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { apiGet, errorMessage } from '@/lib/api';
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

  if (loading && !driver) return <LoadingState text="Đang tải thông tin tài xế..." />;
  if (error || !driver) return <ErrorState message={error ?? 'Không tìm thấy tài xế'} onRetry={load} showBack />;

  const now = new Date();
  const salary = driver.total_trips_this_month * parseFloat(driver.base_salary_per_trip);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={driver.full_name} subtitle="Tài xế" backHref={backHref} />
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
    </div>
  );
}
