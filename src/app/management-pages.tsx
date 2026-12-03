import { lazy } from 'react';
export const TripRequestsPage = lazy(() =>
  import('@/features/trip-requests/TripRequestsPage').then((m) => ({
    default: m.TripRequestsPage,
  })),
);

export const SchedulingPage = lazy(() =>
  import('@/features/trip-requests/SchedulingPage').then((m) => ({ default: m.SchedulingPage })),
);

export const SvoRequestsPage = lazy(() =>
  import('@/features/svo/SvoRequestsPage').then((m) => ({ default: m.SvoRequestsPage })),
);

export const SvoTeamsPage = lazy(() =>
  import('@/features/svo/SvoTeamsPage').then((m) => ({ default: m.SvoTeamsPage })),
);

export const SvoShiftsPage = lazy(() =>
  import('@/features/svo/SvoShiftsPage').then((m) => ({ default: m.SvoShiftsPage })),
);

export const PermissionsPage = lazy(() =>
  import('@/features/permissions/PermissionsPage').then((m) => ({ default: m.PermissionsPage })),
);

export const VehiclesPage = lazy(() =>
  import('@/features/vehicles/VehiclesPage').then((m) => ({ default: m.VehiclesPage })),
);

export const DriversPage = lazy(() =>
  import('@/features/drivers/DriversPage').then((m) => ({ default: m.DriversPage })),
);

export const FleetImportPage = lazy(() =>
  import('@/features/imports/FleetImportPage').then((m) => ({ default: m.FleetImportPage })),
);
