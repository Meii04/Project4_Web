'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import MapView, { type MapLine, type MapMarker } from '@/components/map/MapView';
import { PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { apiCall, apiGet, errorMessage } from '@/lib/api';
import { colorFromId, fetchOsrmRoute, straightLine, type LatLng } from '@/lib/geo';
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

const num = (v: string) => parseFloat(v);

export default function AllRoutesMapPage() {
  const [routes, setRoutes] = useState<RouteData[]>([]);
  const [paths, setPaths] = useState<Record<string, LatLng[]>>({});
  const [vehicles, setVehicles] = useState<Record<string, DriverLocation | null>>({});
  const [plates, setPlates] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const routesRef = useRef<RouteData[]>([]);

  const loadVehicles = useCallback(async (list: RouteData[]) => {
    const ids = [...new Set(list.map((r) => r.vehicle_id).filter((v): v is string => Boolean(v)))];
    const entries = await Promise.all(
      ids.map(async (id) => {
        try {
          const res = await apiCall(`/gps-tracking/${id}`);
          const data = await res.json();
          const latest: DriverLocation | undefined = data?.data?.[0];
          return [id, data?.success && latest?.latitude && latest?.longitude ? latest : null] as const;
        } catch {
          return [id, null] as const;
        }
      }),
    );
    setVehicles(Object.fromEntries(entries));
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiGet<{ success: boolean; data: RouteData[] }>('/display-routes');
      if (!data.success || !data.data?.length) {
        setError('Không có dữ liệu tuyến đường');
        return;
      }
      setRoutes(data.data);
      routesRef.current = data.data;
      setLoading(false);

      const fleet = await apiGet<{ vehicles?: { vehicle_id: string; plate_number: string }[] }>('/getall-vehicle').catch(() => ({
        vehicles: [] as { vehicle_id: string; plate_number: string }[],
      }));
      setPlates(
        Object.fromEntries((fleet.vehicles ?? []).filter((v) => v.vehicle_id && v.plate_number).map((v) => [v.vehicle_id, v.plate_number])),
      );

      const pairs = await Promise.all(
        data.data.map(async (r) => {
          const s: LatLng = [num(r.latitude_start), num(r.longtitude_start)];
          const e: LatLng = [num(r.latitude_end), num(r.longtitude_end)];
          const result = await fetchOsrmRoute(s, e);
          return [r.route_id, result?.path ?? straightLine(s, e)] as const;
        }),
      );
      setPaths(Object.fromEntries(pairs));
      await loadVehicles(data.data);
    } catch (err) {
      setError(errorMessage(err, 'Không thể tải tuyến đường'));
    } finally {
      setLoading(false);
    }
  }, [loadVehicles]);

  useEffect(() => {
    void load();
    const t = setInterval(() => void loadVehicles(routesRef.current), 60_000);
    return () => clearInterval(t);
  }, [load, loadVehicles]);

  const lines = useMemo<MapLine[]>(
    () => routes.filter((r) => paths[r.route_id]).map((r) => ({ id: r.route_id, positions: paths[r.route_id], color: colorFromId(r.route_id), dashed: true })),
    [routes, paths],
  );

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    routes.forEach((r, i) => {
      const info = `Đơn: ${r.order_id}\nSĐT: ${r.user_phone}\nTrạng thái: ${r.status_name}`;
      list.push({ id: `s-${r.route_id}`, position: [num(r.latitude_start), num(r.longtitude_start)], color: '#32CD32', title: `Đi - Tuyến ${i + 1}`, description: info });
      list.push({ id: `e-${r.route_id}`, position: [num(r.latitude_end), num(r.longtitude_end)], color: '#FF0000', title: `Đến - Tuyến ${i + 1}`, description: info });
    });
    Object.entries(vehicles).forEach(([id, loc]) => {
      if (loc) {
        list.push({
          id: `v-${id}`,
          position: [loc.latitude, loc.longitude],
          color: '#4A148C',
          title: `Xe ${plates[id] || id}`,
          description: `Tài xế: ${loc.driver_id}\nCập nhật: ${new Date(loc.timestamp).toLocaleTimeString('vi-VN')}`,
        });
      }
    });
    return list;
  }, [routes, vehicles, plates]);

  if (loading) return <LoadingState text="Đang tải tuyến đường..." />;
  if (error && routes.length === 0) return <ErrorState message={error} onRetry={load} showBack />;

  const active = Object.values(vehicles).filter(Boolean).length;

  return (
    <div>
      <PageHeader
        title="Tất cả tuyến đường"
        subtitle={`${lines.length} tuyến • Xe đang hoạt động: ${active}/${Object.keys(vehicles).length}`}
        backHref="/admin/orders"
      />
      <MapView markers={markers} lines={lines} fitKey={`${routes.length}-${lines.length}`} className="h-[65dvh] min-h-80 w-full" />
      <div className="mt-4 flex flex-wrap gap-3">
        <button className="btn btn-brand" onClick={() => load()}>
          <RefreshCw className="h-4 w-4" /> Làm mới tất cả
        </button>
        <button className="btn btn-outline" onClick={() => void loadVehicles(routes)}>
          Cập nhật vị trí xe
        </button>
      </div>
    </div>
  );
}
