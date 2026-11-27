'use client';

import { useState } from 'react';

/** Rút gọn tiền VND: 1,2 tỷ · 3,5 tr · 500 k */
export function compactVnd(n: number) {
  const abs = Math.abs(n);
  const f = (v: number, unit: string) => `${(Math.round(v * 10) / 10).toLocaleString('vi-VN')} ${unit}`;
  if (abs >= 1e9) return f(n / 1e9, 'tỷ');
  if (abs >= 1e6) return f(n / 1e6, 'tr');
  if (abs >= 1e3) return f(n / 1e3, 'k');
  return `${n}`;
}

const niceMax = (v: number) => {
  if (v <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp;
};

export type Series = { name: string; color: string };
export type BarDatum = { label: string; values: number[] };

/** Biểu đồ cột (1 hoặc nhiều chuỗi), thuần SVG, co giãn theo chiều rộng. */
export function BarChart({
  data,
  series,
  ariaLabel,
  formatValue = (n) => n.toLocaleString('vi-VN'),
  formatAxis = (n) => n.toLocaleString('vi-VN'),
  minMax = 1,
}: {
  data: BarDatum[];
  series: Series[];
  ariaLabel: string;
  formatValue?: (n: number) => string;
  formatAxis?: (n: number) => string;
  /** Giá trị trục Y tối thiểu — dùng 4 cho số đếm để các vạch luôn là số nguyên khi chưa có dữ liệu. */
  minMax?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 260, L = 52, R = 8, T = 10, B = 28;
  const innerW = W - L - R, innerH = H - T - B;
  const max = niceMax(Math.max(minMax, ...data.flatMap((d) => d.values)));
  const band = innerW / Math.max(data.length, 1);
  const barW = Math.min((band * 0.72) / series.length, 30);
  const groupW = barW * series.length;
  const labelStep = Math.ceil(data.length / 12);
  const y = (v: number) => T + innerH - (v / max) * innerH;
  const shown = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="mb-2 flex min-h-6 flex-wrap items-center gap-x-4 gap-y-1 text-sm" aria-live="polite">
        {shown ? (
          <>
            <span className="font-semibold text-gray-900">{shown.label}</span>
            {series.map((s, i) => (
              <span key={s.name} className="inline-flex items-center gap-1.5 text-gray-600">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
                {s.name}: <strong className="text-gray-900">{formatValue(shown.values[i] ?? 0)}</strong>
              </span>
            ))}
          </>
        ) : (
          series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5 text-gray-600">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
              {s.name}
            </span>
          ))
        )}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        {[0, 1, 2, 3, 4].map((i) => {
          const v = (max / 4) * i;
          return (
            <g key={i}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e5e7eb" strokeDasharray={i === 0 ? undefined : '3 3'} />
              <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">
                {formatAxis(v)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = L + band * i + band / 2;
          return (
            <g key={`${d.label}-${i}`}>
              <rect x={L + band * i} y={T} width={band} height={innerH} fill={hover === i ? '#f3f4f6' : 'transparent'} onMouseEnter={() => setHover(i)} onTouchStart={() => setHover(i)} />
              {d.values.map((v, si) => {
                const h = (v / max) * innerH;
                return (
                  <rect key={si} x={cx - groupW / 2 + si * barW} y={T + innerH - h} width={Math.max(barW - 1, 1)} height={h} rx={2} fill={series[si].color} pointerEvents="none" />
                );
              })}
              {i % labelStep === 0 && (
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7280">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export type DonutSegment = { label: string; value: number; color: string };

/** Biểu đồ vành khuyên + chú thích. */
export function Donut({ segments, centerLabel }: { segments: DonutSegment[]; centerLabel: string }) {
  segments = segments.map((s) => ({ ...s, value: Number.isFinite(s.value) ? s.value : 0 }));
  const total = segments.reduce((a, s) => a + s.value, 0);
  const r = 56, c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0" role="img" aria-label={`${centerLabel}: ${total}`}>
        <circle cx="80" cy="80" r={r} fill="none" stroke="#f3f4f6" strokeWidth="22" />
        {total > 0 &&
          segments.map((s) => {
            const len = (s.value / total) * c;
            const el = (
              <circle
                key={s.label}
                cx="80" cy="80" r={r} fill="none" stroke={s.color} strokeWidth="22"
                strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset}
                transform="rotate(-90 80 80)"
              />
            );
            offset += len;
            return el;
          })}
        <text x="80" y="82" textAnchor="middle" fontSize="28" fontWeight="700" fill="#111827">{total}</text>
        <text x="80" y="102" textAnchor="middle" fontSize="11" fill="#6b7280">{centerLabel}</text>
      </svg>
      <ul className="min-w-40 flex-1 space-y-2 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-gray-600">
              <span className="h-3 w-3 rounded-sm" style={{ background: s.color }} /> {s.label}
            </span>
            <span className="font-semibold text-gray-900">
              {s.value}
              <span className="ml-1 text-xs font-normal text-gray-400">({total ? Math.round((s.value / total) * 100) : 0}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}