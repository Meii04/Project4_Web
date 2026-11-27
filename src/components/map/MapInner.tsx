'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { DEFAULT_CENTER, MAP_TILE_PROVIDERS } from '@/lib/config';
import VectorLayer from './VectorLayer';
import type { LatLng } from '@/lib/geo';

export type MapMarker = {
  id: string;
  position: LatLng;
  color: string;
  title: string;
  description?: string;
};

export type MapLine = {
  id: string;
  positions: LatLng[];
  color: string;
  dashed?: boolean;
};

export type MapViewProps = {
  markers?: MapMarker[];
  lines?: MapLine[];
  /** Khi đổi giá trị `fitKey`, bản đồ tự zoom vừa các marker/đường. */
  fitKey?: string | number;
  center?: LatLng;
  zoom?: number;
  onMapClick?: (position: LatLng) => void;
  /** Con trỏ dạng chữ thập khi đang chọn điểm. */
  picking?: boolean;
  className?: string;
};

const pinIcon = (color: string) =>
  L.divIcon({
    className: 'map-pin',
    iconSize: [28, 38],
    iconAnchor: [14, 38],
    popupAnchor: [0, -34],
    html: `<svg width="28" height="38" viewBox="0 0 28 38" xmlns="http://www.w3.org/2000/svg">
      <path d="M14 0C6.3 0 0 6.2 0 13.9 0 24.4 14 38 14 38s14-13.6 14-24.1C28 6.2 21.7 0 14 0z" fill="${color}" stroke="#fff" stroke-width="2"/>
      <circle cx="14" cy="14" r="5" fill="#fff"/></svg>`,
  });

function FitBounds({ markers, lines, fitKey }: Pick<MapViewProps, 'markers' | 'lines' | 'fitKey'>) {
  const map = useMap();

  useEffect(() => {
    const points: LatLng[] = [
      ...(markers ?? []).map((m) => m.position),
      ...(lines ?? []).flatMap((l) => l.positions),
    ];
    if (points.length === 0) return;
    if (points.length === 1) {
      map.flyTo(points[0], Math.max(map.getZoom(), 14), { duration: 0.8 });
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 16, animate: true });
    // chỉ chạy lại khi fitKey đổi — tránh giật khi dữ liệu realtime cập nhật
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, map]);

  return null;
}

function ClickHandler({ onMapClick }: { onMapClick?: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      onMapClick?.([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

export default function MapInner({
  markers = [],
  lines = [],
  fitKey,
  center = DEFAULT_CENTER,
  zoom = 12,
  onMapClick,
  picking,
  className = 'h-96 w-full',
}: MapViewProps) {
  const [providerIndex, setProviderIndex] = useState(0);
  const provider = MAP_TILE_PROVIDERS[providerIndex];
  const [tilesFailed, setTilesFailed] = useState(false);
  const errors = useRef(0);

  const nextProvider = () => {
    errors.current = 0;
    if (providerIndex < MAP_TILE_PROVIDERS.length - 1) setProviderIndex(providerIndex + 1);
    else setTilesFailed(true);
  };

  const onTileError = () => {
    errors.current += 1;
    if (errors.current >= 4) nextProvider();
  };

  const onTileLoad = () => {
    errors.current = 0;
    setTilesFailed(false);
  };

  return (
    <div className={`relative ${className}`}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom
        minZoom={2}
        className={`${picking ? 'cursor-crosshair' : ''} z-0 h-full w-full overflow-hidden rounded-2xl`}
      >
        {provider.kind === 'vector' ? (
          <VectorLayer
            key={provider.id}
            styleUrl={provider.styleUrl}
            attribution={provider.attribution}
            onFail={nextProvider}
          />
        ) : (
          <TileLayer
            key={provider.id}
            url={provider.url}
            attribution={provider.attribution}
            subdomains={provider.subdomains ?? 'abc'}
            maxZoom={19}
            eventHandlers={{ tileerror: onTileError, tileload: onTileLoad }}
          />
        )}
        <ClickHandler onMapClick={onMapClick} />
        <FitBounds markers={markers} lines={lines} fitKey={fitKey} />

        {lines.map((line) => (
          <Polyline
            key={line.id}
            positions={line.positions}
            pathOptions={{ color: line.color, weight: 4, dashArray: line.dashed ? '8 6' : undefined }}
          />
        ))}

        {markers.map((marker) => (
          <Marker key={marker.id} position={marker.position} icon={pinIcon(marker.color)}>
            <Popup>
              <strong>{marker.title}</strong>
              {marker.description && (
                <div className="mt-1 whitespace-pre-line text-xs text-gray-600">{marker.description}</div>
              )}
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {tilesFailed && (
        <div
          role="alert"
          className="absolute inset-x-3 bottom-8 z-[1000] rounded-xl bg-red-600/95 px-3 py-2 text-center text-xs font-medium text-white shadow"
        >
          Không tải được ảnh nền bản đồ. Kiểm tra kết nối mạng/VPN/trình chặn quảng cáo hoặc đổi NEXT_PUBLIC_MAP_TILE_URL.
        </div>
      )}
    </div>
  );
}