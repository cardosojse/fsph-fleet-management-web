export type TripRequest = {
  id: string;
  requesterName: string;
  departureAt: string;
  expectedReturnAt: string;
  origin: string;
  destination: string;
  purpose: string;
  passengerCount: number;
  status: string;
  rejectionReason: string | null;
  assignedDriverName: string | null;
  assignedVehiclePlate: string | null;
};
export type Availability = {
  availableVehicles: {
    id: string;
    plate: string;
    model: string;
    availablePassengerSeats: number;
  }[];
  availableDrivers: { driverId: string; name: string; licenseCategory: string }[];
};
export const tripStatus: Record<string, string> = {
  PENDING: 'Pendente de análise',
  APPROVED: 'Aprovada',
  SCHEDULED: 'Agendada',
  REJECTED: 'Recusada',
  CANCELED: 'Cancelada',
};
export function localDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
