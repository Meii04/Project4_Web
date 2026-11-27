'use client';

import { useParams } from 'next/navigation';
import { OrderDetailView } from '@/components/shared/OrderDetailView';

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <OrderDetailView orderId={id} mode="admin" backHref="/admin/orders" mapHref={`/admin/orders/${id}/map`} />;
}
