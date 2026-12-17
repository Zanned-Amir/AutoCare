/** Mirrors the backend MaintenanceRecordResponse. */
export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  date: string;
  mileage: number;
  description: string;
  result: string | null;
  recommendations: string | null;
  source: 'SERVICE_REQUEST' | 'MANUAL';
  editable: boolean;
  serviceRequestId: string | null;
  service: { id: string; name: string | null } | null;
  organization: { id: string; name: string } | null;
  createdAt: string;
}

/** Mirrors the backend MaintenanceReminderResponse. `due`: within 7 days or 500 km, or overdue. */
export interface MaintenanceReminder {
  id: string;
  vehicleId: string;
  serviceId: string | null;
  title: string;
  dueDate: string | null;
  dueMileage: number | null;
  note: string | null;
  due: boolean;
  doneAt: string | null;
  notifiedAt: string | null;
  createdAt: string;
}

export const MaintenancePermissions = { HISTORY_READ: 'history:read' } as const;
