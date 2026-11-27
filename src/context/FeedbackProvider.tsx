'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, XCircle } from 'lucide-react';

type Variant = 'success' | 'error' | 'info';
type Toast = { id: number; title: string; message?: string; variant: Variant };

type ConfirmOptions = {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
};

type FeedbackContextValue = {
  /** Thay cho Alert.alert(title, message) */
  notify: (title: string, message?: string, variant?: Variant) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  /** Thay cho Alert.alert với 2 nút. Trả về true nếu người dùng xác nhận. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const FeedbackContext = createContext<FeedbackContextValue | undefined>(undefined);

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const idRef = useRef(0);

  const notify = useCallback((title: string, message?: string, variant: Variant = 'info') => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, title, message, variant }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current?.(false);
      resolverRef.current = resolve;
      setDialog(options);
    });
  }, []);

  const close = (result: boolean) => {
    resolverRef.current?.(result);
    resolverRef.current = null;
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog]);

  const value = useMemo<FeedbackContextValue>(
    () => ({
      notify,
      success: (title, message) => notify(title, message, 'success'),
      error: (title, message) => notify(title, message, 'error'),
      confirm,
    }),
    [notify, confirm],
  );

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <div className="pointer-events-none fixed inset-x-0 top-4 z-[2000] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => {
          const Icon = t.variant === 'success' ? CheckCircle2 : t.variant === 'error' ? XCircle : Info;
          const color =
            t.variant === 'success' ? 'text-green-600' : t.variant === 'error' ? 'text-red-600' : 'text-brand';
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-lg"
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${color}`} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">{t.title}</p>
                {t.message && <p className="mt-0.5 whitespace-pre-line text-sm text-gray-600">{t.message}</p>}
              </div>
            </div>
          );
        })}
      </div>

      {dialog && (
        <div
          className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => close(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-gray-900">{dialog.title}</h2>
            {dialog.message && (
              <p className="mt-2 whitespace-pre-line text-sm text-gray-600">{dialog.message}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn btn-secondary" onClick={() => close(false)}>
                {dialog.cancelText ?? 'Hủy'}
              </button>
              <button
                className={`btn ${dialog.destructive ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => close(true)}
                autoFocus
              >
                {dialog.confirmText ?? 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export const useFeedback = () => {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used within FeedbackProvider');
  return ctx;
};
