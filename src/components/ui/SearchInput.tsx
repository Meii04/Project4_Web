'use client';

import { Search, X } from 'lucide-react';
import { Spinner } from './states';

export function SearchInput({
  value,
  onChange,
  onClear,
  placeholder,
  loading,
}: {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder: string;
  loading?: boolean;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        className="input pl-10 pr-16"
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
        {loading && <Spinner className="h-4 w-4" />}
        {value && (
          <button type="button" onClick={onClear} aria-label="Xóa tìm kiếm" className="text-gray-400 hover:text-gray-600">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
