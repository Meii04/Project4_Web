'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isTokenExpired, storage } from '@/lib/storage';

const KEYS = { token: 'customer_token', userId: 'customer_user_id', driverId: 'customer_driver_id' };

type LoginParams = { token: string; userId: string; driverId?: string };

type CustomerAuthValue = {
  isAuthenticated: boolean;
  token: string | null;
  userId: string | null;
  driverId: string;
  isBootstrapping: boolean;
  login: (params: LoginParams) => void;
  logout: () => void;
};

const Ctx = createContext<CustomerAuthValue | undefined>(undefined);

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [driverId, setDriverId] = useState('');
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  useEffect(() => {
    const storedToken = storage.get(KEYS.token);
    if (storedToken && isTokenExpired(storedToken)) {
      Object.values(KEYS).forEach(storage.remove);
    } else {
      setToken(storedToken);
      setUserId(storage.get(KEYS.userId));
      setDriverId(storage.get(KEYS.driverId) ?? '');
    }
    setIsBootstrapping(false);
  }, []);

  const login = useCallback(({ token, userId, driverId = '' }: LoginParams) => {
    storage.set(KEYS.token, token);
    storage.set(KEYS.userId, userId);
    storage.set(KEYS.driverId, driverId);
    setToken(token);
    setUserId(userId);
    setDriverId(driverId);
  }, []);

  const logout = useCallback(() => {
    Object.values(KEYS).forEach(storage.remove);
    setToken(null);
    setUserId(null);
    setDriverId('');
  }, []);

  const value = useMemo(
    () => ({ isAuthenticated: Boolean(token), token, userId, driverId, isBootstrapping, login, logout }),
    [token, userId, driverId, isBootstrapping, login, logout],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useCustomerAuth = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCustomerAuth must be used within CustomerAuthProvider');
  return ctx;
};
