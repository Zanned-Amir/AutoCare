import { inject } from '@angular/core';
import { QueryClient, injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

import { VehiclesApi } from './vehicles.api';
import { VehicleFormValue } from './vehicles.schema';

export const vehicleKeys = {
  all: ['vehicles'] as const,
  mine: () => [...vehicleKeys.all, 'mine'] as const,
  detail: (id: string) => [...vehicleKeys.all, 'detail', id] as const,
  photos: (id: string) => [...vehicleKeys.all, 'photos', id] as const,
  ofUser: (userId: string) => [...vehicleKeys.all, 'user', userId] as const,
  // Outside `all`: saving or deleting a vehicle must not refetch the catalog.
  makes: () => ['vehicle-makes'] as const,
};

/** Backoffice user page. */
export function injectUserVehiclesQuery(userId: () => string) {
  const api = inject(VehiclesApi);
  return injectQuery(() => ({
    queryKey: vehicleKeys.ofUser(userId()),
    queryFn: () => api.listUserVehicles(userId()),
  }));
}

export function injectVehicleQuery(id: () => string) {
  const api = inject(VehiclesApi);
  return injectQuery(() => ({
    queryKey: vehicleKeys.detail(id()),
    queryFn: () => api.getVehicle(id()),
    retry: false,
  }));
}

export function injectVehiclePhotosQuery(vehicleId: () => string) {
  const api = inject(VehiclesApi);
  return injectQuery(() => ({
    queryKey: vehicleKeys.photos(vehicleId()),
    queryFn: () => api.listPhotos(vehicleId()),
    staleTime: 2 * 60 * 1000, // URLs signées (valides 15 min) : on garde une marge
  }));
}

export function injectVehiclePhotoMutations(id: () => string) {
  const api = inject(VehiclesApi);
  const queryClient = inject(QueryClient);
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: vehicleKeys.photos(id()) });
  return {
    upload: injectMutation(() => ({
      mutationFn: (file: File) => api.uploadPhoto(id(), file),
      onSuccess,
    })),
    remove: injectMutation(() => ({
      mutationFn: (fileId: string) => api.deletePhoto(id(), fileId),
      onSuccess,
    })),
  };
}

export function injectMyVehiclesQuery() {
  const api = inject(VehiclesApi);
  return injectQuery(() => ({
    queryKey: vehicleKeys.mine(),
    queryFn: () => api.listMyVehicles(),
  }));
}

export function injectSaveVehicleMutation() {
  const api = inject(VehiclesApi);
  const queryClient = inject(QueryClient);
  return injectMutation(() => ({
    mutationFn: ({ id, value }: { id: string | null; value: VehicleFormValue }) =>
      id === null ? api.createVehicle(value) : api.updateVehicle(id, value),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehicleKeys.all }),
  }));
}

export function injectDeleteVehicleMutation() {
  const api = inject(VehiclesApi);
  const queryClient = inject(QueryClient);
  return injectMutation(() => ({
    mutationFn: (id: string) => api.deleteVehicle(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehicleKeys.all }),
  }));
}

export function injectVehicleMakesQuery() {
  const api = inject(VehiclesApi);
  return injectQuery(() => ({
    queryKey: vehicleKeys.makes(),
    queryFn: () => api.listVehicleMakes(),
    staleTime: Infinity,
  }));
}
