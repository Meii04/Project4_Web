import { CustomerAuthProvider } from '@/context/CustomerAuthContext';

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return <CustomerAuthProvider>{children}</CustomerAuthProvider>;
}
