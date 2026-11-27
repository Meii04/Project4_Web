'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { useMap } from 'react-leaflet';

const LOAD_TIMEOUT_MS = 10_000;

/**
 * Lớp bản đồ vector (MapLibre GL) hiển thị trong Leaflet — dùng cho TrackAsia.
 * Gọi onFail khi style không tải được (sai key/URL), WebGL không khả dụng hoặc quá thời gian chờ.
 */
export default function VectorLayer({
  styleUrl,
  attribution,
  onFail,
}: {
  styleUrl: string;
  attribution: string;
  onFail: () => void;
}) {
  const map = useMap();
  const failRef = useRef(onFail);

  useEffect(() => {
    failRef.current = onFail;
  }, [onFail]);

  useEffect(() => {
    let layer: L.MaplibreGL | null = null;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const fail = () => {
      if (settled) return;
      settled = true;
      failRef.current();
    };

    try {
      layer = maplibreGL({ style: styleUrl, attributionControl: false } as Parameters<typeof maplibreGL>[0]);
      layer.addTo(map);
      map.attributionControl?.addAttribution(attribution);

      const gl = layer.getMaplibreMap();
      gl.once('load', () => {
        settled = true;
        if (timer) clearTimeout(timer);
      });
      gl.on('error', (e: { error?: { status?: number; message?: string } }) => {
        const status = e.error?.status;
        // 401/403/404 thường là sai key hoặc sai URL style
        if (status === 401 || status === 403 || status === 404 || !gl.isStyleLoaded()) fail();
      });
      timer = setTimeout(fail, LOAD_TIMEOUT_MS);
    } catch {
      fail();
    }

    return () => {
      if (timer) clearTimeout(timer);
      map.attributionControl?.removeAttribution(attribution);
      if (layer && map.hasLayer(layer)) map.removeLayer(layer);
    };
  }, [map, styleUrl, attribution]);

  return null;
}