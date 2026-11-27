'use client';

import { useParams } from 'next/navigation';
import { OrderRouteMapView } from '@/components/shared/OrderRouteMapView';

export default function AdminOrderMapPage() {
  const { id } = useParams<{ id: string }>();
  return <OrderRouteMapView orderId={id} backHref={`/admin/orders/${id}`} />;
}
