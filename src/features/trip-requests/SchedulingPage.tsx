import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Chip,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { get, send } from '@/shared/api/http';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';
import { type TripRequest, type Availability, tripStatus } from './types';

export function SchedulingPage() {
  const [status, setStatus] = useState('PENDING');
  const [selected, setSelected] = useState<TripRequest>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: ['scheduling', status],
    queryFn: ({ signal }) => get<TripRequest[]>(`/api/v1/trip-requests?status=${status}`, signal),
  });
  const availability = useQuery({
    queryKey: ['trip-availability', selected?.id],
    queryFn: ({ signal }) =>
      get<Availability>(`/api/v1/trip-requests/${selected!.id}/availability`, signal),
    enabled: !!selected,
  });
  async function decide(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const data = new FormData(event.currentTarget);
    const action = String(data.get('action'));
    setBusy(true);
    setError(undefined);
    try {
      await send(
        `/api/v1/trip-requests/${selected.id}/${action}`,
        'PATCH',
        action === 'reject'
          ? { rejectionReason: data.get('reason') }
          : action === 'approve'
            ? { decisionNotes: data.get('notes') }
            : { vehicleId: data.get('vehicleId'), driverId: data.get('driverId') },
      );
      setSelected(undefined);
      await cache.invalidateQueries({ queryKey: ['scheduling'] });
      await cache.invalidateQueries({ queryKey: ['trip-availability'] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={3}>
      <PageHeading
        title="Análise e agendamento"
        description="Analise os pedidos e reserve veículo e motorista conforme a disponibilidade."
      />
      <ApiFeedback error={error ?? query.error ?? availability.error} />
      <Tabs
        value={status}
        onChange={(_, value: string) => {
          setStatus(value);
          setSelected(undefined);
        }}
        variant="scrollable"
      >
        <Tab value="PENDING" label="Pendentes de análise" />
        <Tab value="APPROVED" label="Aguardando agendamento" />
        <Tab value="SCHEDULED" label="Agendadas" />
      </Tabs>
      {query.isPending ? (
        <Loading />
      ) : query.data?.length === 0 ? (
        <Alert severity="info">Nenhum pedido nesta etapa.</Alert>
      ) : (
        query.data?.map((r) => (
          <Paper key={r.id} variant="outlined" sx={{ p: 3 }}>
            <Stack spacing={1}>
              <Typography component="h2" variant="h6">
                {r.origin} → {r.destination}
              </Typography>
              <Typography>
                Solicitante: {r.requesterName} · {r.passengerCount} passageiros
              </Typography>
              <Typography>
                {new Date(r.departureAt).toLocaleString('pt-BR')} a{' '}
                {new Date(r.expectedReturnAt).toLocaleString('pt-BR')}
              </Typography>
              <Typography>{r.purpose}</Typography>
              <Chip sx={{ alignSelf: 'flex-start' }} label={tripStatus[r.status]} />
              {r.status === 'SCHEDULED' ? (
                <Typography>
                  {r.assignedVehiclePlate} · {r.assignedDriverName}
                </Typography>
              ) : (
                <Button disabled={busy} onClick={() => setSelected(r)}>
                  {r.status === 'PENDING'
                    ? 'Analisar pedido'
                    : 'Consultar disponibilidade e agendar'}
                </Button>
              )}
            </Stack>
          </Paper>
        ))
      )}
      {selected && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack spacing={3}>
            <Typography component="h2" variant="h6">
              {selected.requesterName} · {selected.origin} → {selected.destination}
            </Typography>
            {selected.status === 'PENDING' ? (
              <>
                <Stack component="form" spacing={2} onSubmit={(event) => void decide(event)}>
                  <input type="hidden" name="action" value="approve" />
                  <TextField
                    name="notes"
                    label="Observações da aprovação"
                    multiline
                    slotProps={{ htmlInput: { maxLength: 500 } }}
                  />
                  <Button type="submit" variant="contained" disabled={busy}>
                    Aprovar pedido
                  </Button>
                </Stack>
                <Stack component="form" spacing={2} onSubmit={(event) => void decide(event)}>
                  <input type="hidden" name="action" value="reject" />
                  <TextField
                    name="reason"
                    label="Justificativa da recusa"
                    required
                    multiline
                    slotProps={{ htmlInput: { maxLength: 500 } }}
                  />
                  <Button type="submit" color="error" disabled={busy}>
                    Recusar pedido
                  </Button>
                </Stack>
              </>
            ) : availability.isPending ? (
              <Loading />
            ) : (
              <Stack component="form" spacing={2} onSubmit={(event) => void decide(event)}>
                <input type="hidden" name="action" value="schedule" />
                <TextField
                  name="vehicleId"
                  select
                  label="Veículo disponível"
                  defaultValue=""
                  required
                >
                  {availability.data?.availableVehicles.map((v) => (
                    <MenuItem key={v.id} value={v.id}>
                      {v.plate} · {v.model} · {v.availablePassengerSeats} passageiros
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  name="driverId"
                  select
                  label="Motorista disponível"
                  defaultValue=""
                  required
                >
                  {availability.data?.availableDrivers.map((d) => (
                    <MenuItem key={d.driverId} value={d.driverId}>
                      {d.name} · CNH {d.licenseCategory}
                    </MenuItem>
                  ))}
                </TextField>
                {availability.data &&
                  (!availability.data.availableVehicles.length ||
                    !availability.data.availableDrivers.length) && (
                    <Alert severity="warning">
                      Não há veículo ou motorista disponível para este período.
                    </Alert>
                  )}
                <Button
                  type="submit"
                  variant="contained"
                  disabled={
                    busy ||
                    !availability.data?.availableVehicles.length ||
                    !availability.data.availableDrivers.length
                  }
                >
                  Confirmar agendamento
                </Button>
              </Stack>
            )}
            <Button disabled={busy} onClick={() => setSelected(undefined)}>
              Fechar análise
            </Button>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
