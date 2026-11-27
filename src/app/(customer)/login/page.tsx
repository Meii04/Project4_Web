'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Lock, User } from 'lucide-react';
import { AuthCard, FormError, IconInput } from '@/components/ui/AuthCard';
import { Spinner } from '@/components/ui/states';
import { useCustomerAuth } from '@/context/CustomerAuthContext';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiFetch } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isBootstrapping } = useCustomerAuth();
  const { success, notify } = useFeedback();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isBootstrapping && isAuthenticated) router.replace('/');
  }, [isBootstrapping, isAuthenticated, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ thông tin');
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await apiFetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (data.success && data.token) {
        login({
          token: String(data.token),
          userId: String(data.user_id),
          driverId: data.driver_id ? String(data.driver_id) : '',
        });
        success('Đăng nhập thành công!');
        router.replace('/');
      } else if (response.status >= 500) {
        setErrorMessage('Lỗi server. Vui lòng thử lại sau.');
      } else {
        setErrorMessage('Tên đăng nhập hoặc mật khẩu không đúng');
      }
    } catch {
      setErrorMessage('Lỗi kết nối. Vui lòng thử lại sau.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthCard subtitle="Đăng nhập vào tài khoản của bạn">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <IconInput
          icon={<User className="h-5 w-5" />}
          placeholder="Tên đăng nhập"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <IconInput
          icon={<Lock className="h-5 w-5" />}
          type="password"
          placeholder="Mật khẩu"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" className="btn btn-primary w-full py-3.5 text-lg" disabled={isLoading}>
          {isLoading ? (
            <>
              <Spinner className="h-5 w-5 !text-white" /> Đang đăng nhập...
            </>
          ) : (
            'Đăng nhập'
          )}
        </button>
        <FormError message={errorMessage} />
      </form>

      <div className="flex gap-3">
        <Link
          href="/signup"
          className="flex-1 rounded-xl border-2 border-white/30 bg-white/20 py-3.5 text-center font-semibold text-white hover:bg-white/30"
        >
          Đăng ký
        </Link>
        <button
          type="button"
          onClick={() => notify('Quên mật khẩu', 'Tính năng đang được phát triển')}
          className="flex-1 rounded-xl border-2 border-white/30 bg-white/20 py-3.5 font-semibold text-white hover:bg-white/30"
        >
          Quên mật khẩu
        </button>
      </div>
    </AuthCard>
  );
}
