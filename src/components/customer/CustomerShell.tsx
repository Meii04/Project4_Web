'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Bell, CalendarDays, Home, Truck, User } from 'lucide-react';
import { useCustomerAuth } from '@/context/CustomerAuthContext';
import { LoadingState } from '@/components/ui/states';
import { CustomerProfileProvider } from '@/context/CustomerProfileContext';

const NAV = [
  { href: '/', label: 'Trang chủ', icon: Home },
  { href: '/schedule', label: 'Theo dõi', icon: CalendarDays },
  { href: '/notification', label: 'Thanh toán', icon: Bell },
  { href: '/account', label: 'Tài khoản', icon: User },
];

const isActive = (pathname: string, href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

export function CustomerShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isBootstrapping } = useCustomerAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isBootstrapping && !isAuthenticated) router.replace('/login');
  }, [isBootstrapping, isAuthenticated, router]);

  if (isBootstrapping || !isAuthenticated) {
    return <LoadingState text="Đang kiểm tra đăng nhập..." />;
  }

  return (
    <CustomerProfileProvider>
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-[1000] bg-gradient-to-r from-brand to-brand-light text-white shadow-md">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold">
            <Truck className="h-6 w-6" /> TransportApp
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(pathname, href) ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive(pathname, href) ? 'bg-white/25' : 'hover:bg-white/15'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 md:pb-10">{children}</main>

      <nav
        className="fixed inset-x-0 bottom-0 z-[1000] border-t-2 border-accent bg-white md:hidden"
        aria-label="Điều hướng chính"
      >
        <ul className="mx-auto flex max-w-md">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                    active ? 'text-accent' : 'text-gray-500'
                  }`}
                >
                  <Icon className="h-6 w-6" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
    </CustomerProfileProvider>
  );
}
