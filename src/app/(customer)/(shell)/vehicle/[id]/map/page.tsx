'use client';

import { useParams } from 'next/navigation';
import { VehicleLocationMapView } from '@/components/shared/VehicleLocationMapView';

export default function VehicleMapPage() {
  const { id } = useParams<{ id: string }>();
  return <VehicleLocationMapView vehicleId={id} backHref={`/vehicle/${id}`} />;
}
