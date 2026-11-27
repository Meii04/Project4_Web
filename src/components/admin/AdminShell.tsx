'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Banknote, ClipboardList, LayoutDashboard, LogOut, Package, Truck, User, Users } from 'lucide-react';
import { LoadingState } from '@/components/ui/states';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { useFeedback } from '@/context/FeedbackProvider';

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

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, logout } = useAdminAuth();
  const { confirm } = useFeedback();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace('/admin/login');
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) return <LoadingState text="Đang kiểm tra xác thực..." />;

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
              </Link>
            ))}
          </nav>
          <button onClick={handleLogout} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-white/15">
            <LogOut className="h-4 w-4" /> Đăng xuất
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-[1000] bg-gradient-to-r from-brand to-brand-light text-white md:hidden">
          <div className="flex h-12 items-center justify-between px-4 font-bold">
            <span>Quản trị</span>
            <button onClick={handleLogout} aria-label="Đăng xuất"><LogOut className="h-5 w-5" /></button>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-2 pb-2" aria-label="Điều hướng quản trị">
            {NAV.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${active(pathname, href) ? 'bg-white text-brand' : 'bg-white/15'}`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
