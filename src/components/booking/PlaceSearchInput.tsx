'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Crosshair, MapPin, X } from 'lucide-react';
import { Spinner } from '@/components/ui/states';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { errorMessage } from '@/lib/api';
import { searchPlaces, type LatLng, type PlaceResult } from '@/lib/geo';

export type PickedPlace = { position: LatLng; address: string };

/**
 * Ô nhập địa điểm có gợi ý ngay bên dưới (autocomplete): gõ trực tiếp vào ô, chọn một gợi ý
 * bằng chuột hoặc bàn phím (↑ ↓ Enter, Esc để đóng). Có nút chọn điểm trực tiếp trên bản đồ.
 */
export function PlaceSearchInput({
  label,
  color,
  value,
  onValueChange,
  onSelect,
  onClear,
  mapPickActive,
  onToggleMapPick,
}: {
  label: string;
  color: string;
  /** Nội dung ô nhập (do trang cha quản lí để đồng bộ với điểm đã chọn) */
  value: string;
  onValueChange: (text: string) => void;
  onSelect: (place: PickedPlace) => void;
  onClear: () => void;
  mapPickActive: boolean;
  onToggleMapPick: () => void;
}) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0); // chỉ nhận kết quả của lần tìm mới nhất
  const latestTextRef = useRef('');

  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchedFor, setSearchedFor] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);

  const reset = () => {
    requestRef.current += 1;
    setResults([]);
    setSearching(false);
    setSearchError('');
    setSearchedFor('');
    setHighlight(-1);
    setOpen(false);
  };

  const runSearch = useDebouncedCallback(async (text: string) => {
    if (text !== latestTextRef.current) return; // người dùng đã sửa tiếp / xóa
    const id = ++requestRef.current;
    setSearching(true);
    setSearchError('');
    try {
      const found = await searchPlaces(text);
      if (id !== requestRef.current) return;
      setResults(found);
      setSearchedFor(text);
      setHighlight(-1);
      setOpen(true);
    } catch (err) {
      if (id !== requestRef.current) return;
      setResults([]);
      setSearchError(errorMessage(err, 'Không thể tìm kiếm địa điểm.'));
      setOpen(true);
    } finally {
      if (id === requestRef.current) setSearching(false);
    }
  }, 500);

  const handleChange = (text: string) => {
    latestTextRef.current = text;
    onValueChange(text);
    if (text.trim().length < 3) {
      reset();
      return;
    }
    runSearch(text);
  };

  const select = (result: PlaceResult) => {
    reset();
    const address = result.display_name;
    latestTextRef.current = address;
    onSelect({ position: [parseFloat(result.lat), parseFloat(result.lon)], address });
  };

  const clear = () => {
    latestTextRef.current = '';
    reset();
    onClear();
  };

  // Đóng danh sách gợi ý khi bấm ra ngoài
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => (h + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => (h <= 0 ? results.length - 1 : h - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      select(results[highlight >= 0 ? highlight : 0]);
    }
  };

  const showEmpty = !searching && !searchError && results.length === 0 && searchedFor !== '' && searchedFor === value;
  const showList = open && (results.length > 0 || Boolean(searchError) || showEmpty);

  return (
    <div ref={wrapRef} className="flex items-center gap-2">
      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} aria-hidden />

      <div className="relative min-w-0 flex-1">
        <input
          className="input pr-16"
          role="combobox"
          aria-label={label}
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={highlight >= 0 ? `${listId}-${highlight}` : undefined}
          autoComplete="off"
          placeholder={`${label} — gõ địa chỉ để tìm`}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
          onKeyDown={onKeyDown}
        />

        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
          {searching && <Spinner className="h-4 w-4" />}
          {value && (
            <button type="button" onClick={clear} aria-label={`Xóa ${label.toLowerCase()}`} className="text-gray-400 hover:text-gray-600">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {showList && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
            {searchError ? (
              <p role="alert" className="px-3 py-2.5 text-sm text-red-600">
                {searchError}
              </p>
            ) : showEmpty ? (
              <p className="px-3 py-2.5 text-sm text-gray-500">Không tìm thấy địa điểm phù hợp.</p>
            ) : (
              <ul id={listId} role="listbox" aria-label={`Gợi ý ${label.toLowerCase()}`} className="max-h-60 divide-y divide-gray-100 overflow-y-auto">
                {results.map((r, i) => (
                  <li
                    key={`${r.lat}-${r.lon}-${i}`}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === highlight}
                    onMouseDown={(e) => e.preventDefault()} // giữ focus ở ô nhập
                    onClick={() => select(r)}
                    onMouseEnter={() => setHighlight(i)}
                    className={`flex cursor-pointer items-start gap-2 px-3 py-2.5 text-sm ${i === highlight ? 'bg-green-50' : 'hover:bg-gray-50'}`}
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    <span className="line-clamp-2">{r.display_name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        className={`btn px-3 ${mapPickActive ? 'bg-accent text-white' : 'btn-outline'}`}
        onClick={onToggleMapPick}
        aria-pressed={mapPickActive}
        aria-label={`Chọn ${label.toLowerCase()} trên bản đồ`}
        title="Chọn trên bản đồ"
      >
        <Crosshair className="h-4 w-4" style={{ color: mapPickActive ? undefined : color }} />
      </button>
    </div>
  );
}