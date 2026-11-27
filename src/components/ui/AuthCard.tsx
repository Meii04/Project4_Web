import { Truck } from 'lucide-react';

/** Khung giao diện chung cho trang đăng nhập / đăng ký (nền gradient tím). */
export function AuthCard({ subtitle, children }: { subtitle: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand to-brand-light px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center text-white">
          <Truck className="mx-auto h-14 w-14" />
          <h1 className="mt-4 text-3xl font-bold">TransportApp</h1>
          <p className="mt-2 text-sm opacity-90">{subtitle}</p>
        </div>
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  );
}

export function IconInput({
  icon,
  ...props
}: { icon: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-center gap-3 rounded-xl border-2 border-accent bg-white px-4 py-3.5">
      <span className="text-accent">{icon}</span>
      <input className="min-w-0 flex-1 bg-transparent text-base text-gray-900 outline-none placeholder:text-gray-400" {...props} />
    </label>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-red-400 bg-red-50 px-3 py-2 text-center text-sm text-red-700">
      {message}
    </p>
  );
}
