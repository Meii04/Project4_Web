'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import MapView, { type MapMarker } from '@/components/map/MapView';
import { PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { apiGet, errorMessage } from '@/lib/api';
import { colorFromId } from '@/lib/geo';

type Loc = { _id: string; vehicle_id: string; driver_id: string; latitude: number; longitude: number; speed: number; timestamp: string };

export default function AllVehiclesMapPage() {
  const [locations, setLocations] = useState<Loc[]>([]);
  const [plates, setPlates] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [data, fleet] = await Promise.all([
        apiGet<{ success: boolean; data: Loc[] }>('/get-all-location'),
        apiGet<{ vehicles?: { vehicle_id: string; plate_number: string }[] }>('/getall-vehicle').catch(() => ({ vehicles: [] })),
      ]);
      setPlates(Object.fromEntries((fleet.vehicles ?? []).filter((v) => v.vehicle_id && v.plate_number).map((v) => [v.vehicle_id, v.plate_number])));
      if (data.success && data.data?.length) {
        setLocations(data.data);
        setError(null);
      } else if (!silent) setError('Không có dữ liệu vị trí xe');
    } catch (err) {
      if (!silent) setError(errorMessage(err, 'Không thể tải vị trí xe'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(true), 30_000);
    return () => clearInterval(t);
  }, [load]);

  const markers = useMemo<MapMarker[]>(
    () =>
      locations.map((l) => ({
        id: l._id,
        position: [l.latitude, l.longitude],
        color: colorFromId(l.vehicle_id),
        title: `Xe ${plates[l.vehicle_id] || l.vehicle_id}`,
        description: `Tốc độ: ${l.speed} km/h\nCập nhật: ${new Date(l.timestamp).toLocaleString('vi-VN')}`,
      })),
    [locations, plates],
  );

  if (loading) return <LoadingState text="Đang tải vị trí xe..." />;
  if (error && locations.length === 0) return <ErrorState message={error} onRetry={() => load()} showBack />;

  return (
    <div>
      <PageHeader title="Vị trí tất cả xe" subtitle={`Đang hiển thị ${locations.length} xe • tự cập nhật mỗi 30 giây`} backHref="/admin/vehicles" />
      <MapView markers={markers} fitKey={locations.length ? 'loaded' : 'empty'} className="h-[65dvh] min-h-80 w-full" />
      <button className="btn btn-brand mt-4" onClick={() => load()}>
        <RefreshCw className="h-4 w-4" /> Làm mới
      </button>
    </div>
  );
}
