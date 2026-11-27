import { CustomerShell } from '@/components/customer/CustomerShell';

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return <CustomerShell>{children}</CustomerShell>;
}
