import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useSession } from '@/features/auth/useSession';
import { get, send } from '@/shared/api/http';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';

type Permission = string;
// The catalog includes permissions that may not currently belong to any role.
const catalog: Permission[] = [
  'USERS_READ',
  'USERS_WRITE',
  'SECTORS_READ',
  'SECTORS_WRITE',
  'PERMISSIONS_READ',
  'PERMISSIONS_WRITE',
  'VEHICLES_READ',
  'VEHICLES_WRITE',
  'VEHICLES_ASSIGNED_READ',
  'TRIPS_WRITE',
  'TRIPS_READ',
  'DRIVERS_READ',
  'DRIVERS_WRITE',
  'MAINTENANCES_READ',
  'MAINTENANCES_WRITE',
  'FUEL_STATIONS_READ',
  'FUEL_STATIONS_WRITE',
  'FUELINGS_READ',
  'FUELINGS_WRITE',
  'TRIP_REQUESTS_READ',
  'TRIP_REQUESTS_WRITE',
  'TRIP_REQUESTS_MANAGE',
  'NOTIFICATIONS_READ',
  'SVO_TEAMS_READ',
  'SVO_TEAMS_WRITE',
  'SVO_SHIFTS_READ',
  'SVO_SHIFTS_WRITE',
  'AUDIT_LOGS_READ',
  'FUEL_CARDS_READ',
  'FUEL_CARDS_WRITE',
  'SVO_REQUESTS_READ',
  'SVO_REQUESTS_WRITE',
  'SVO_REQUESTS_MANAGE',
];
const labels: Record<string, string> = {
  USERS: 'Usuários',
  SECTORS: 'Setores',
  PERMISSIONS: 'Permissões',
  VEHICLES: 'Veículos',
  TRIPS: 'Viagens',
  DRIVERS: 'Motoristas',
  MAINTENANCES: 'Manutenções',
  FUEL_STATIONS: 'Postos',
  FUELINGS: 'Abastecimentos',
  TRIP_REQUESTS: 'Solicitações de viagem',
  NOTIFICATIONS: 'Notificações',
  SVO_TEAMS: 'SVO · Equipes',
  SVO_SHIFTS: 'SVO · Plantões',
  AUDIT_LOGS: 'Auditoria',
  FUEL_CARDS: 'Cartões de combustível',
  SVO_REQUESTS: 'SVO · Solicitações',
};
function group(p: string) {
  return p.replace(/_(READ|WRITE|MANAGE)$/, '').replace('_ASSIGNED', '');
}
function action(p: string) {
  return p.includes('ASSIGNED')
    ? 'Consultar veículos vinculados'
    : p.endsWith('_READ')
      ? 'Consultar'
      : p.endsWith('_WRITE')
        ? 'Cadastrar e editar'
        : 'Analisar e gerenciar';
}

export function PermissionsPage() {
  const query = useQuery({
    queryKey: ['role-permissions'],
    queryFn: ({ signal }) => get<Record<string, Permission[]>>('/api/v1/roles/permissions', signal),
  });
  const writable = useSession().data?.permissions.includes('PERMISSIONS_WRITE');
  const cache = useQueryClient();
  const [role, setRole] = useState('');
  const [draft, setDraft] = useState<Permission[]>();
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  const selected = role || Object.keys(query.data ?? {}).find((r) => r !== 'ADMIN') || '';
  const editable = writable && selected !== 'ADMIN';
  const original = query.data?.[selected] ?? [];
  const value = draft ?? original;
  const dirty = value.length !== original.length || value.some((p) => !original.includes(p));
  async function save() {
    setBusy(true);
    setError(undefined);
    setSaved(false);
    try {
      await send(`/api/v1/roles/${selected}/permissions`, 'PUT', { permissions: value });
      await cache.invalidateQueries({ queryKey: ['role-permissions'] });
      await cache.invalidateQueries({ queryKey: ['session'] });
      setDraft(undefined);
      setSaved(true);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={3}>
      <PageHeading
        title="Permissões"
        description="Escolha um perfil e revise as permissões por módulo."
      />
      <ApiFeedback error={error ?? query.error} />
      {query.isPending ? (
        <Loading />
      ) : (
        <>
          <TextField
            select
            label="Perfil"
            value={selected}
            disabled={busy || dirty}
            helperText={dirty ? 'Salve ou descarte as alterações antes de trocar de perfil.' : ''}
            onChange={(event) => {
              setRole(event.target.value);
              setDraft(undefined);
              setSaved(false);
            }}
          >
            {Object.keys(query.data ?? {}).map((r) => (
              <MenuItem key={r} value={r}>
                {r.replaceAll('_', ' ')}
              </MenuItem>
            ))}
          </TextField>
          {selected === 'ADMIN' && (
            <Alert severity="info">As permissões de administrador são fixas.</Alert>
          )}
          {saved && <Alert severity="success">Permissões salvas.</Alert>}
          <TextField
            label="Buscar módulo ou permissão"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Paper variant="outlined">
            <Stack sx={{ p: 2, alignItems: 'center' }} direction="row" spacing={2}>
              <Typography>{value.length} permissões selecionadas</Typography>
              <Chip label={dirty ? 'Alterações pendentes' : 'Salvo'} />
            </Stack>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: '1fr',
                  md: 'repeat(2, minmax(0, 1fr))',
                  lg: 'repeat(3, minmax(0, 1fr))',
                },
                alignItems: 'start',
                gap: 1,
                p: 2,
              }}
            >
              {Object.entries(labels)
                .filter(
                  ([key, label]) =>
                    `${key} ${label}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()) ||
                    catalog.some(
                      (p) =>
                        group(p) === key &&
                        p.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
                    ),
                )
                .map(([key, label]) => {
                  const items = catalog.filter((p) => group(p) === key);
                  return (
                    <Accordion key={key} defaultExpanded={key === 'USERS'}>
                      <AccordionSummary expandIcon={<span aria-hidden="true">⌄</span>}>
                        <Typography>
                          {label} · {items.filter((p) => value.includes(p)).length}/{items.length}
                        </Typography>
                      </AccordionSummary>
                      <AccordionDetails>
                        <Stack>
                          {items.map((p) => (
                            <FormControlLabel
                              key={p}
                              label={action(p)}
                              control={
                                <Checkbox
                                  disabled={!editable || busy}
                                  checked={value.includes(p)}
                                  onChange={(_, checked) => {
                                    setDraft(
                                      checked ? [...value, p] : value.filter((item) => item !== p),
                                    );
                                    setSaved(false);
                                  }}
                                />
                              }
                            />
                          ))}
                        </Stack>
                      </AccordionDetails>
                    </Accordion>
                  );
                })}
            </Box>
          </Paper>
          {editable && (
            <Stack direction="row" spacing={2}>
              <Button variant="contained" disabled={!dirty || busy} onClick={() => void save()}>
                Salvar perfil
              </Button>
              <Button disabled={!dirty || busy} onClick={() => setDraft(undefined)}>
                Descartar alterações
              </Button>
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}
