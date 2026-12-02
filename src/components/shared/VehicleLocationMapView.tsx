'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import MapView, { type MapMarker } from '@/components/map/MapView';
import { PageHeader } from '@/components/ui/misc';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { apiCall, apiGet, errorMessage } from '@/lib/api';
import type { DriverLocation } from '@/lib/types';

const REFRESH_MS = 60_000;

/** Vị trí GPS mới nhất của một xe, tự cập nhật mỗi 60 giây. */
export function VehicleLocationMapView({ vehicleId, backHref }: { vehicleId: string; backHref: string }) {
  const [location, setLocation] = useState<DriverLocation | null>(null);
  const [plate, setPlate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const vehicleLabel = plate || vehicleId;

  const load = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setLoading(true);
        setError(null);
        const response = await apiCall(`/gps-tracking/${vehicleId}`);
        const data = await response.json();
        const latest: DriverLocation | undefined = data?.data?.[0];
        if (data?.success && latest?.latitude && latest?.longitude) setLocation(latest);
        else if (!silent) setError('Chưa có dữ liệu vị trí cho xe này');
      } catch (err) {
        if (!silent) setError(errorMessage(err, 'Không thể tải vị trí xe'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [vehicleId],
  );

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(true), REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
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

  const markers = useMemo<MapMarker[]>(
    () =>
      location
        ? [
            {
              id: 'vehicle',
              position: [location.latitude, location.longitude],
              color: '#32CD32',
              title: 'Vị trí tài xế',
              description: `Xe: ${vehicleLabel}\nCập nhật: ${new Date(location.timestamp).toLocaleString('vi-VN')}`,
            },
          ]
        : [],
    [location, vehicleLabel],
  );

  if (loading && !location) return <LoadingState text="Đang tải vị trí xe..." />;
  if (error && !location) return <ErrorState message={error} onRetry={() => load()} showBack />;

  return (
    <div>
      <PageHeader title="Vị trí xe" subtitle={`Xe: ${vehicleLabel}`} backHref={backHref} />
      <MapView markers={markers} fitKey={vehicleId} className="h-[65dvh] min-h-80 w-full" />
      <button className="btn btn-brand mt-4" onClick={() => load()}>
        <RefreshCw className="h-4 w-4" /> Cập nhật vị trí
      </button>
    </div>
  );
}
