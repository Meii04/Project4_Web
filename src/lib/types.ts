import type { EstimatedTime } from './format';

export type Order = {
  order_id: string;
  user_id?: string;
  total_price?: string;
  weight?: string;
  status_id: string;
  status_name: string;
  created_at?: string;
  updated_at?: string;
  vehicle_id?: string;
  vehicle_plate?: string;
  driver_id?: string;
  driver_fullname?: string;
  route_id: string;
  start_point: string;
  end_point: string;
  distance: string;
  estimated_time: EstimatedTime;
  assignment_id?: string;
  assigned_at?: string;
  admin_id?: string;
  order_created_at?: string;
  receiver_title?: string | null;
  receiver_phone?: string | null;
};

export type OrderDetail = {
  deposit_amount: string | null;
  weight: string;
  total_price: string;
  status_name: string;
  created_at: string;
  updated_at: string;
  start_point: string;
  end_point: string;
  distance: string;
  estimated_time: { hours: number; minutes: number };
  /** SĐT người đặt đơn */
  phone: string;
  receiver_title: string | null;
  receiver_phone: string | null;
};

export type Vehicle = {
  vehicle_id: string;
  plate_number: string;
  vehicle_type: string;
  capacity: string;
  status: string;
  created_at: string;
  driver_name: string | null;
};

export type VehicleDetail = {
  vehicle_id: string;
  plate_number: string;
  vehicle_type: string;
  capacity: string;
  status: string;
  created_at: string;
  driver_id: string;
  driver_email: string;
  driver_phone: string;
  driver_full_name: string;
  driver_address: string;
  driver_license_number: string;
  driver_total_trips_this_month: number;
  driver_total_trips: number;
  driver_created_at: string;
  total_salary: number | null;
};

export type DriverLocation = {
  latitude: number;
  longitude: number;
  driver_id: string;
  vehicle_id: string;
  timestamp: string;
};

export type OrderStatusHistoryEntry = {
  history_id: string;
  /** null khi là dòng tạo đơn */
  from_status_name: string | null;
  to_status_name: string;
  changed_at: string;
  /** Phí hủy (= tiền đặt cọc) — chỉ có khi chuyển sang "cancelled"; numeric từ Postgres thường là chuỗi */
  cancel_fee: string | number | null;
  note: string | null;
};
