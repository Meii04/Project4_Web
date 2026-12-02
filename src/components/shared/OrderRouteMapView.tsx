'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import MapView, { type MapLine, type MapMarker } from '@/components/map/MapView';
import { PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState, Spinner } from '@/components/ui/states';
import { useFeedback } from '@/context/FeedbackProvider';
import { apiCall, apiGet, errorMessage } from '@/lib/api';
import { fetchOsrmRoute, straightLine, type LatLng } from '@/lib/geo';
import type { DriverLocation } from '@/lib/types';

type RouteData = {
  order_id: string;
  user_phone: string;
  route_id: string;
  latitude_start: string;
  longtitude_start: string;
  latitude_end: string;
  longtitude_end: string;
  vehicle_id: string | null;
  status_name: string;
};

const REFRESH_MS = 60_000;

export function OrderRouteMapView({ orderId, backHref }: { orderId: string; backHref: string }) {
  const { error: notifyError } = useFeedback();
  const [route, setRoute] = useState<RouteData | null>(null);
  const [path, setPath] = useState<LatLng[]>([]);
  const [showRoute, setShowRoute] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingPath, setLoadingPath] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vehicleLocation, setVehicleLocation] = useState<DriverLocation | null>(null);
  const [plate, setPlate] = useState<string | null>(null);

  const vehicleId = route?.vehicle_id ?? null;
  const vehicleLabel = plate || vehicleId;

  const fetchVehicleLocation = useCallback(async (id: string) => {
    try {
      const response = await apiCall(`/gps-tracking/${id}`);
      const data = await response.json();
      const latest: DriverLocation | undefined = data?.data?.[0];
      if (data?.success && latest?.latitude && latest?.longitude) setVehicleLocation(latest);
    } catch {
      /* chưa có vị trí xe — bỏ qua */
    }
  }, []);

  const loadRoute = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiCall(`/get-order-route-by-id?order_id=${orderId}`);
      const data = await response.json();
      if (data?.success && data?.data) setRoute(data.data);
      else setError('Không tìm thấy dữ liệu tuyến đường cho đơn hàng này');
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải tuyến đường'));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadRoute();
  }, [loadRoute]);

  useEffect(() => {
    if (!vehicleId) return;
    void fetchVehicleLocation(vehicleId);
    const timer = setInterval(() => void fetchVehicleLocation(vehicleId), REFRESH_MS);
    return () => clearInterval(timer);
  }, [vehicleId, fetchVehicleLocation]);

  useEffect(() => {
    if (!vehicleId) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await apiGet<{ vehicle?: { plate_number?: string } }>(`/get-vehicle-detail/${vehicleId}`);
        const next = data.vehicle?.plate_number?.trim();
        if (!cancelled) setPlate(next || null);
      } catch {
        if (!cancelled) setPlate(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vehicleId]);

  const start = useMemo<LatLng | null>(
    () => (route ? [parseFloat(route.latitude_start), parseFloat(route.longtitude_start)] : null),
    [route],
  );
  const end = useMemo<LatLng | null>(
    () => (route ? [parseFloat(route.latitude_end), parseFloat(route.longtitude_end)] : null),
    [route],
  );

  const toggleRoute = async () => {
    if (!start || !end) return;
    if (showRoute) {
      setShowRoute(false);
      setPath([]);
      return;
    }
    try {
      setLoadingPath(true);
      const result = await fetchOsrmRoute(start, end);
      setPath(result?.path ?? straightLine(start, end));
      setShowRoute(true);
    } catch {
      notifyError('Lỗi', 'Không thể tải đường đi');
    } finally {
      setLoadingPath(false);
    }
  };

  const markers = useMemo<MapMarker[]>(() => {
    if (!route || !start || !end) return [];
    const info = `Đơn: ${route.order_id}\nSĐT: ${route.user_phone}\nTrạng thái: ${route.status_name}`;
    const list: MapMarker[] = [
      { id: 'start', position: start, color: '#32CD32', title: 'Điểm bắt đầu', description: info },
      { id: 'end', position: end, color: '#FF0000', title: 'Điểm kết thúc', description: info },
    ];
    if (vehicleLocation) {
      list.push({
        id: 'vehicle',
        position: [vehicleLocation.latitude, vehicleLocation.longitude],
        color: '#4A148C',
        title: 'Vị trí xe',
        description: `Xe: ${vehicleLabel}\nTài xế: ${vehicleLocation.driver_id}\nCập nhật: ${new Date(vehicleLocation.timestamp).toLocaleTimeString('vi-VN')}`,
      });
    }
    return list;
  }, [route, start, end, vehicleLocation, vehicleLabel]);

  const lines = useMemo<MapLine[]>(
    () => (showRoute && path.length ? [{ id: 'route', positions: path, color: '#4A148C' }] : []),
    [showRoute, path],
  );

  if (loading && !route) return <LoadingState text="Đang tải tuyến đường..." />;
  if (error || !route) return <ErrorState message={error ?? 'Không có dữ liệu tuyến đường'} onRetry={loadRoute} showBack />;

  return (
    <div>
      <PageHeader title="Tuyến đường đơn hàng" backHref={backHref} />

      <div className="card mb-4 space-y-0.5 text-sm">
        <p className="font-semibold">Đơn hàng: {route.order_id}</p>
        <p>Trạng thái: {route.status_name}</p>
        {vehicleId && (
          <p>
            Xe: {vehicleLabel} {vehicleLocation ? '• Đang hoạt động' : '• Chưa có vị trí'}
          </p>
        )}
        {loadingPath && <p className="text-gray-500">Đang tải đường đi thực tế từ OSRM...</p>}
      </div>

      <MapView
        markers={markers}
        lines={lines}
        fitKey={`${route.route_id}-${showRoute}`}
        className="h-[60dvh] min-h-80 w-full"
      />

      <div className="mt-4 flex flex-wrap gap-3">
        <button className="btn btn-brand" onClick={toggleRoute} disabled={loadingPath}>
          {loadingPath ? <Spinner className="h-4 w-4 !text-white" /> : showRoute ? 'Ẩn tuyến đường' : 'Hiển thị tuyến đường'}
        </button>
        {vehicleId && (
          <button className="btn btn-outline" onClick={() => void fetchVehicleLocation(vehicleId)}>
            <RefreshCw className="h-4 w-4" /> Cập nhật vị trí xe
          </button>
        )}
      </div>
    </div>
  );
}
