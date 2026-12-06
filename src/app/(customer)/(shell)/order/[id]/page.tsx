'use client';

import { useParams } from 'next/navigation';
import { OrderDetailView } from '@/components/shared/OrderDetailView';
import { useCustomerProfile } from '@/context/CustomerProfileContext';

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useCustomerProfile();
  // Chỉ tài xế mới được bắt đầu chuyến; khách hàng chỉ xem và (khi đơn chưa phân công) hủy đơn.
  return (
    <OrderDetailView
      orderId={id}
      mode="driver"
      canStart={user?.role === 'DRIVER'}
      backHref="/schedule"
      mapHref={`/order/${id}/map`}
    />
  );
}
