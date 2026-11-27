'use client';

import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={`animate-spin text-accent ${className}`} aria-hidden />;
}

export function LoadingState({ text = 'Đang tải...' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-gray-500" role="status">
      <Spinner className="h-8 w-8" />
      <p className="text-sm">{text}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  showBack = false,
}: {
  message: string;
  onRetry?: () => void;
  showBack?: boolean;
}) {
  const router = useRouter();
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <p className="max-w-md text-sm text-red-600">{message}</p>
      <div className="flex gap-2">
        {onRetry && (
          <button className="btn btn-primary" onClick={onRetry}>
            Thử lại
          </button>
        )}
        {showBack && (
          <button className="btn btn-secondary" onClick={() => router.back()}>
            Quay lại
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <p className="py-16 text-center text-sm text-gray-500">{text}</p>;
}
