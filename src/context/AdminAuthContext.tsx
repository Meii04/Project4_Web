'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { decodeJwt, isTokenExpired, storage } from '@/lib/storage';

const KEYS = { token: 'admin_token', userId: 'admin_user_id', adminId: 'admin_admin_id' };

type AdminUser = { user_id: string; admin_id: string };

type AdminAuthValue = {
  user: AdminUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, userId: string, adminId: string) => void;
  logout: () => void;
};

const Ctx = createContext<AdminAuthValue | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = storage.get(KEYS.token);
    const storedUserId = storage.get(KEYS.userId);
    if (!token || !storedUserId || isTokenExpired(token)) {
      Object.values(KEYS).forEach(storage.remove);
    } else {
      const payload = decodeJwt(token);
      setUser({
        user_id: payload?.user_id || payload?.id || storedUserId,
        admin_id: payload?.admin_id || storage.get(KEYS.adminId) || '',
      });
    }
    setIsLoading(false);
  }, []);

  const login = useCallback((token: string, userId: string, adminId: string) => {
    storage.set(KEYS.token, token);
    storage.set(KEYS.userId, userId);
    storage.set(KEYS.adminId, String(adminId));
    const payload = decodeJwt(token);
    setUser({ user_id: payload?.user_id || payload?.id || userId, admin_id: String(adminId) });
  }, []);

  const logout = useCallback(() => {
    Object.values(KEYS).forEach(storage.remove);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, isAuthenticated: Boolean(user), isLoading, login, logout }),
    [user, isLoading, login, logout],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAdminAuth = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
};
