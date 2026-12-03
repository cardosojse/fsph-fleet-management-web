import type { ReportFilters } from './reports.types';
export function canReadReport(indicator: string, permissions: string[]) {
  const has = (...names: string[]) => names.every((p) => permissions.includes(p));
  switch (indicator) {
    case 'fuelings':
    case 'vehicle-consumption':
    case 'recent-fuelings':
      return has('FUELINGS_READ');
    case 'maintenance-alerts':
      return has('MAINTENANCES_READ');
    case 'availability':
    case 'fleet-status':
      return has('VEHICLES_READ', 'TRIPS_READ');
    case 'triage':
      return has('SVO_REQUESTS_READ') || has('TRIP_REQUESTS_READ', 'TRIPS_READ');
    case 'daily-requests':
      return has('SVO_REQUESTS_READ') || has('TRIP_REQUESTS_READ');
    case 'ongoing-trips':
      return has('TRIPS_READ', 'VEHICLES_READ', 'DRIVERS_READ', 'SECTORS_READ');
    default:
      return false;
  }
}
export function initialReportFilters(permissions: string[]): ReportFilters {
  const svo = permissions.includes('SVO_REQUESTS_READ');
  const fleet = ['fuelings', 'fleet-status', 'maintenance-alerts'].find((p) =>
    canReadReport(p, permissions),
  );
  return {
    module: svo || !fleet ? 'svo' : 'fleet',
    kind: svo ? 'general' : 'individual',
    indicator: svo ? '' : (fleet ?? 'daily-requests'),
    startDate: '',
    endDate: '',
  };
}

export function canReadGeneral(permissions: string[]) {
  return (
    permissions.includes('SVO_REQUESTS_READ') ||
    [
      'VEHICLES_READ',
      'TRIPS_READ',
      'TRIP_REQUESTS_READ',
      'DRIVERS_READ',
      'SECTORS_READ',
      'FUELINGS_READ',
      'MAINTENANCES_READ',
    ].every((p) => permissions.includes(p))
  );
}
