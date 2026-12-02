'use client';

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react';

export type Column<T> = {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  /** Có sortValue thì cột bấm sắp xếp được. */
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  className?: string;
};

type Sort = { key: string; dir: 'asc' | 'desc' };

const alignClass = { left: 'text-left', right: 'text-right', center: 'text-center' };

/** Bảng có sắp xếp, phân trang và dòng tổng (footer luôn tính trên toàn bộ dữ liệu đã lọc). */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  defaultSort,
  pageSizes = [10, 20, 50],
  footer,
  emptyText = 'Không có dữ liệu',
  minWidth = 760,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  defaultSort?: Sort;
  pageSizes?: number[];
  footer?: React.ReactNode;
  emptyText?: string;
  minWidth?: number;
}) {
  const [sort, setSort] = useState<Sort | null>(defaultSort ?? null);
  const [pageSize, setPageSize] = useState(pageSizes[0]);
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sort?.key);
    if (!sort || !col?.sortValue) return rows;
    const get = col.sortValue;
    const factor = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * factor;
      return String(x).localeCompare(String(y), 'vi') * factor;
    });
  }, [rows, columns, sort]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages);
  const start = (current - 1) * pageSize;
  const visible = sorted.slice(start, start + pageSize);

  const toggleSort = (key: string) => {
    setPage(1);
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }));
  };

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-sm" style={{ minWidth: 0 }}>
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={`px-2 py-2 font-semibold ${alignClass[c.align ?? 'left']}`}  
                  >
                    {c.sortValue ? (
                      <button
                        onClick={() => toggleSort(c.key)}
                        className={`inline-flex items-center gap-1 uppercase hover:text-brand ${active ? 'text-brand' : ''}`}
                      >
                        {c.header}
                        {active ? (
                          sort!.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ChevronsUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-12 text-center text-gray-500">
                  {emptyText}
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`border-t border-gray-100 hover:bg-green-50/40 ${onRowClick ? 'cursor-pointer' : ''}`}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-3 py-2.5 align-top ${alignClass[c.align ?? 'left']} ${c.className ?? ''}`}>
                      <div className="break-words">{c.render(row)}</div>
                      
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {footer && rows.length > 0 && <tfoot className="border-t-2 border-brand/30 bg-gray-50 font-semibold">{footer}</tfoot>}
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
        <p>
          {sorted.length === 0 ? '0 dòng' : `${start + 1}–${Math.min(start + pageSize, sorted.length)} / ${sorted.length} dòng`}
        </p>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5">
            <span className="hidden sm:inline">Số dòng/trang</span>
            <select
              className="input w-auto py-1"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {pageSizes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-outline px-2 py-1" onClick={() => setPage(current - 1)} disabled={current <= 1} aria-label="Trang trước">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-16 text-center">
            {current} / {pages}
          </span>
          <button className="btn btn-outline px-2 py-1" onClick={() => setPage(current + 1)} disabled={current >= pages} aria-label="Trang sau">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}   