'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { KeyRound, Lock, Phone, RotateCcw, User } from 'lucide-react';
import { AuthCard, FormError, IconInput } from '@/components/ui/AuthCard';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { apiCall, apiFetch } from '@/lib/api';

const PHONE_ERROR = 'Số điện thoại phải bắt đầu bằng 0 và có 10 chữ số';
const isValidPhone = (phone: string) => /^0\d{9}$/.test(phone);

export default function SignUpPage() {
  const router = useRouter();
  const { error, success } = useFeedback();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const [otp, setOtp] = useState('');
  const [isOtpLoading, setIsOtpLoading] = useState(false);

  const validatePhoneLater = useDebouncedCallback((value: string) => {
    setPhoneError(value && !isValidPhone(value) ? PHONE_ERROR : '');
  }, 800);

  const handlePhoneChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 10);
    setPhone(digits);
    setPhoneError('');
    validatePhoneLater(digits);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password || !confirmPassword || !phone) {
      error('Lỗi', 'Vui lòng nhập đầy đủ thông tin');
      return;
    }
    if (password !== confirmPassword) {
      error('Lỗi', 'Mật khẩu xác nhận không khớp');
      return;
    }
    if (!isValidPhone(phone)) {
      setPhoneError(PHONE_ERROR);
      return;
    }

    setIsLoading(true);
    try {
      await apiCall('/otp-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      setOtp('');
      setShowOtp(true);
    } catch {
      error('Lỗi', 'Không thể gửi mã OTP. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpConfirm = async () => {
    if (!otp) {
      error('Lỗi', 'Vui lòng nhập mã OTP');
      return;
    }

    setIsOtpLoading(true);
    try {
      const verify = await apiFetch('/otp-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp }),
      });
      const verifyData = await verify.json().catch(() => ({}));
      if (!verifyData.success) {
        error('Lỗi', 'Mã OTP không đúng hoặc đã hết hạn');
        return;
      }

      const add = await apiFetch('/add-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, phone, password_hash: password }),
      });
      const addData = await add.json().catch(() => ({}));

      if (addData.success || addData.message?.includes('added successfully')) {
        setShowOtp(false);
        success('Thành công', 'Đăng ký thành công! Vui lòng đăng nhập.');
        router.push('/login');
      } else {
        error('Lỗi', addData.error || 'Không thể tạo tài khoản. Vui lòng thử lại.');
      }
    } catch {
      error('Lỗi', 'Có lỗi xảy ra. Vui lòng thử lại.');
    } finally {
      setIsOtpLoading(false);
    }
  };

  return (
    <AuthCard subtitle="Tạo tài khoản mới">
      <form onSubmit={handleSignUp} className="space-y-4" noValidate>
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
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <IconInput
          icon={<RotateCcw className="h-5 w-5" />}
          type="password"
          placeholder="Xác nhận mật khẩu"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
        <IconInput
          icon={<Phone className="h-5 w-5" />}
          type="tel"
          inputMode="numeric"
          placeholder="Số điện thoại"
          autoComplete="tel"
          value={phone}
          onChange={(e) => handlePhoneChange(e.target.value)}
        />
        <FormError message={phoneError} />

        <button type="submit" className="btn btn-primary w-full py-3.5 text-lg" disabled={isLoading}>
          {isLoading ? (
            <>
              <Spinner className="h-5 w-5 !text-white" /> Đang gửi OTP...
            </>
          ) : (
            'Đăng ký'
          )}
        </button>
      </form>

      <Link
        href="/login"
        className="block rounded-xl border-2 border-white/30 bg-white/20 py-3.5 text-center font-semibold text-white hover:bg-white/30"
      >
        Đăng nhập
      </Link>

      <Modal
        open={showOtp}
        onClose={() => setShowOtp(false)}
        title="Xác thực OTP"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowOtp(false)}>
              Hủy
            </button>
            <button className="btn btn-primary" onClick={handleOtpConfirm} disabled={isOtpLoading}>
              {isOtpLoading ? 'Đang xác thực...' : 'Xác nhận'}
            </button>
          </>
        }
      >
        <p className="mb-4 text-sm text-gray-600">Nhập mã OTP đã gửi đến số {phone}</p>
        <label className="flex items-center gap-3 rounded-xl border-2 border-accent px-4 py-3">
          <KeyRound className="h-5 w-5 text-accent" />
          <input
            className="w-full bg-transparent text-lg tracking-widest outline-none"
            inputMode="numeric"
            maxLength={6}
            placeholder="Nhập mã OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && handleOtpConfirm()}
            autoFocus
          />
        </label>
      </Modal>
    </AuthCard>
  );
}
