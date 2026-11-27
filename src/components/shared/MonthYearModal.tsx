'use client';

import { Modal } from '@/components/ui/Modal';

export function MonthYearModal({
  open,
  onClose,
  title,
  month,
  year,
  onChange,
  confirmText,
  onConfirm,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  month: number;
  year: number;
  onChange: (month: number, year: number) => void;
  confirmText?: string;
  onConfirm?: () => void;
  busy?: boolean;
}) {
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();
  const years = Array.from({ length: curYear - 2020 + 1 }, (_, i) => curYear - i);

  const changeYear = (y: number) => onChange(y === curYear && month > curMonth ? curMonth : month, y);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {onConfirm ? 'Hủy' : 'Đóng'}
          </button>
          {onConfirm && (
            <button className="btn btn-primary" onClick={onConfirm} disabled={busy}>
              {confirmText ?? 'Xác nhận'}
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          Tháng
          <select className="input mt-1" value={month} onChange={(e) => onChange(Number(e.target.value), year)}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m} disabled={year === curYear && m > curMonth}>
                Tháng {m}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Năm
          <select className="input mt-1" value={year} onChange={(e) => changeYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-4 rounded-xl bg-gray-50 p-3 text-center text-sm">
        Đã chọn: <strong>Tháng {month}/{year}</strong>
      </p>
    </Modal>
  );
}
