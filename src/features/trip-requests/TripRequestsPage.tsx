import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import { get, send } from '@/shared/api/http';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';
import { type TripRequest, tripStatus, localDateTime } from './types';

export function TripRequestsPage() {
  const query = useQuery({
    queryKey: ['my-trip-requests'],
    queryFn: ({ signal }) => get<TripRequest[]>('/api/v1/trip-requests/mine', signal),
  });
  const cache = useQueryClient();
  const [editing, setEditing] = useState<TripRequest>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [success, setSuccess] = useState('');
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError(undefined);
    setSuccess('');
    try {
      await send(
        `/api/v1/trip-requests${editing ? `/${editing.id}` : ''}`,
        editing ? 'PUT' : 'POST',
        {
          departureAt: new Date(String(data.get('departureAt'))).toISOString(),
          expectedReturnAt: new Date(String(data.get('expectedReturnAt'))).toISOString(),
          origin: data.get('origin'),
          destination: data.get('destination'),
          purpose: data.get('purpose'),
          passengerCount: Number(data.get('passengerCount')),
        },
      );
      setEditing(undefined);
      form.reset();
      setSuccess('Solicitação enviada para análise.');
      await cache.invalidateQueries({ queryKey: ['my-trip-requests'] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  async function cancel(id: string) {
    setBusy(true);
    setError(undefined);
    try {
      await send(`/api/v1/trip-requests/${id}/cancel`, 'PATCH');
      await cache.invalidateQueries({ queryKey: ['my-trip-requests'] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={3}>
      <PageHeading
        title="Solicitação de viagem"
        description="Envie seu pedido e acompanhe a análise e o agendamento."
      />
      <ApiFeedback error={error ?? query.error} />
      {success && <Alert severity="success">{success}</Alert>}
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack
          key={editing?.id ?? 'new'}
          component="form"
          spacing={2}
          onSubmit={(event) => void submit(event)}
        >
          <Typography component="h2" variant="h6">
            {editing ? 'Editar solicitação pendente' : 'Nova solicitação'}
          </Typography>
          <TextField
            name="origin"
            label="Origem"
            required
            defaultValue={editing?.origin ?? ''}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <TextField
            name="destination"
            label="Destino"
            required
            defaultValue={editing?.destination ?? ''}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <TextField
            name="purpose"
            label="Finalidade"
            required
            multiline
            defaultValue={editing?.purpose ?? ''}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <TextField
            name="passengerCount"
            label="Passageiros"
            type="number"
            required
            defaultValue={editing?.passengerCount ?? 1}
            slotProps={{ htmlInput: { min: 1 } }}
          />
          <TextField
            name="departureAt"
            label="Saída"
            type="datetime-local"
            required
            defaultValue={editing ? localDateTime(editing.departureAt) : ''}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            name="expectedReturnAt"
            label="Retorno previsto"
            type="datetime-local"
            required
            defaultValue={editing ? localDateTime(editing.expectedReturnAt) : ''}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Button type="submit" variant="contained" disabled={busy}>
            Enviar solicitação
          </Button>
          {editing && <Button onClick={() => setEditing(undefined)}>Cancelar edição</Button>}
        </Stack>
      </Paper>
      <Typography component="h2" variant="h6">
        Minhas solicitações
      </Typography>
      {query.isPending ? (
        <Loading />
      ) : query.data?.length === 0 ? (
        <Typography>Nenhuma solicitação.</Typography>
      ) : (
        query.data?.map((r) => (
          <Paper key={r.id} variant="outlined" sx={{ p: 3 }}>
            <Stack spacing={1}>
              <Typography component="h3">
                {r.origin} → {r.destination}
              </Typography>
              <Chip label={tripStatus[r.status] ?? r.status} sx={{ alignSelf: 'flex-start' }} />
              <Typography>
                {new Date(r.departureAt).toLocaleString('pt-BR')} · {r.passengerCount} passageiros
              </Typography>
              <Typography>{r.purpose}</Typography>
              {r.assignedVehiclePlate && (
                <Typography>
                  Veículo {r.assignedVehiclePlate} · Motorista {r.assignedDriverName ?? 'A definir'}
                </Typography>
              )}
              {r.rejectionReason && <Alert severity="warning">{r.rejectionReason}</Alert>}
              {r.status === 'PENDING' && (
                <Stack direction="row" spacing={2}>
                  <Button disabled={busy} onClick={() => setEditing(r)}>
                    Editar pedido
                  </Button>
                  <Button disabled={busy} color="error" onClick={() => void cancel(r.id)}>
                    Cancelar pedido
                  </Button>
                </Stack>
              )}
            </Stack>
          </Paper>
        ))
      )}
    </Stack>
  );
}
