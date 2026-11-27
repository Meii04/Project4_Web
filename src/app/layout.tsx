import type { Metadata, Viewport } from 'next';
import { FeedbackProvider } from '@/context/FeedbackProvider';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'TransportApp', template: '%s · TransportApp' },
  description: 'Đặt đơn vận chuyển, theo dõi hành trình và quản lý đội xe.',
};

export const viewport: Viewport = { themeColor: '#4a148c', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-dvh antialiased">
        <FeedbackProvider>{children}</FeedbackProvider>
      </body>
    </html>
  );
}
