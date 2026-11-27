'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Map as MapIcon, Phone, UserCircle2 } from 'lucide-react';
import { useCustomerAuth } from '@/context/CustomerAuthContext';
import { useCustomerProfile } from '@/context/CustomerProfileContext';
import { apiCall } from '@/lib/api';
import { formatNumber } from '@/lib/format';

type LatestOrder = {
  status_name: string | null;
  vehicle_id: string | null;
  start_point: string | null;
  end_point: string | null;
  total_price: string | null;
  driver_name: string | null;
  driver_phone: string | null;
};

const SERVICES = [
  { emoji: '🚛', title: 'Xe tải hạng nhẹ', subtitle: 'Vận chuyển nhỏ', type: 'Xe tải nhẹ' },
  { emoji: '🚚', title: 'Xe tải hạng nặng', subtitle: 'Vận chuyển lớn', type: 'Xe tải lớn' },
  { emoji: '🏗️', title: 'Xe container', subtitle: 'Vận chuyển hàng hóa', type: 'Đầu kéo' },
  { emoji: '📦', title: 'Dịch vụ đặc biệt', subtitle: 'Vận chuyển chuyên dụng', type: 'SPECIAL' },
];

export default function HomePage() {
  const { userId } = useCustomerAuth();
  const { user, isLoading } = useCustomerProfile();
  const [latest, setLatest] = useState<LatestOrder | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await apiCall(`/get-lastest-order?user_id=${encodeURIComponent(userId)}`);
        const data = await response.json();
        const row = data?.data;
        if (!data?.success || !row || cancelled) return;
        setLatest({
          status_name: row.status_name ?? data.status_name ?? null,
          vehicle_id: row.vehicle_id ?? data.vehicle_id ?? null,
          start_point: row.start_point ?? data.start_point ?? null,
          end_point: row.end_point ?? data.end_point ?? null,
          total_price: row.total_price ?? data.total_price ?? null,
          driver_name: row.driver_name ?? row.driver_fullname ?? data.user?.fullname ?? null,
          driver_phone: row.driver_phone ?? data.user?.phone ?? null,
        });
      } catch {
        /* không có đơn gần nhất — hiển thị trạng thái mặc định */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const displayName = isLoading ? 'Đang tải...' : user?.fullname || user?.username || 'Người dùng';

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-brand to-brand-light p-6 text-white shadow-md">
        <p className="text-sm opacity-90">Xin chào</p>
        <p className="text-2xl font-bold">{displayName}</p>
        <Link href="/booking" className="btn btn-primary mt-5 w-full py-3.5 text-base sm:w-auto sm:px-8">
          <MapIcon className="h-5 w-5" /> Đặt đơn vận chuyển
        </Link>
      </section>

      <section className="card" aria-labelledby="current-trip">
        <h2 id="current-trip" className="mb-3 text-lg font-bold">
          Chuyến hiện tại
        </h2>
        <div className="mb-3 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
          <span className="text-sm font-semibold text-orange-600">{latest?.status_name || 'Chưa có chuyến'}</span>
        </div>
        <div className="flex items-start gap-3 rounded-xl bg-gray-50 p-3">
          <UserCircle2 className="h-8 w-8 shrink-0 text-accent" />
          <div className="min-w-0 flex-1 space-y-0.5 text-sm text-gray-700">
            <p className="font-semibold text-gray-900">Tài xế: {latest?.driver_name || 'Chưa phân công'}</p>
            <p>Xe: {latest?.vehicle_id ? `ID: ${latest.vehicle_id}` : 'Chưa phân công'}</p>
            <p>Từ: {latest?.start_point || 'Chưa xác định'}</p>
            <p>Đến: {latest?.end_point || 'Chưa xác định'}</p>
            <p className="font-semibold text-accent-dark">
              Giá: {latest?.total_price ? `${formatNumber(parseFloat(latest.total_price))} VNĐ` : 'Chưa xác định'}
            </p>
          </div>
          {latest?.driver_phone && (
            <a
              href={`tel:${latest.driver_phone}`}
              aria-label="Gọi tài xế"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white hover:bg-accent-dark"
            >
              <Phone className="h-5 w-5" />
            </a>
          )}
        </div>
      </section>

      <section aria-labelledby="services">
        <h2 id="services" className="mb-3 text-lg font-bold">
          Danh mục dịch vụ
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {SERVICES.map((s) => (
            <Link
              key={s.type}
              href={`/vehicle?type=${encodeURIComponent(s.type)}`}
              className="card flex flex-col items-center gap-1 py-6 text-center transition-colors hover:border-accent"
            >
              <span className="text-4xl" aria-hidden>
                {s.emoji}
              </span>
              <span className="font-semibold">{s.title}</span>
              <span className="text-xs text-gray-500">{s.subtitle}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
