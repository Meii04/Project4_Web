'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, Info, Route, Trash2, CheckCircle2 } from 'lucide-react';
import { PlaceSearchInput } from '@/components/booking/PlaceSearchInput';
import MapView, { type MapLine, type MapMarker } from '@/components/map/MapView';
import { PageHeader } from '@/components/ui/misc';
import { Spinner } from '@/components/ui/states';
import { useCustomerAuth } from '@/context/CustomerAuthContext';
import { useFeedback } from '@/context/FeedbackProvider';
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';
import { apiCall, apiFetch, errorMessage } from '@/lib/api';
import { isValidPhone, minutesToHms } from '@/lib/format';
import { fetchOsrmRoute, type LatLng, type RouteResult } from '@/lib/geo';

type Place = { position: LatLng; address: string };
type Pricing = { vehicle_type: string; base_fare: string; price_per_km: string };
type Target = 'start' | 'end';

const vnd = (n: number) => `${n.toLocaleString('vi-VN')} VNĐ`;

export default function BookingPage() {
  const router = useRouter();
  const { userId } = useCustomerAuth();
  const { error: notifyError, success, confirm } = useFeedback();

  const [start, setStart] = useState<Place | null>(null);
  const [end, setEnd] = useState<Place | null>(null);
  const [selecting, setSelecting] = useState<Target | null>(null);
  const [startText, setStartText] = useState('');
  const [endText, setEndText] = useState('');
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [weight, setWeight] = useState('');
  const [receiverTitle, setReceiverTitle] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [receiverPhoneError, setReceiverPhoneError] = useState('');
  const [pricing, setPricing] = useState<Pricing | null>(null);
  const [loadingPrice, setLoadingPrice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const totalPrice = useMemo(() => {
    if (!pricing || !route) return 0;
    return parseFloat(pricing.base_fare) + route.distanceKm * parseFloat(pricing.price_per_km);
  }, [pricing, route]);

  const setPoint = (target: Target, place: Place | null) => {
    if (target === 'start') setStart(place);
    else setEnd(place);
    setRoute(null); // điểm đổi → tuyến cũ không còn đúng
  };

  const setText = (target: Target, text: string) => (target === 'start' ? setStartText(text) : setEndText(text));

  const handleMapClick = ([lat, lng]: LatLng) => {
    if (!selecting) return;
    const address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    setPoint(selecting, { position: [lat, lng], address });
    setText(selecting, address);
    setSelecting(null);
  };

  // Gõ lại nội dung ô → điểm đã chọn trước đó không còn khớp, phải chọn lại một gợi ý
  const handleTextChange = (target: Target, text: string) => {
    setText(target, text);
    if ((target === 'start' ? start : end) !== null) setPoint(target, null);
  };

  const handleSelect = (target: Target, place: Place) => {
    setPoint(target, place);
    setText(target, place.address);
    setSelecting(null);
  };

  const handleClear = (target: Target) => {
    setPoint(target, null);
    setText(target, '');
  };

  const showRoute = async () => {
    if (!start || !end) return;
    setLoadingRoute(true);
    const result = await fetchOsrmRoute(start.position, end.position);
    setLoadingRoute(false);
    if (!result) {
      notifyError('Lỗi', 'Không thể tìm thấy tuyến đường. Vui lòng thử lại.');
      return;
    }
    setRoute(result);
  };

  const fetchPricing = useDebouncedCallback(async (value: string) => {
    if (!value.trim() || !(parseFloat(value) > 0)) {
      setPricing(null);
      return;
    }
    setLoadingPrice(true);
    try {
      const response = await apiCall(`/get-price-by-weight?weight=${encodeURIComponent(value)}`);
      const data = await response.json();
      if (data?.data) setPricing(data.data);
      else throw new Error('empty');
    } catch (err) {
      setPricing(null);
      notifyError('Lỗi', errorMessage(err, 'Không thể lấy thông tin giá. Vui lòng thử lại.'));
    } finally {
      setLoadingPrice(false);
    }
  }, 500);

  const onWeightChange = (value: string) => {
    setWeight(value);
    setPricing(null);
    fetchPricing(value);
  };

  const clearAll = () => {
    setStart(null);
    setEnd(null);
    setSelecting(null);
    setRoute(null);
    setWeight('');
    setReceiverTitle('');
    setReceiverPhone('');
    setReceiverPhoneError('');
    setPricing(null);
    setStartText('');
    setEndText('');
  };

  const canSubmit = Boolean(start && end && route);

  const submit = async () => {
    if (!start || !end || !route) {
      notifyError('Thông báo', 'Vui lòng chọn điểm bắt đầu, điểm kết thúc và hiển thị tuyến đường');
      return;
    }
    if (!weight.trim()) return notifyError('Thông báo', 'Vui lòng nhập trọng lượng');
    if (!pricing || totalPrice === 0) return notifyError('Thông báo', 'Vui lòng đợi thông tin giá được tải');
    if (!userId) return notifyError('Lỗi', 'Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.');
    if (!receiverTitle.trim()) return notifyError('Thông báo', 'Vui lòng nhập tên người nhận');
    if (!isValidPhone(receiverPhone)) {
      setReceiverPhoneError('Số điện thoại phải bắt đầu bằng 0 và có 10 chữ số');
      return notifyError('Thông báo', 'Vui lòng nhập số điện thoại người nhận hợp lệ');
    }

    const ok = await confirm({
      title: 'Xác nhận đặt đơn',
      message:
        `Khoảng cách: ${route.distanceKm.toFixed(2)} km\n` +
        `Thời gian dự kiến: ${Math.round(route.durationMin)} phút\n` +
        `Trọng lượng: ${weight} kg\n` +
        `Người nhận: ${receiverTitle.trim()} - ${receiverPhone}\n` +
        `Tổng tiền: ${vnd(Math.round(totalPrice))}\n\nBạn có muốn đặt đơn vận chuyển này?`,
    });
    if (!ok) return;

    try {
      setSubmitting(true);
      // Gửi toạ độ kèm địa chỉ đã chọn, để server không phải reverse-geocode (Nominatim hay lỗi DNS).
      const response = await apiFetch('/add-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          start_point: { latitude: start.position[0], longitude: start.position[1], address: start.address },
          end_point: { latitude: end.position[0], longitude: end.position[1], address: end.address },
          distance: route.distanceKm,
          estimated_time: minutesToHms(route.durationMin),
          total_price: Math.round(totalPrice),
          weight: parseFloat(weight),
          receiver_title: receiverTitle.trim(),
          receiver_phone: receiverPhone,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok || result.success) {
        success('Thành công', 'Đơn hàng đã được đặt thành công!');
        router.push('/schedule');
      } else {
        notifyError('Lỗi', result.message || result.error || 'Không thể đặt đơn hàng. Vui lòng thử lại.');
      }
    } catch {
      notifyError('Lỗi', 'Không thể kết nối đến server. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    if (start) list.push({ id: 'start', position: start.position, color: '#32CD32', title: 'Điểm bắt đầu', description: start.address });
    if (end) list.push({ id: 'end', position: end.position, color: '#FF0000', title: 'Điểm kết thúc', description: end.address });
    return list;
  }, [start, end]);

  const lines = useMemo<MapLine[]>(
    () => (route ? [{ id: 'route', positions: route.path, color: '#4A148C' }] : []),
    [route],
  );

  const fitKey = `${start?.position.join(',') ?? ''}|${end?.position.join(',') ?? ''}|${route ? 'route' : ''}`;

  return (
    <div>
      <PageHeader title="Đặt đơn vận chuyển" backHref="/" />

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="lg:sticky lg:top-20">
            <MapView
              markers={markers}
              lines={lines}
              fitKey={fitKey}
              onMapClick={selecting ? handleMapClick : undefined}
              picking={Boolean(selecting)}
              className="h-[50dvh] min-h-80 w-full"
            />
            {selecting && (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800" role="status">
                📍 Nhấp vào bản đồ để chọn {selecting === 'start' ? 'điểm bắt đầu' : 'điểm kết thúc'}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-3 lg:col-span-2">
          <div className="card space-y-3">
            <PlaceSearchInput
              label="Điểm bắt đầu"
              color="#32CD32"
              value={startText}
              onValueChange={(t) => handleTextChange('start', t)}
              onSelect={(p) => handleSelect('start', p)}
              onClear={() => handleClear('start')}
              mapPickActive={selecting === 'start'}
              onToggleMapPick={() => setSelecting(selecting === 'start' ? null : 'start')}
            />
            <PlaceSearchInput
              label="Điểm kết thúc"
              color="#FF0000"
              value={endText}
              onValueChange={(t) => handleTextChange('end', t)}
              onSelect={(p) => handleSelect('end', p)}
              onClear={() => handleClear('end')}
              mapPickActive={selecting === 'end'}
              onToggleMapPick={() => setSelecting(selecting === 'end' ? null : 'end')}
            />

            {((startText.trim() && !start) || (endText.trim() && !end)) && (
              <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Chọn một gợi ý trong danh sách (hoặc chọn trên bản đồ) để xác định vị trí chính xác.
              </p>
            )}

            {start && end && !route && (
              <button className="btn btn-brand w-full" onClick={showRoute} disabled={loadingRoute}>
                {loadingRoute ? <Spinner className="h-4 w-4 !text-white" /> : <Route className="h-4 w-4" />}
                Hiển thị tuyến đường
              </button>
            )}

            {route && (
              <div className="grid grid-cols-2 divide-x divide-gray-200 rounded-xl bg-purple-50 py-3 text-center">
                <div>
                  <p className="text-xs text-gray-500">Khoảng cách</p>
                  <p className="font-bold text-brand">{route.distanceKm.toFixed(2)} km</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Thời gian dự kiến</p>
                  <p className="font-bold text-brand">{Math.round(route.durationMin)} phút</p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full bg-orange-500" aria-hidden />
              <input
                className="input"
                type="number"
                min="0"
                inputMode="decimal"
                placeholder="Nhập trọng lượng (kg)"
                value={weight}
                onChange={(e) => onWeightChange(e.target.value)}
                aria-label="Trọng lượng (kg)"
              />
              {loadingPrice && <Spinner className="h-4 w-4" />}
            </div>
          </div>

          <div className="card space-y-3">
            <p className="text-sm font-bold">Thông tin người nhận</p>
            <label className="block text-sm font-medium">
              Tên người nhận
              <input
                className="input mt-1"
                placeholder="Họ tên hoặc tên cửa hàng"
                autoComplete="off"
                maxLength={100}
                value={receiverTitle}
                onChange={(e) => setReceiverTitle(e.target.value)}
              />
            </label>
            <label className="block text-sm font-medium">
              Số điện thoại người nhận
              <input
                className="input mt-1"
                type="tel"
                inputMode="numeric"
                placeholder="0xxxxxxxxx"
                autoComplete="off"
                value={receiverPhone}
                onChange={(e) => {
                  setReceiverPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                  setReceiverPhoneError('');
                }}
                aria-invalid={Boolean(receiverPhoneError)}
              />
              {receiverPhoneError && (
                <span role="alert" className="mt-1 block text-xs font-normal text-red-600">
                  {receiverPhoneError}
                </span>
              )}
            </label>
          </div>

          {pricing && (
            <div className="card space-y-1 text-sm">
              <p className="mb-1 flex items-center gap-2 font-bold">
                <Info className="h-4 w-4 text-blue-500" /> Thông tin giá
              </p>
              <p className="flex justify-between"><span className="text-gray-500">Loại xe:</span> <span className="font-medium">{pricing.vehicle_type}</span></p>
              <p className="flex justify-between"><span className="text-gray-500">Phí cơ bản:</span> <span className="font-medium">{vnd(parseFloat(pricing.base_fare))}</span></p>
              <p className="flex justify-between"><span className="text-gray-500">Giá/km:</span> <span className="font-medium">{vnd(parseFloat(pricing.price_per_km))}</span></p>
            </div>
          )}

          {totalPrice > 0 && pricing && route && (
            <div className="card border-accent bg-green-50 text-center">
              <p className="flex items-center justify-center gap-2 text-sm font-semibold text-gray-600">
                <CreditCard className="h-5 w-5 text-accent" /> Tổng tiền
              </p>
              <p className="text-2xl font-bold text-accent-dark">{vnd(Math.round(totalPrice))}</p>
              <p className="mt-1 text-xs text-gray-500">
                = {parseFloat(pricing.base_fare).toLocaleString('vi-VN')} + ({route.distanceKm.toFixed(2)} km ×{' '}
                {parseFloat(pricing.price_per_km).toLocaleString('vi-VN')})
              </p>
            </div>
          )}

          <div className="flex gap-3">
            <button className="btn btn-outline text-red-600" onClick={clearAll}>
              <Trash2 className="h-4 w-4" /> Xóa
            </button>
            <button className="btn btn-primary flex-1" onClick={submit} disabled={!canSubmit || submitting}>
              {submitting ? <Spinner className="h-4 w-4 !text-white" /> : <CheckCircle2 className="h-4 w-4" />}
              Xác nhận đặt đơn
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}