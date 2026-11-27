'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useCustomerAuth } from './CustomerAuthContext';
import { useDriverLocation } from '@/hooks/useDriverLocation';
import { apiCall } from '@/lib/api';

export type CustomerProfile = {
  user_id?: string;
  role: string;
  fullname: string;
  username: string;
  phone: string;
  driver_id: string | null;
};

type Tracking = ReturnType<typeof useDriverLocation>;

type ProfileValue = {
  user: CustomerProfile | null;
  isLoading: boolean;
  error: string | null;
  reload: () => void;
  tracking: Tracking;
};

const Ctx = createContext<ProfileValue | undefined>(undefined);

/**
 * Tải hồ sơ người dùng một lần cho toàn bộ khu vực đã đăng nhập, và (với tài xế) tự bật
 * theo dõi GPS — giống app mobile, nơi tab Account luôn được mount.
 */
export function CustomerProfileProvider({ children }: { children: React.ReactNode }) {
  const { userId, isAuthenticated } = useCustomerAuth();
  const [user, setUser] = useState<CustomerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const tracking = useDriverLocation(user?.driver_id || null);
  const { startTracking, stopTracking, isTracking } = tracking;
  const triedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    let cancelled = false;

    (async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiCall(`/get-user-info-by-id?user_id=${encodeURIComponent(userId)}`);
        const data = await response.json();
        if (cancelled) return;
        if (!data?.success || !data?.user) {
          setError('Không thể tải thông tin người dùng.');
          return;
        }
        setUser(data.user);
      } catch {
        if (!cancelled) setError('Lỗi kết nối. Vui lòng thử lại.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userId, version]);

  useEffect(() => {
    if (user?.role === 'DRIVER' && user.driver_id && isAuthenticated) {
      if (!isTracking && triedFor.current !== user.driver_id) {
        triedFor.current = user.driver_id;
        void startTracking();
      }
    } else if (isTracking) {
      stopTracking();
    }
  }, [user, isAuthenticated, isTracking, startTracking, stopTracking]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const value = useMemo(
    () => ({ user, isLoading, error, reload, tracking }),
    [user, isLoading, error, reload, tracking],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useCustomerProfile = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCustomerProfile must be used within CustomerProfileProvider');
  return ctx;
};
