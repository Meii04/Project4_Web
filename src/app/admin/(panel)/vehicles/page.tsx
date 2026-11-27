'use client';

import { VehicleListView } from '@/components/shared/VehicleListView';

export default function AdminVehiclesPage() {
  return <VehicleListView admin detailHref={(id) => `/admin/vehicles/${id}`} allMapHref="/admin/map/vehicles" />;
}
