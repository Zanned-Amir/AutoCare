import { inject } from '@angular/core';
import { QueryClient, injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

import { vehicleKeys } from '@features/vehicles/vehicles.queries';
import { MaintenanceApi } from './maintenance.api';
import { MaintenanceRecordValue, MaintenanceReminderValue } from './maintenance.schema';

export const maintenanceKeys = {
  all: ['maintenance'] as const,
  vehicle: (vehicleId: string) => [...maintenanceKeys.all, 'vehicle', vehicleId] as const,
  reminders: (vehicleId: string) => [...maintenanceKeys.all, 'reminders', vehicleId] as const,
  organization: (organizationId: string, page: number) =>
    [...maintenanceKeys.all, 'organization', organizationId, page] as const,
};

export function injectVehicleHistoryQuery(vehicleId: () => string) {
  const api = inject(MaintenanceApi);
  return injectQuery(() => ({
    queryKey: maintenanceKeys.vehicle(vehicleId()),
    queryFn: () => api.listVehicleHistory(vehicleId()),
  }));
}

export function injectRemindersQuery(vehicleId: () => string) {
  const api = inject(MaintenanceApi);
  return injectQuery(() => ({
    queryKey: maintenanceKeys.reminders(vehicleId()),
    queryFn: () => api.listReminders(vehicleId()),
  }));
}

export function injectReminderMutations(vehicleId: () => string) {
  const api = inject(MaintenanceApi);
  const queryClient = inject(QueryClient);
  const onSuccess = () =>
    queryClient.invalidateQueries({ queryKey: maintenanceKeys.reminders(vehicleId()) });
  return {
    save: injectMutation(() => ({
      mutationFn: ({ id, value }: { id: string | null; value: MaintenanceReminderValue }) =>
        api.saveReminder(vehicleId(), id, value),
      onSuccess,
    })),
    complete: injectMutation(() => ({
      mutationFn: (id: string) => api.completeReminder(vehicleId(), id),
      onSuccess,
    })),
    remove: injectMutation(() => ({
      mutationFn: (id: string) => api.deleteReminder(vehicleId(), id),
      onSuccess,
    })),
  };
}

export function injectOrganizationRecordsQuery(organizationId: () => string, page: () => number) {
  const api = inject(MaintenanceApi);
  return injectQuery(() => ({
    queryKey: maintenanceKeys.organization(organizationId(), page()),
    queryFn: () => api.listOrganizationRecords(organizationId(), page()),
  }));
}

/** A manual entry may raise the vehicle mileage, so the vehicle is refreshed too. */
export function injectMaintenanceMutations(vehicleId: () => string) {
  const api = inject(MaintenanceApi);
  const queryClient = inject(QueryClient);
  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: maintenanceKeys.vehicle(vehicleId()) });
    void queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
  };
  return {
    save: injectMutation(() => ({
      mutationFn: ({ id, value }: { id: string | null; value: MaintenanceRecordValue }) =>
        api.saveRecord(vehicleId(), id, value),
      onSuccess,
    })),
    remove: injectMutation(() => ({
      mutationFn: (id: string) => api.deleteRecord(vehicleId(), id),
      onSuccess,
    })),
  };
}

export function injectUpdateReportMutation(organizationId: () => string) {
  const api = inject(MaintenanceApi);
  const queryClient = inject(QueryClient);
  return injectMutation(() => ({
    mutationFn: (v: { recordId: string; result: string | null; recommendations: string | null }) =>
      api.updateReport(organizationId(), v.recordId, {
        result: v.result,
        recommendations: v.recommendations,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: maintenanceKeys.all }),
  }));
}
