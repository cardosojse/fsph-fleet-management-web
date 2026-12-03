import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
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

type SvoRequest = {
  id: string;
  protocolNumber: string;
  deceasedName: string | null;
  address: string;
  neighborhood: string;
  city: string;
  contactName: string;
  contactPhone: string;
  occurredAt: string;
  status: string;
  rejectionReason: string | null;
  notes: string | null;
};
type Page = { content: SvoRequest[]; totalPages: number; totalElements: number };
const base = '/api/v1/svo/requests';
const statuses: Record<string, string> = {
  PENDING_TRIAGE: 'Aguardando triagem',
  TRIAGED: 'Aprovada',
  REJECTED: 'Recusada',
  CANCELED: 'Cancelada',
  ORDER_GENERATED: 'Ordem gerada',
};
const locations = {
  DOMICILE: 'Domicílio',
  PUBLIC_WAY: 'Via pública',
  HOSPITAL: 'Hospital',
  HEALTH_POST: 'Posto de saúde',
  OTHER: 'Outro',
};

export function SvoRequestsPage({
  triage = false,
  create = false,
}: {
  triage?: boolean;
  create?: boolean;
}) {
  const { data: session } = useSession();
  const canRead = session?.permissions.includes('SVO_REQUESTS_READ');
  const canManage = session?.permissions.includes('SVO_REQUESTS_MANAGE');
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState(triage ? 'PENDING_TRIAGE' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [success, setSuccess] = useState('');
  const [selected, setSelected] = useState<SvoRequest>();
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: ['svo-requests', canRead, status, page],
    queryFn: ({ signal }) =>
      get<Page>(
        `${base}${canRead ? '' : '/my-requests'}?page=${page}&size=20${canRead && status ? `&status=${status}` : ''}`,
        signal,
      ),
  });
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) => String(fields.get(key) ?? '').trim();
    setBusy(true);
    setError(undefined);
    setSuccess('');
    try {
      const data = Object.fromEntries(
        [
          'deceasedName',
          'deceasedGender',
          'deathLocationType',
          'address',
          'neighborhood',
          'city',
          'referencePoint',
          'contactName',
          'contactPhone',
          'relationshipWithDeceased',
          'presumedCircumstance',
          'notes',
        ].map((key) => [key, value(key) || null]),
      );
      const result = await send<SvoRequest>(base, 'POST', {
        ...data,
        occurredAt: new Date(value('occurredAt')).toISOString(),
        deceasedAge: value('deceasedAge') ? Number(value('deceasedAge')) : null,
        hasSuspectedViolence: fields.has('hasSuspectedViolence'),
      });
      form.reset();
      setSuccess(`Solicitação ${result.protocolNumber} registrada.`);
      await cache.invalidateQueries({ queryKey: ['svo-requests'] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  async function decide(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      await send(`${base}/${selected.id}/triage`, 'PATCH', {
        approved: fields.get('approved') === 'true',
        rejectionReason: fields.get('reason') || null,
      });
      setSelected(undefined);
      await cache.invalidateQueries({ queryKey: ['svo-requests'] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={3}>
      <PageHeading
        title={
          triage ? 'Triagem do SVO' : create ? 'Nova solicitação do SVO' : 'Solicitações do SVO'
        }
        description="Ocorrências de óbito e atendimento do Serviço de Verificação de Óbitos."
      />
      <ApiFeedback error={error ?? query.error} />
      {success && <Alert severity="success">{success}</Alert>}
      {create && session?.permissions.includes('SVO_REQUESTS_WRITE') && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack component="form" spacing={2} onSubmit={(event) => void submit(event)}>
            <Typography component="h2" variant="h6">
              Dados da ocorrência
            </Typography>
            <TextField
              name="deceasedName"
              label="Nome do falecido (se conhecido)"
              slotProps={{ htmlInput: { maxLength: 150 } }}
            />
            <TextField
              name="deceasedAge"
              label="Idade (se conhecida)"
              type="number"
              slotProps={{ htmlInput: { min: 0, max: 150 } }}
            />
            <TextField
              name="deceasedGender"
              label="Gênero (se conhecido)"
              slotProps={{ htmlInput: { maxLength: 20 } }}
            />
            <TextField
              name="occurredAt"
              label="Data e hora aproximada do óbito"
              type="datetime-local"
              required
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              name="deathLocationType"
              label="Local da ocorrência"
              select
              required
              defaultValue=""
            >
              {Object.entries(locations).map(([key, label]) => (
                <MenuItem key={key} value={key}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            {(['address', 'neighborhood', 'city', 'contactName', 'contactPhone'] as const).map(
              (key, i) => (
                <TextField
                  key={key}
                  name={key}
                  label={
                    ['Endereço', 'Bairro', 'Cidade', 'Nome do contato', 'Telefone do contato'][i]
                  }
                  required
                  slotProps={{ htmlInput: { maxLength: [250, 100, 100, 150, 30][i] } }}
                />
              ),
            )}
            <TextField
              name="referencePoint"
              label="Ponto de referência"
              slotProps={{ htmlInput: { maxLength: 250 } }}
            />
            <TextField
              name="relationshipWithDeceased"
              label="Vínculo com o falecido"
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <TextField
              name="presumedCircumstance"
              label="Circunstância presumida"
              multiline
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <FormControlLabel
              control={<Checkbox name="hasSuspectedViolence" />}
              label="Há suspeita de violência"
            />
            <TextField
              name="notes"
              label="Observações"
              multiline
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <Button type="submit" variant="contained" disabled={busy}>
              Registrar solicitação SVO
            </Button>
          </Stack>
        </Paper>
      )}
      {canRead && (
        <TextField
          select
          label="Situação"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(0);
          }}
        >
          <MenuItem value="">Todas</MenuItem>
          {Object.entries(statuses).map(([key, label]) => (
            <MenuItem key={key} value={key}>
              {label}
            </MenuItem>
          ))}
        </TextField>
      )}
      {query.isPending ? (
        <Loading />
      ) : query.data?.content.length === 0 ? (
        <Typography>Nenhuma solicitação encontrada.</Typography>
      ) : (
        query.data?.content.map((r) => (
          <Paper key={r.id} variant="outlined" sx={{ p: 3 }}>
            <Stack spacing={1}>
              <Typography component="h2" variant="h6">
                {r.protocolNumber} · {r.deceasedName || 'Não identificado'}
              </Typography>
              <Chip sx={{ alignSelf: 'flex-start' }} label={statuses[r.status] ?? r.status} />
              <Typography>
                {r.address}, {r.neighborhood} · {r.city}
              </Typography>
              <Typography>
                Contato: {r.contactName} · {r.contactPhone}
              </Typography>
              <Typography>Ocorrência: {new Date(r.occurredAt).toLocaleString('pt-BR')}</Typography>
              {r.notes && <Typography>{r.notes}</Typography>}
              {r.rejectionReason && <Alert severity="warning">{r.rejectionReason}</Alert>}
              {triage && canManage && r.status === 'PENDING_TRIAGE' && (
                <Button disabled={busy} onClick={() => setSelected(r)}>
                  Realizar triagem
                </Button>
              )}
            </Stack>
          </Paper>
        ))
      )}
      {selected && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack component="form" spacing={2} onSubmit={(event) => void decide(event)}>
            <Typography component="h2" variant="h6">
              Triagem de {selected.protocolNumber}
            </Typography>
            <TextField name="approved" label="Decisão" select required defaultValue="true">
              <MenuItem value="true">Aprovar</MenuItem>
              <MenuItem value="false">Recusar</MenuItem>
            </TextField>
            <TextField
              name="reason"
              label="Justificativa (obrigatória na recusa)"
              multiline
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <Button type="submit" disabled={busy}>
              Salvar triagem
            </Button>
            <Button onClick={() => setSelected(undefined)}>Fechar</Button>
          </Stack>
        </Paper>
      )}
      <Stack direction="row" spacing={2}>
        <Button disabled={!page || busy} onClick={() => setPage((p) => p - 1)}>
          Anterior
        </Button>
        <Typography>
          Página {page + 1} de {Math.max(1, query.data?.totalPages ?? 1)}
        </Typography>
        <Button
          disabled={page + 1 >= (query.data?.totalPages ?? 0) || busy}
          onClick={() => setPage((p) => p + 1)}
        >
          Próxima
        </Button>
      </Stack>
    </Stack>
  );
}
