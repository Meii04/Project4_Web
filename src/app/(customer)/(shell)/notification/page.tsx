import { Bell, Info } from 'lucide-react';
import { PageHeader } from '@/components/ui/misc';

export const metadata = { title: 'Thanh toán' };

export default function NotificationPage() {
  return (
    <div>
      <PageHeader title="Thông báo" subtitle="Cập nhật về đơn hàng, chậm trễ và dịch vụ." />
      <div className="card flex items-start gap-3">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" />
        <div>
          <p className="font-semibold">Chào mừng đến với TransportApp</p>
          <p className="text-sm text-gray-600">Hãy bắt đầu bằng việc đặt đơn vận chuyển đầu tiên của bạn!</p>
        </div>
      </div>
      <p className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-400">
        <Bell className="h-4 w-4" /> Thanh toán VNPay QR đang được phát triển.
      </p>
    </div>
  );
}
