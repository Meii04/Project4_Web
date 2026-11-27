'use client';

import { useParams } from 'next/navigation';
import { OrderDetailView } from '@/components/shared/OrderDetailView';

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <OrderDetailView orderId={id} mode="driver" backHref="/schedule" mapHref={`/order/${id}/map`} />;
}
