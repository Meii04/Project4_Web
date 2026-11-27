'use client';

import { useParams } from 'next/navigation';
import { VehicleDetailView } from '@/components/shared/VehicleDetailView';

export default function AdminVehicleDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <VehicleDetailView vehicleId={id} mode="admin" backHref="/admin/vehicles" mapHref={`/admin/vehicles/${id}/map`} />;
}
