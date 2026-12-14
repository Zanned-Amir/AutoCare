import { BadgeTone } from '@shared/ui';

export { ServiceRequestPermissions } from './service-requests.permissions';

export const REQUEST_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type LocationType = 'HOME' | 'AT_PROVIDER';

/**
 * Mirrors the backend ServiceRequestResponse. `customer` is only sent to the provider.
 * A walk-in is booked by the garage for someone without the app: its customer has no id or
 * e-mail, and its vehicle is free text (brand only, plus the plate).
 */
export interface ServiceRequest {
  id: number;
  walkIn: boolean;
  status: RequestStatus;
  desiredDate: string;
  /** "HH:mm:ss" when the client booked a time slot. */
  desiredTime: string | null;
  locationType: LocationType;
  location: string | null;
  note: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  service: { id: number; name: string | null };
  organization: { id: number; name: string; governorate: string; city: string } | null;
  vehicle: RequestVehicle | null;
  customer: {
    id: number | null;
    fullName: string;
    phone: string | null;
    email: string | null;
  } | null;
  /** The team member doing the job; only sent to the garage. */
  assignee?: { id: number; fullName: string | null } | null;
  diagnostic: { id: number; possibleCause: string | null } | null;
  /** The provider's price for this request; null until sent. */
  quote: Quote | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface RequestVehicle {
  id: number | null;
  brand: string;
  model: string | null;
  year: number | null;
  mileage: number | null;
  plate: string | null;
}

/** "Peugeot 208 (2019)", or just the free text of a walk-in. */
export function vehicleName(vehicle: RequestVehicle): string {
  const name = [vehicle.brand, vehicle.model].filter(Boolean).join(' ');
  return vehicle.year ? `${name} (${vehicle.year})` : name;
}

/** A bookable time of a provider ("HH:mm:ss") and the places left (0 = full). */
export interface Slot {
  time: string;
  remaining: number;
}

/** Garage dashboard figures. `acceptedQuotes` is a decimal string (TND): format it, never compute. */
export interface OrganizationInsights {
  weeks: { weekStart: string; created: number; completed: number }[];
  topServices: { serviceId: number; name: string | null; count: number }[];
  acceptRate: number | null;
  acceptedQuotes: string;
  received: number;
  completed: number;
}

/** A chat message on a request. `authorName` is null for garage staff seen by the client. */
export interface RequestMessage {
  id: number;
  side: 'CLIENT' | 'PROVIDER';
  mine: boolean;
  authorName: string | null;
  body: string;
  createdAt: string;
}

export type QuoteStatus = 'SENT' | 'ACCEPTED' | 'DECLINED';

/** `amount` is a decimal string (TND, 3 decimals): format it, never compute with it. */
export interface Quote {
  amount: string;
  currency: string;
  note: string | null;
  status: QuoteStatus;
  sentAt: string;
}

export const quoteStatusLabels: Record<QuoteStatus, string> = {
  SENT: 'En attente de réponse',
  ACCEPTED: 'Accepté',
  DECLINED: 'Refusé',
};

export interface StatusChange {
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  actor: 'CLIENT' | 'PROVIDER';
  note: string | null;
  createdAt: string;
}

/** Backoffice filters of GET /admin/service-requests; dates are yyyy-MM-dd (creation day). */
export interface AdminRequestFilters {
  status: RequestStatus | null;
  /** Any of these catalog services; empty means all. */
  serviceIds?: number[];
  organizationId: number | null;
  userId: number | null;
  from: string | null;
  to: string | null;
  page: number;
  size?: number;
}

/** Mirrors the backend ServiceRequestStatsResponse ("today" is the Tunis day). */
export interface ServiceRequestStats {
  total: number;
  createdToday: number;
  byStatus: Record<RequestStatus, number>;
}

export const requestStatusLabels: Record<RequestStatus, string> = {
  PENDING: 'En attente',
  CONFIRMED: 'Acceptée',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminée',
  REJECTED: 'Refusée',
  CANCELLED: 'Annulée',
};
export const requestStatusTones: Record<RequestStatus, BadgeTone> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  IN_PROGRESS: 'primary',
  COMPLETED: 'success',
  REJECTED: 'error',
  CANCELLED: 'neutral',
};
export const locationLabels: Record<LocationType, string> = {
  HOME: 'À domicile',
  AT_PROVIDER: 'Chez le prestataire',
};
