'use client';

import { useParams } from 'next/navigation';
import { VehicleLocationMapView } from '@/components/shared/VehicleLocationMapView';

export default function AdminVehicleMapPage() {
  const { id } = useParams<{ id: string }>();
  return <VehicleLocationMapView vehicleId={id} backHref={`/admin/vehicles/${id}`} />;
}
