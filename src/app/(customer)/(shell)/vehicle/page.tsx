'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { VehicleListView } from '@/components/shared/VehicleListView';
import { LoadingState } from '@/components/ui/states';

function VehiclesContent() {
  const type = useSearchParams().get('type') || undefined;
  return <VehicleListView type={type} backHref="/" detailHref={(id) => `/vehicle/${id}`} />;
}

export default function VehiclesPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <VehiclesContent />
    </Suspense>
  );
}
