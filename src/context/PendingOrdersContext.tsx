'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiGet } from '@/lib/api';
import { STATUS_IDS } from '@/lib/format';
import {
  getNotificationState,
  playNewOrderSound,
  requestNotificationPermission,
  showBrowserNotification,
  type NotificationState,
} from '@/lib/notify';
import { storage } from '@/lib/storage';

/** Chu kỳ hỏi server xem có đơn mới chờ phân công không. */
export const PENDING_POLL_MS = 30_000;
const SOUND_KEY = 'admin_alert_sound';
const PENDING_PATH = '/admin/pending-orders';

type PendingOrdersValue = {
  /** Số đơn đang chờ phân công; null khi chưa tải xong lần đầu */
  pendingCount: number | null;
  /** Số đơn mới xuất hiện kể từ lần admin mở trang Phân công */
  newCount: number;
  /** Tăng mỗi khi danh sách đơn chờ thay đổi — trang danh sách dùng để tự tải lại */
  version: number;
  refresh: () => Promise<void>;
  soundOn: boolean;
  setSoundOn: (on: boolean) => void;
  browserState: NotificationState;
  enableBrowserNotifications: () => Promise<void>;
};

const Ctx = createContext<PendingOrdersValue | undefined>(undefined);

export function PendingOrdersProvider({ children }: { children: React.ReactNode }) {
  const { notify } = useFeedback();
  const router = useRouter();
  const pathname = usePathname();

  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [newCount, setNewCount] = useState(0);
  const [version, setVersion] = useState(0);
  const [soundOn, setSoundOnState] = useState(true);
  const [browserState, setBrowserState] = useState<NotificationState>('unsupported');

  const seenRef = useRef<Set<string> | null>(null); // null = chưa có mốc so sánh (lần tải đầu không báo)
  const inFlightRef = useRef(false);
  const soundRef = useRef(true);

  // Giữ router/notify trong ref để `refresh` luôn ổn định — nếu không, vòng hỏi định kỳ bị dựng lại mỗi lần render.
  const routerRef = useRef(router);
  const notifyRef = useRef(notify);
  useEffect(() => {
    routerRef.current = router;
    notifyRef.current = notify;
  });

  // đọc cài đặt đã lưu
  useEffect(() => {
    const saved = storage.get(SOUND_KEY);
    const on = saved === null ? true : saved === '1';
    soundRef.current = on;
    setSoundOnState(on);
    setBrowserState(getNotificationState());
  }, []);

  const setSoundOn = useCallback((on: boolean) => {
    soundRef.current = on;
    setSoundOnState(on);
    storage.set(SOUND_KEY, on ? '1' : '0');
    if (on) playNewOrderSound(); // nghe thử, đồng thời "mở khóa" âm thanh của trình duyệt
  }, []);

  const enableBrowserNotifications = useCallback(async () => {
    setBrowserState(await requestNotificationPermission());
  }, []);

  const refresh = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const data = await apiGet<{ order?: { order_id: string }[]; orders?: { order_id: string }[] }>(
        `/get-order-by-status?status_id=${STATUS_IDS.pending}`,
      );
      const rows = data.order ?? data.orders ?? [];
      const ids = rows.map((r) => r.order_id);
      const seen = seenRef.current;

      if (seen === null) {
        seenRef.current = new Set(ids);
        setVersion((v) => v + 1);
      } else {
        const fresh = ids.filter((id) => !seen.has(id));
        const removed = [...seen].filter((id) => !ids.includes(id)).length;
        ids.forEach((id) => seen.add(id));

        if (fresh.length > 0) {
          setNewCount((n) => n + fresh.length);
          const message = fresh.length === 1 ? 'Có 1 đơn mới chờ phân công' : `Có ${fresh.length} đơn mới chờ phân công`;
          notifyRef.current('Đơn mới', message, 'info');
          if (soundRef.current) playNewOrderSound();
          if (typeof document !== 'undefined' && (document.hidden || !document.hasFocus())) {
            showBrowserNotification('Đơn mới chờ phân công', message, () => routerRef.current.push(PENDING_PATH));
          }
        }
        if (fresh.length > 0 || removed > 0) setVersion((v) => v + 1);
      }
      setPendingCount(ids.length);
    } catch {
      /* lỗi mạng tạm thời: giữ số liệu cũ, thử lại ở lần sau */
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  // hỏi định kỳ + hỏi ngay khi quay lại tab
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), PENDING_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [refresh]);

  // đang xem trang Phân công thì không cần đếm "mới" nữa
  useEffect(() => {
    if (pathname.startsWith(PENDING_PATH) && newCount > 0) setNewCount(0);
  }, [pathname, newCount]);

  const value = useMemo(
    () => ({ pendingCount, newCount, version, refresh, soundOn, setSoundOn, browserState, enableBrowserNotifications }),
    [pendingCount, newCount, version, refresh, soundOn, setSoundOn, browserState, enableBrowserNotifications],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePendingOrders = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePendingOrders must be used within PendingOrdersProvider');
  return ctx;
};
