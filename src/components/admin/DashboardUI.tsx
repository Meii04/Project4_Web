'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui/states';
import { errorMessage } from '@/lib/api';
import type { Period, PeriodMode } from '@/lib/dashboardApi';

/** Tải dữ liệu khi `deps` đổi; bỏ qua kết quả của lần gọi cũ. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    load()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(errorMessage(e, 'Không thể tải dữ liệu')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error };
}

const MODES: { value: PeriodMode; label: string }[] = [
  { value: 'month', label: 'Tháng' },
  { value: 'year', label: 'Năm' },
  { value: 'all', label: 'Toàn thời gian' },
];

export const yearOptions = () => {
  const cur = new Date().getFullYear();
  return Array.from({ length: cur - 2020 + 1 }, (_, i) => cur - i);
};

export const periodText = (p: Period) =>
  p.mode === 'month' ? `Tháng ${p.month}/${p.year}` : p.mode === 'year' ? `Năm ${p.year}` : 'Toàn thời gian';
export const unitText = (p: Period) => (p.mode === 'month' ? 'theo ngày' : p.mode === 'year' ? 'theo tháng' : 'theo năm');

export function MonthYearSelect({
  month,
  year,
  onChange,
}: {
  month: number;
  year: number;
  onChange: (month: number, year: number) => void;
}) {
  return (
    <div className="flex gap-2">
      <select aria-label="Chọn tháng" className="input w-auto py-1.5" value={month} onChange={(e) => onChange(Number(e.target.value), year)}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <option key={m} value={m}>
            Tháng {m}
          </option>
        ))}
      </select>
      <select aria-label="Chọn năm" className="input w-auto py-1.5" value={year} onChange={(e) => onChange(month, Number(e.target.value))}>
        {yearOptions().map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}

export function PeriodControl({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Khoảng thời gian" className="inline-flex rounded-xl bg-gray-100 p-1">
        {MODES.map((m) => (
          <button
            key={m.value}
            onClick={() => onChange({ ...value, mode: m.value })}
            aria-pressed={value.mode === m.value}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              value.mode === m.value ? 'bg-white text-brand shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {value.mode === 'month' && (
        <MonthYearSelect month={value.month} year={value.year} onChange={(month, year) => onChange({ ...value, month, year })} />
      )}
      {value.mode === 'year' && (
        <select aria-label="Chọn năm" className="input w-auto py-1.5" value={value.year} onChange={(e) => onChange({ ...value, year: Number(e.target.value) })}>
          {yearOptions().map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function CardState({ loading, error, children }: { loading: boolean; error: string | null; children: React.ReactNode }) {
  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center" role="status">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }
  if (error) return <p className="py-10 text-center text-sm text-red-600">{error}</p>;
  return <>{children}</>;
}

export function Stat({ label, value, tone = 'text-gray-900' }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-xl bg-gray-50 px-4 py-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`mt-0.5 text-xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

export function Kpi({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 truncate text-2xl font-bold text-brand">{value}</p>
      {hint && <p className="mt-1 truncate text-xs text-gray-400">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card block transition-colors hover:border-accent">
      {body}
    </Link>
  ) : (
    <div className="card">{body}</div>
  );
}