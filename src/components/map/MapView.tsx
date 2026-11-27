'use client';

import dynamic from 'next/dynamic';
import type { MapViewProps } from './MapInner';

export type { MapMarker, MapLine, MapViewProps } from './MapInner';

/** Leaflet cần `window`, nên chỉ render phía client. */
const MapView = dynamic<MapViewProps>(() => import('./MapInner'), {
  ssr: false,
  loading: () => (
    <div className="flex h-96 w-full items-center justify-center rounded-2xl bg-gray-100 text-sm text-gray-500">
      Đang tải bản đồ...
    </div>
  ),
});

export default MapView;
