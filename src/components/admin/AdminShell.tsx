'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Bell, BellOff, Banknote, ClipboardList, LayoutDashboard, LogOut, Package, Truck, User, Users, Volume2, VolumeX } from 'lucide-react';
import { LoadingState } from '@/components/ui/states';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { useFeedback } from '@/context/FeedbackProvider';
import { PendingOrdersProvider, usePendingOrders } from '@/context/PendingOrdersContext';

const NAV = [
  { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/admin/vehicles', label: 'Xe', icon: Truck },
  { href: '/admin/drivers', label: 'Tài xế', icon: Users },
  { href: '/admin/pending-orders', label: 'Phân công', icon: ClipboardList },
  { href: '/admin/orders', label: 'Đơn hàng', icon: Package },
  { href: '/admin/salary', label: 'Lương', icon: Banknote },
  { href: '/admin/account', label: 'Tài khoản', icon: User },
];

const active = (path: string, href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));

/** Số đơn chờ phân công cạnh mục "Phân công"; nổi bật khi có đơn mới chưa xem. */
function PendingBadge({ className = '' }: { className?: string }) {
  const { pendingCount, newCount } = usePendingOrders();
  if (!pendingCount) return null;
  return (
    <span
      className={`ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-5 ${
        newCount > 0 ? 'animate-pulse bg-accent text-white' : 'bg-white/30 text-white'
      } ${className}`}
      title={newCount > 0 ? `${newCount} đơn mới chờ phân công` : `${pendingCount} đơn chờ phân công`}
    >
      {pendingCount}
      <span className="sr-only"> đơn chờ phân công{newCount > 0 ? `, ${newCount} đơn mới` : ''}</span>
    </span>
  );
}

/** Bật/tắt âm báo và xin quyền thông báo trình duyệt khi có đơn mới. */
function AlertSettings() {
  const { soundOn, setSoundOn, browserState, enableBrowserNotifications } = usePendingOrders();
  const row = 'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-white/15';
  return (
    <div className="mb-2 space-y-0.5 border-t border-white/20 pt-2">
      <button type="button" className={row} onClick={() => setSoundOn(!soundOn)} aria-pressed={soundOn}>
        {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        Âm báo đơn mới: {soundOn ? 'Bật' : 'Tắt'}
      </button>
      {browserState !== 'unsupported' && (
        <button
          type="button"
          className={`${row} disabled:cursor-default disabled:opacity-70 disabled:hover:bg-transparent`}
          onClick={() => void enableBrowserNotifications()}
          disabled={browserState !== 'default'}
          title={browserState === 'denied' ? 'Đã bị chặn — hãy cho phép thông báo trong cài đặt của trình duyệt' : undefined}
        >
          {browserState === 'granted' ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          {browserState === 'granted'
            ? 'Thông báo trình duyệt: Bật'
            : browserState === 'denied'
              ? 'Thông báo trình duyệt: Bị chặn'
              : 'Bật thông báo trình duyệt'}
        </button>
      )}
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAdminAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace('/admin/login');
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) return <LoadingState text="Đang kiểm tra xác thực..." />;

  // Chỉ theo dõi đơn mới khi đã đăng nhập
  return (
    <PendingOrdersProvider>
      <AdminLayout>{children}</AdminLayout>
    </PendingOrdersProvider>
  );
}

function AdminLayout({ children }: { children: React.ReactNode }) {
  const { logout } = useAdminAuth();
  const { confirm } = useFeedback();
  const { soundOn, setSoundOn } = usePendingOrders();
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = async () => {
    const ok = await confirm({ title: 'Đăng xuất', message: 'Bạn có chắc chắn muốn đăng xuất?', confirmText: 'Đăng xuất', destructive: true });
    if (ok) {
      logout();
      router.replace('/admin/login');
    }
  };

  return (
    <div className="min-h-dvh md:flex">
      <aside className="hidden w-60 shrink-0 flex-col bg-gradient-to-b from-brand to-brand-light text-white md:flex">
        <div className="sticky top-0 flex h-dvh flex-col p-4">
          <Link href="/admin" className="mb-6 flex items-center gap-2 text-lg font-bold">
            <Truck className="h-6 w-6" /> Quản trị
          </Link>
          <nav className="flex-1 space-y-1" aria-label="Điều hướng quản trị">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={active(pathname, href) ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active(pathname, href) ? 'bg-white/25' : 'hover:bg-white/15'}`}
              >
                <Icon className="h-4 w-4" /> {label}
                {href === '/admin/pending-orders' && <PendingBadge />}
              </Link>
            ))}
          </nav>
          <AlertSettings />
          <button onClick={handleLogout} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-white/15">
            <LogOut className="h-4 w-4" /> Đăng xuất
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-[1000] bg-gradient-to-r from-brand to-brand-light text-white md:hidden">
          <div className="flex h-12 items-center justify-between px-4 font-bold">
            <span>Quản trị</span>
            <div className="flex items-center gap-4">
              <button onClick={() => setSoundOn(!soundOn)} aria-label={soundOn ? 'Tắt âm báo đơn mới' : 'Bật âm báo đơn mới'} aria-pressed={soundOn}>
                {soundOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
              </button>
              <button onClick={handleLogout} aria-label="Đăng xuất"><LogOut className="h-5 w-5" /></button>
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-2 pb-2" aria-label="Điều hướng quản trị">
            {NAV.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${active(pathname, href) ? 'bg-white text-brand' : 'bg-white/15'}`}
              >
                {label}
                {href === '/admin/pending-orders' && <PendingBadge className="!ml-0 !bg-accent" />}
              </Link>
            ))}
          </nav>
        </header>
        <main className="w-full min-w-0 px-3 py-6 md:px-5">{children}</main>
      </div>
    </div>
  );
}
