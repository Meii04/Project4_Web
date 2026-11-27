'use client';

import { useRouter } from 'next/navigation';
import { LogOut, MapPin, MapPinOff, Phone, Settings, UserCircle2 } from 'lucide-react';
import { InfoRow, PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useCustomerAuth } from '@/context/CustomerAuthContext';
import { useCustomerProfile } from '@/context/CustomerProfileContext';
import { useFeedback } from '@/context/FeedbackProvider';

export default function AccountPage() {
  const router = useRouter();
  const { logout } = useCustomerAuth();
  const { confirm } = useFeedback();
  const { user, isLoading, error, reload, tracking } = useCustomerProfile();

  const handleLogout = async () => {
    const ok = await confirm({
      title: 'Đăng xuất',
      message: 'Bạn có chắc chắn muốn đăng xuất?',
      confirmText: 'Đăng xuất',
      destructive: true,
    });
    if (!ok) return;
    tracking.stopTracking();
    logout();
    router.replace('/login');
  };

  if (isLoading && !user) return <LoadingState />;
  if (error && !user) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Tài khoản" />

      <div className="card mb-4 flex items-center gap-4">
        <UserCircle2 className="h-14 w-14 text-blue-500" />
        <div>
          <p className="text-lg font-bold">{user?.fullname || user?.username || 'Người dùng'}</p>
          <p className="text-sm text-gray-600">Vai trò: {user?.role}</p>
        </div>
      </div>

      <div className="card mb-4">
        <InfoRow
          label="Số điện thoại"
          value={
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-4 w-4 text-blue-500" /> {user?.phone}
            </span>
          }
        />
        {user?.driver_id && <InfoRow label="Driver ID" value={user.driver_id} />}
        {user?.role === 'DRIVER' && (
          <InfoRow
            label="Định vị GPS"
            value={
              <span className={`inline-flex items-center gap-1.5 ${tracking.isTracking ? 'text-green-600' : 'text-orange-500'}`}>
                {tracking.isTracking ? <MapPin className="h-4 w-4" /> : <MapPinOff className="h-4 w-4" />}
                {tracking.isTracking ? 'Đang theo dõi vị trí' : 'Chưa theo dõi vị trí'}
              </span>
            }
          />
        )}
        {user?.role === 'DRIVER' && tracking.error && (
          <p className="pt-2 text-xs text-red-600" role="alert">
            {tracking.error}
          </p>
        )}
        {user?.role === 'DRIVER' && !tracking.isTracking && (
          <button className="btn btn-outline mt-3 w-full" onClick={() => void tracking.startTracking()}>
            <Settings className="h-4 w-4" /> Bật theo dõi vị trí
          </button>
        )}
      </div>

      <button className="btn btn-danger w-full py-3.5" onClick={handleLogout}>
        <LogOut className="h-5 w-5" /> Đăng xuất
      </button>
    </div>
  );
}
