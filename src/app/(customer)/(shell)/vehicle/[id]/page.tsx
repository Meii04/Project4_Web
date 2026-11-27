'use client';

import { useParams } from 'next/navigation';
import { VehicleDetailView } from '@/components/shared/VehicleDetailView';

export default function VehicleDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <VehicleDetailView vehicleId={id} mode="readonly" backHref="/vehicle" mapHref={`/vehicle/${id}/map`} />;
}
