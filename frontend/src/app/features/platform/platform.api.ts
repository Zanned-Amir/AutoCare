import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_URL } from '@core/api/api';
import {
  DeveloperSettings,
  GeneralSettings,
  PlatformStatus,
  ServiceStatus,
} from './platform.types';

@Injectable({ providedIn: 'root' })
export class PlatformApi {
  private readonly http = inject(HttpClient);

  status(): Promise<PlatformStatus> {
    return firstValueFrom(this.http.get<PlatformStatus>(`${API_URL}/platform/status`));
  }
  generalSettings(): Promise<GeneralSettings> {
    return firstValueFrom(this.http.get<GeneralSettings>(`${API_URL}/admin/settings/general`));
  }
  updateGeneralSettings(value: GeneralSettings): Promise<GeneralSettings> {
    return firstValueFrom(
      this.http.put<GeneralSettings>(`${API_URL}/admin/settings/general`, value),
    );
  }
  developerSettings(): Promise<DeveloperSettings> {
    return firstValueFrom(this.http.get<DeveloperSettings>(`${API_URL}/admin/developer/settings`));
  }
  updateDeveloperSettings(value: DeveloperSettings): Promise<DeveloperSettings> {
    return firstValueFrom(
      this.http.put<DeveloperSettings>(`${API_URL}/admin/developer/settings`, value),
    );
  }
  serviceStatus(): Promise<ServiceStatus> {
    return firstValueFrom(
      this.http.get<ServiceStatus>(`${API_URL}/admin/developer/service-status`),
    );
  }
}
