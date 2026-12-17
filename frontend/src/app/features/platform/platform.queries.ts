import { inject } from '@angular/core';
import { QueryClient, injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

import { PlatformApi } from './platform.api';
import { DeveloperSettings, GeneralSettings } from './platform.types';

const keys = {
  status: ['platform', 'status'] as const,
  general: ['platform', 'general'] as const,
  developer: ['platform', 'developer'] as const,
  services: ['platform', 'services'] as const,
};

/** Public status: maintenance and paused features. Polled so an open tab follows. */
export function injectPlatformStatusQuery() {
  const api = inject(PlatformApi);
  return injectQuery(() => ({
    queryKey: keys.status,
    queryFn: () => api.status(),
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: 1,
  }));
}

export function injectGeneralSettingsQuery() {
  const api = inject(PlatformApi);
  return injectQuery(() => ({ queryKey: keys.general, queryFn: () => api.generalSettings() }));
}

export function injectDeveloperSettingsQuery() {
  const api = inject(PlatformApi);
  return injectQuery(() => ({ queryKey: keys.developer, queryFn: () => api.developerSettings() }));
}

export function injectServiceStatusQuery() {
  const api = inject(PlatformApi);
  return injectQuery(() => ({
    queryKey: keys.services,
    queryFn: () => api.serviceStatus(),
    staleTime: 0,
  }));
}

export function injectPlatformSettingsMutations() {
  const api = inject(PlatformApi);
  const queryClient = inject(QueryClient);
  return {
    general: injectMutation(() => ({
      mutationFn: (v: GeneralSettings) => api.updateGeneralSettings(v),
      onSuccess: (saved: GeneralSettings) => {
        queryClient.setQueryData(keys.general, saved);
        void queryClient.invalidateQueries({ queryKey: keys.status });
      },
    })),
    developer: injectMutation(() => ({
      mutationFn: (v: DeveloperSettings) => api.updateDeveloperSettings(v),
      onSuccess: (saved: DeveloperSettings) => {
        queryClient.setQueryData(keys.developer, saved);
        void queryClient.invalidateQueries({ queryKey: keys.status });
      },
    })),
  };
}
