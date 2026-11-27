'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { apiCall } from '@/lib/api';
import { getSocketUrl } from '@/lib/config';
import { distanceMeters } from '@/lib/geo';

type LocationData = { latitude: number; longitude: number; timestamp: number };

// Giữ nguyên ngưỡng của app mobile: tối thiểu 60 giây & 10 mét giữa hai lần gửi.
const MIN_INTERVAL_MS = 60_000;
const MIN_DISTANCE_M = 10;

/**
 * Theo dõi vị trí tài xế bằng Geolocation API của trình duyệt và gửi qua Socket.IO.
 * Lưu ý: trình duyệt chỉ cho phép định vị trên HTTPS (hoặc localhost) và khi tab còn mở.
 */
export function useDriverLocation(driverId: string | null) {
  const [isTracking, setIsTracking] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<LocationData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastSentRef = useRef<LocationData | null>(null);
  const vehicleIdRef = useRef<string | null>(null);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    socketRef.current?.disconnect();
    socketRef.current = null;
    lastSentRef.current = null;
    vehicleIdRef.current = null;
    setIsTracking(false);
    setCurrentLocation(null);
  }, []);

  const startTracking = useCallback(async () => {
    setError(null);

    if (!driverId) {
      setError('Thiếu Driver ID');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Trình duyệt không hỗ trợ định vị');
      return;
    }
    if (watchIdRef.current !== null) return;

    try {
      const res = await apiCall(`/get-vehicle-id-by-driver?driver_id=${encodeURIComponent(driverId)}`);
      const data = await res.json();
      if (!data?.success || !data?.vehicle_id) {
        setError('Không lấy được vehicle ID');
        return;
      }
      vehicleIdRef.current = String(data.vehicle_id);
    } catch (err) {
      setError(`Không lấy được vehicle ID: ${err instanceof Error ? err.message : err}`);
      return;
    }

    if (!socketRef.current) {
      socketRef.current = io(getSocketUrl(), { transports: ['websocket'], timeout: 5000 });
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const next: LocationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timestamp: Date.now(),
        };
        setCurrentLocation(next);

        const last = lastSentRef.current;
        const shouldSend =
          !last ||
          (next.timestamp - last.timestamp >= MIN_INTERVAL_MS &&
            distanceMeters([last.latitude, last.longitude], [next.latitude, next.longitude]) >= MIN_DISTANCE_M);

        if (shouldSend && socketRef.current && vehicleIdRef.current) {
          socketRef.current.emit('driver_location_update', {
            driver_id: driverId,
            vehicle_id: vehicleIdRef.current,
            latitude: next.latitude,
            longitude: next.longitude,
            timestamp: next.timestamp,
          });
          lastSentRef.current = next;
        }
      },
      (err) => {
        setError(err.code === err.PERMISSION_DENIED ? 'Bạn đã từ chối quyền truy cập vị trí' : err.message);
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    );

    setIsTracking(true);
  }, [driverId]);

  useEffect(() => stopTracking, [stopTracking]);

  return { isTracking, currentLocation, error, startTracking, stopTracking };
}
