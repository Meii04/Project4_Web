import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { TruckThumb } from '@/components/ui/misc';
import { formatCurrency, formatDate, formatEta, STATUS_OPTIONS } from '@/lib/format';
import type { Order } from '@/lib/types';

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-gray-100 text-gray-700',
  assigned: 'bg-blue-100 text-blue-700',
  in_transit: 'bg-amber-100 text-amber-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-red-100 text-red-700',
};

export function OrderStatusBadge({ status }: { status: string }) {
  const label = STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status;
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[status] ?? STATUS_STYLE.pending}`}>
      {label}
    </span>
  );
}

export function OrderRow({ order, href }: { order: Order; href: string }) {
  const created = order.created_at || order.order_created_at;
  return (
    <Link href={href} className="list-row">
      <TruckThumb />
      <div className="min-w-0 flex-1 space-y-0.5 text-sm">
        <p className="flex flex-wrap items-center gap-1.5 text-base font-bold text-gray-900">
          <span className="break-words">{order.start_point}</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-gray-400" />
          <span className="break-words">{order.end_point}</span>
        </p>
        {order.driver_fullname && <p className="text-gray-600">Tài xế: {order.driver_fullname}</p>}
        {order.vehicle_plate && <p className="text-gray-600">Xe: {order.vehicle_plate}</p>}
        {(order.receiver_title || order.receiver_phone) && (
          <p className="text-gray-600">
            Người nhận: {order.receiver_title || '—'}
            {order.receiver_phone && ` • ${order.receiver_phone}`}
          </p>
        )}
        {order.total_price && <p className="font-semibold text-accent-dark">Giá: {formatCurrency(order.total_price)}</p>}
        <p className="text-gray-500">
          {order.weight && `Khối lượng: ${order.weight}kg • `}Khoảng cách: {order.distance}km • Thời gian:{' '}
          {formatEta(order.estimated_time)}
        </p>
        <p className="text-xs text-gray-400">
          Ngày tạo: {formatDate(created)}
          {order.assigned_at && ` • Ngày giao: ${formatDate(order.assigned_at)}`}
        </p>
      </div>
      <OrderStatusBadge status={order.status_name} />
    </Link>
  );
}
