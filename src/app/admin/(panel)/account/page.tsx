'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { LogOut, Mail, Phone, UserCircle2 } from 'lucide-react';
import { InfoRow, PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useAdminAuth } from '@/context/AdminAuthContext';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiGet } from '@/lib/api';

type Admin = { admin_id: string; full_name?: string; email?: string; phone?: string };

export default function AdminAccountPage() {
  const router = useRouter();
  const { user, logout } = useAdminAuth();
  const { confirm } = useFeedback();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<{ admin?: Admin }>(`/get-user-by-id?user_id=${user.user_id}`);
      if (!data.admin) throw new Error('empty');
      setAdmin(data.admin);
    } catch {
      setError('Không thể tải thông tin người dùng');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLogout = async () => {
    const ok = await confirm({ title: 'Đăng xuất', message: 'Bạn có chắc chắn muốn đăng xuất?', confirmText: 'Đăng xuất', destructive: true });
    if (ok) {
      logout();
      router.replace('/admin/login');
    }
  };

  if (loading) return <LoadingState text="Đang tải thông tin..." />;
  if (error || !admin) return <ErrorState message={error ?? 'Không có dữ liệu'} onRetry={load} />;

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Tài khoản quản trị" />
      <div className="card mb-4 flex items-center gap-4">
        <UserCircle2 className="h-14 w-14 text-brand" />
        <p className="text-lg font-bold">{admin.full_name || 'N/A'}</p>
      </div>
      <div className="card mb-4">
        <InfoRow label="Email" value={<span className="inline-flex items-center gap-1.5"><Mail className="h-4 w-4 text-brand" />{admin.email || 'N/A'}</span>} />
        <InfoRow label="Số điện thoại" value={<span className="inline-flex items-center gap-1.5"><Phone className="h-4 w-4 text-brand" />{admin.phone || 'N/A'}</span>} />
        <InfoRow label="Admin ID" value={admin.admin_id} />
      </div>
      <button className="btn btn-danger w-full py-3.5" onClick={handleLogout}>
        <LogOut className="h-5 w-5" /> Đăng xuất
      </button>
    </div>
  );
}
