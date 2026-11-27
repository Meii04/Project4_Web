'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Lock, User } from 'lucide-react';
import { AuthCard, FormError, IconInput } from '@/components/ui/AuthCard';
import { Spinner } from '@/components/ui/states';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiFetch } from '@/lib/api';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading: booting } = useAdminAuth();
  const { notify } = useFeedback();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!booting && isAuthenticated) router.replace('/admin');
  }, [booting, isAuthenticated, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return setErrorMessage('Vui lòng nhập đầy đủ thông tin');
    setLoading(true);
    setErrorMessage('');
    try {
      const response = await apiFetch('/login-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (data.success && data.token && data.data) {
        login(String(data.token), String(data.data.user_id), String(data.data.admin_id));
        router.replace('/admin');
      } else if (response.status >= 500) {
        setErrorMessage('Lỗi server. Vui lòng thử lại sau.');
      } else {
        setErrorMessage('Tên đăng nhập hoặc mật khẩu không đúng');
      }
    } catch {
      setErrorMessage('Lỗi kết nối. Vui lòng thử lại sau.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard subtitle="Đăng nhập quản trị viên">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <IconInput icon={<User className="h-5 w-5" />} placeholder="Tên đăng nhập" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <IconInput icon={<Lock className="h-5 w-5" />} type="password" placeholder="Mật khẩu" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="submit" className="btn btn-primary w-full py-3.5 text-lg" disabled={loading}>
          {loading ? <><Spinner className="h-5 w-5 !text-white" /> Đang đăng nhập...</> : 'Đăng nhập'}
        </button>
        <FormError message={errorMessage} />
      </form>
      <button
        type="button"
        onClick={() => notify('Quên mật khẩu', 'Tính năng đang được phát triển')}
        className="w-full rounded-xl border-2 border-white/30 bg-white/20 py-3.5 font-semibold text-white hover:bg-white/30"
      >
        Quên mật khẩu
      </button>
    </AuthCard>
  );
}
