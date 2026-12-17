export const SettingsPermissions = {
  SETTINGS_READ: 'settings:read',
  SETTINGS_MANAGE: 'settings:manage',
  DEVELOPER_MANAGE: 'developer:manage',
} as const;

export type PlatformLocale = 'fr' | 'ar' | 'en';

export interface GeneralSettings {
  platformName: string;
  tagline: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  whatsappPhone: string | null;
  address: string | null;
  supportHours: string | null;
  defaultLocale: PlatformLocale;
  facebookUrl: string | null;
  instagramUrl: string | null;
  updatedAt?: string;
}

export interface DeveloperSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  signupsEnabled: boolean;
  garageSignupsEnabled: boolean;
  bookingsEnabled: boolean;
  reviewsEnabled: boolean;
  assistantEnabled: boolean;
  emailsEnabled: boolean;
  updatedAt?: string;
}

export type PlatformFeatureKey =
  'signups' | 'garageSignups' | 'bookings' | 'reviews' | 'assistant' | 'emails';

export interface PlatformStatus {
  maintenance: boolean;
  maintenanceMessage: string | null;
  features: Record<PlatformFeatureKey, boolean>;
  general: GeneralSettings;
}

export interface ServiceCheck {
  key: string;
  label: string;
  status: 'UP' | 'DOWN' | 'OFF';
  latencyMs: number | null;
  detail: string | null;
}

export interface ConfigurationItem {
  key: string;
  label: string;
  group: string;
  configured: boolean;
  hint: string;
}

export interface ServiceStatus {
  checkedAt: string;
  services: ServiceCheck[];
  configuration: ConfigurationItem[];
}
