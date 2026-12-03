import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useSession } from '@/features/auth/useSession';
import { get, send } from '@/shared/api/http';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';
import { localDateTime } from '@/features/trip-requests/types';
import type { Team } from './SvoTeamsPage';

type Shift = {
  id: string;
  teamId: string;
  teamName: string;
  vehicleId: string | null;
  vehiclePlate: string | null;
  startAt: string;
  endAt: string;
  shiftType: string | null;
  notes: string | null;
  status: string;
};
type Coverage = {
  from: string;
  to: string;
  gaps: { gapStart: string; gapEnd: string; durationMinutes: number }[];
};
const base = '/api/v1/svo/shifts';
export function SvoShiftsPage() {
  const { data: session } = useSession();
  const writable = session?.permissions.includes('SVO_SHIFTS_WRITE');
  const query = useQuery({
    queryKey: ['svo-shifts'],
    queryFn: ({ signal }) => get<Shift[]>(base, signal),
  });
  const teams = useQuery({
    queryKey: ['svo-teams'],
    queryFn: ({ signal }) => get<Team[]>('/api/v1/svo/teams', signal),
    enabled: !!writable && !!session?.permissions.includes('SVO_TEAMS_READ'),
  });
  const vehicles = useQuery({
    queryKey: ['vehicles'],
    queryFn: ({ signal }) =>
      get<{ id: string; plate: string; active: boolean }[]>('/api/v1/vehicles', signal),
    enabled:
      !!writable &&
      !!session?.permissions.includes('VEHICLES_READ') &&
      session.role !== 'MOTORISTA',
  });
  const cache = useQueryClient();
  const [editing, setEditing] = useState<Shift>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [coverage, setCoverage] = useState<Coverage>();
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError(undefined);
    try {
      await send(editing ? `${base}/${editing.id}` : base, editing ? 'PUT' : 'POST', {
        teamId: data.get('teamId'),
        vehicleId: data.get('vehicleId') || null,
        startAt: new Date(String(data.get('startAt'))).toISOString(),
        endAt: new Date(String(data.get('endAt'))).toISOString(),
        shiftType: data.get('shiftType') || null,
        notes: data.get('notes') || null,
      });
      setEditing(undefined);
      setCoverage(undefined);
      form.reset();
      await cache.invalidateQueries({ queryKey: ['svo-shifts'] });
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
      await send(`${base}/${id}/cancel`, 'PATCH');
      setCoverage(undefined);
      await cache.invalidateQueries({ queryKey: ['svo-shifts'] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  async function inspectCoverage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError(undefined);
    setCoverage(undefined);
    try {
      setCoverage(
        await get<Coverage>(
          `${base}/coverage-gaps?${new URLSearchParams({ from: new Date(String(fields.get('from'))).toISOString(), to: new Date(String(fields.get('to'))).toISOString() })}`,
        ),
      );
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={3}>
      <PageHeading
        title="Plantões e escalas do SVO"
        description="Organize as equipes por período e consulte lacunas na cobertura."
      />
      <ApiFeedback error={error ?? query.error ?? teams.error ?? vehicles.error} />
      {writable && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack
            key={editing?.id ?? 'new'}
            component="form"
            spacing={2}
            onSubmit={(event) => void save(event)}
          >
            <Typography component="h2" variant="h6">
              {editing ? 'Editar plantão' : 'Novo plantão'}
            </Typography>
            <TextField
              name="teamId"
              label="Equipe"
              select
              required
              defaultValue={editing?.teamId ?? ''}
            >
              {teams.data
                ?.filter((t) => t.active || t.id === editing?.teamId)
                .map((t) => (
                  <MenuItem key={t.id} value={t.id}>
                    {t.name}
                  </MenuItem>
                ))}
            </TextField>
            <TextField
              name="vehicleId"
              label="Veículo (opcional)"
              select
              defaultValue={editing?.vehicleId ?? ''}
            >
              <MenuItem value="">Sem veículo</MenuItem>
              {vehicles.data
                ?.filter((v) => v.active || v.id === editing?.vehicleId)
                .map((v) => (
                  <MenuItem key={v.id} value={v.id}>
                    {v.plate}
                  </MenuItem>
                ))}
            </TextField>
            <TextField
              name="startAt"
              label="Início do plantão"
              type="datetime-local"
              required
              defaultValue={editing ? localDateTime(editing.startAt) : ''}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              name="endAt"
              label="Fim do plantão"
              type="datetime-local"
              required
              defaultValue={editing ? localDateTime(editing.endAt) : ''}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              name="shiftType"
              label="Tipo de plantão"
              defaultValue={editing?.shiftType ?? ''}
              slotProps={{ htmlInput: { maxLength: 50 } }}
            />
            <TextField
              name="notes"
              label="Observações"
              multiline
              defaultValue={editing?.notes ?? ''}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <Button type="submit" variant="contained" disabled={busy || !teams.data?.length}>
              Salvar plantão
            </Button>
            {editing && <Button onClick={() => setEditing(undefined)}>Cancelar edição</Button>}
          </Stack>
        </Paper>
      )}
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack component="form" spacing={2} onSubmit={(event) => void inspectCoverage(event)}>
          <Typography component="h2" variant="h6">
            Cobertura da escala
          </Typography>
          <TextField
            name="from"
            label="Consultar desde"
            type="datetime-local"
            required
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            name="to"
            label="Consultar até"
            type="datetime-local"
            required
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Button type="submit" disabled={busy}>
            Consultar lacunas
          </Button>
        </Stack>
        {coverage &&
          (coverage.gaps.length ? (
            coverage.gaps.map((gap, i) => (
              <Alert key={i} severity="warning" sx={{ mt: 2 }}>
                Sem cobertura: {new Date(gap.gapStart).toLocaleString('pt-BR')} a{' '}
                {new Date(gap.gapEnd).toLocaleString('pt-BR')}
              </Alert>
            ))
          ) : (
            <Alert severity="success" sx={{ mt: 2 }}>
              O período possui cobertura completa.
            </Alert>
          ))}
      </Paper>
      {query.isPending ? (
        <Loading />
      ) : query.data?.length === 0 ? (
        <Typography>Nenhum plantão cadastrado.</Typography>
      ) : (
        query.data?.map((s) => (
          <Paper key={s.id} variant="outlined" sx={{ p: 3 }}>
            <Stack spacing={1}>
              <Typography component="h2" variant="h6">
                {s.teamName} · {s.shiftType || 'Plantão'}
              </Typography>
              <Typography>
                {new Date(s.startAt).toLocaleString('pt-BR')} a{' '}
                {new Date(s.endAt).toLocaleString('pt-BR')}
              </Typography>
              <Typography>
                {s.vehiclePlate || 'Sem veículo'} ·{' '}
                {s.status === 'SCHEDULED'
                  ? 'Agendado'
                  : s.status === 'CANCELED'
                    ? 'Cancelado'
                    : s.status}
              </Typography>
              <Typography>{s.notes}</Typography>
              {writable && s.status !== 'CANCELED' && (
                <Stack direction="row" spacing={2}>
                  <Button disabled={busy} onClick={() => setEditing(s)}>
                    Editar plantão
                  </Button>
                  <Button color="error" disabled={busy} onClick={() => void cancel(s.id)}>
                    Cancelar plantão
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
