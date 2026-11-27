'use client';

import { useParams } from 'next/navigation';
import { DriverDetailView } from '@/components/shared/DriverDetailView';

export default function SalaryDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <DriverDetailView driverId={id} backHref="/admin/salary" />;
}
