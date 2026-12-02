export const formatDate = (value?: string | null) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString('vi-VN');
};

export const formatDateTime = (value?: string | null) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'N/A' : date.toLocaleString('vi-VN');
};

export const formatCurrency = (amount?: string | number | null) => {
  if (amount === null || amount === undefined || amount === '') return 'N/A';
  const num = typeof amount === 'number' ? amount : parseFloat(amount);
  if (Number.isNaN(num)) return 'N/A';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
};

export const formatNumber = (value: number) => value.toLocaleString('vi-VN');

export type EstimatedTime = { hours?: number; minutes?: number; seconds?: number } | null | undefined;

export const formatEta = (time: EstimatedTime) => {
  if (!time) return '-';
  if (time.hours !== undefined && time.minutes !== undefined) return `${time.hours}h ${time.minutes}m`;
  if (time.seconds === undefined || Number.isNaN(time.seconds)) return '-';
  const hours = Math.floor(time.seconds / 3600);
  const minutes = Math.floor((time.seconds % 3600) / 60);
  return `${hours}h ${minutes}m`;
};

/** HH:MM:SS từ số phút (gửi lên API add-order). */
export const minutesToHms = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  const s = Math.floor((minutes % 1) * 60);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
};

/* ---------- Trạng thái đơn hàng (ID cố định từ database) ---------- */
export const STATUS_IDS = {
  pending: 'd228b8cd-29b0-4990-ac06-3cdb111ef847',
  assigned: 'ad1970cf-509e-4ca8-9d7d-25bc93cb154c',
  in_transit: 'f355956e-4d5d-4a4b-a77d-8777f6310c95',
  completed: '0d6eccf7-c664-469c-8641-4785d9077bac',
  cancelled: 'b7f147dd-f2a9-42c7-b586-b520dbc958f7',
} as const;

export const STATUS_OPTIONS: { label: string; value: string; id: string | null }[] = [
  { label: 'Tất cả', value: 'all', id: null },
  { label: 'Đang chờ', value: 'pending', id: STATUS_IDS.pending },
  { label: 'Đã phân công', value: 'assigned', id: STATUS_IDS.assigned },
  { label: 'Đang vận chuyển', value: 'in_transit', id: STATUS_IDS.in_transit },
  { label: 'Đã hoàn thành', value: 'completed', id: STATUS_IDS.completed },
  { label: 'Đã hủy', value: 'cancelled', id: STATUS_IDS.cancelled },
];

/* ---------- Trạng thái xe ---------- */
export const vehicleStatusText = (status: string) => {
  switch (status) {
    case 'AVAILABLE':
      return 'Sẵn sàng';
    case 'IN_USE':
      return 'Đang chạy';
    case 'ASSIGNED':
      return 'Đã phân công';
    case 'MAINTENANCE':
      return 'Bảo trì';
    default:
      return status;
  }
};

export const vehicleStatusClass = (status: string) => {
  switch (status) {
    case 'IN_USE':
    case 'ASSIGNED':
      return 'bg-blue-100 text-blue-700';
    case 'MAINTENANCE':
      return 'bg-amber-100 text-amber-700';
    default:
      return 'bg-green-100 text-green-700';
  }
};
/** SĐT di động Việt Nam: bắt đầu bằng 0 và đủ 10 chữ số. */
export const isValidPhone = (value: string) => /^0\d{9}$/.test(value);
