'use client';

import { useParams } from 'next/navigation';
import { DriverDetailView } from '@/components/shared/DriverDetailView';

export default function DriverDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <DriverDetailView driverId={id} backHref="/admin/drivers" />;
}
