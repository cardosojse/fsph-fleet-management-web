import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Divider,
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

type Vehicle = {
  id: string;
  sectorId: string | null;
  plate: string;
  model: string;
  capacity: number;
  usageType: string;
  currentOdometerKm: number;
  year: number | null;
  fuelType: string | null;
  category: string | null;
  notes: string | null;
  active: boolean;
  inMaintenance: boolean;
};
type Document = {
  id: string;
  type: string;
  documentNumber: string;
  expiresOn: string;
  status: string;
  expired: boolean;
};
const base = '/api/v1/vehicles';
const documentTypes = { LICENSING: 'CRLV / Licenciamento', INSURANCE: 'Seguro', IPVA: 'IPVA' };

export function VehiclesPage() {
  const { data: session } = useSession();
  const cache = useQueryClient();
  const [selected, setSelected] = useState('');
  const [editing, setEditing] = useState<Vehicle>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [success, setSuccess] = useState('');
  const writable = session?.permissions.includes('VEHICLES_WRITE');
  const vehicles = useQuery({
    queryKey: ['vehicles'],
    queryFn: ({ signal }) => get<Vehicle[]>(base, signal),
  });
  const sectors = useQuery({
    queryKey: ['sectors'],
    queryFn: ({ signal }) => get<{ id: string; name: string }[]>('/api/v1/sectors', signal),
    enabled: !!session?.permissions.includes('SECTORS_READ'),
  });
  const documents = useQuery({
    queryKey: ['vehicle-documents', selected],
    queryFn: ({ signal }) => get<Document[]>(`${base}/${selected}/documents`, signal),
    enabled: !!selected,
  });
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    setBusy(true);
    setError(undefined);
    setSuccess('');
    try {
      const result = await send<Vehicle>(
        editing ? `${base}/${editing.id}` : base,
        editing ? 'PUT' : 'POST',
        {
          sectorId: value('sectorId') || null,
          plate: value('plate'),
          model: value('model'),
          capacity: Number(value('capacity')),
          usageType: value('usageType'),
          currentOdometerKm: Number(value('currentOdometerKm')),
          year: value('year') ? Number(value('year')) : null,
          fuelType: value('fuelType') || null,
          category: value('category') || null,
          notes: value('notes') || null,
        },
      );
      setSelected(result.id);
      setEditing(undefined);
      form.reset();
      setSuccess('Veículo salvo.');
      await cache.invalidateQueries({ queryKey: ['vehicles'] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  async function saveDocument(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError(undefined);
    try {
      await send(`${base}/${selected}/documents`, 'POST', {
        type: data.get('type'),
        documentNumber: data.get('documentNumber') || null,
        issuedOn: data.get('issuedOn') || null,
        expiresOn: data.get('expiresOn'),
      });
      form.reset();
      await cache.invalidateQueries({ queryKey: ['vehicle-documents', selected] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  const current = vehicles.data?.find((v) => v.id === selected);
  return (
    <Stack spacing={3}>
      <PageHeading
        title="Veículos"
        description="Cadastro, situação operacional e histórico dos documentos da frota."
      />
      <ApiFeedback error={error ?? vehicles.error ?? sectors.error ?? documents.error} />
      {success && <Alert severity="success">{success}</Alert>}
      {writable && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack
            key={editing?.id ?? 'new'}
            component="form"
            spacing={2}
            onSubmit={(event) => void save(event)}
          >
            <Typography component="h2" variant="h6">
              {editing ? `Editar ${editing.plate}` : 'Cadastrar veículo'}
            </Typography>
            <TextField
              name="plate"
              label="Placa"
              required
              defaultValue={editing?.plate ?? ''}
              slotProps={{ htmlInput: { maxLength: 11 } }}
            />
            <TextField
              name="model"
              label="Modelo / marca"
              required
              defaultValue={editing?.model ?? ''}
              slotProps={{ htmlInput: { maxLength: 150 } }}
            />
            <TextField
              name="year"
              label="Ano"
              type="number"
              defaultValue={editing?.year ?? ''}
              slotProps={{ htmlInput: { min: 1900, max: 2100 } }}
            />
            <TextField select name="sectorId" label="Setor" defaultValue={editing?.sectorId ?? ''}>
              <MenuItem value="">Sem setor</MenuItem>
              {sectors.data?.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              name="fuelType"
              label="Combustível"
              defaultValue={editing?.fuelType ?? ''}
            >
              <MenuItem value="">Não informado</MenuItem>
              {['GASOLINE', 'ETHANOL', 'DIESEL', 'FLEX', 'ELECTRIC', 'HYBRID'].map((v, i) => (
                <MenuItem key={v} value={v}>
                  {['Gasolina', 'Etanol', 'Diesel', 'Flex', 'Elétrico', 'Híbrido'][i]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              name="category"
              label="Categoria"
              defaultValue={editing?.category ?? ''}
              slotProps={{ htmlInput: { maxLength: 50 } }}
            />
            <TextField
              name="capacity"
              label="Capacidade (incluindo motorista)"
              type="number"
              required
              defaultValue={editing?.capacity ?? ''}
              slotProps={{ htmlInput: { min: 1 } }}
            />
            <TextField
              name="usageType"
              label="Tipo de uso"
              required
              defaultValue={editing?.usageType ?? ''}
              slotProps={{ htmlInput: { maxLength: 50 } }}
            />
            <TextField
              name="currentOdometerKm"
              label="Quilometragem atual"
              type="number"
              required
              defaultValue={editing?.currentOdometerKm ?? 0}
              slotProps={{ htmlInput: { min: editing?.currentOdometerKm ?? 0 } }}
            />
            <TextField
              name="notes"
              label="Observações"
              multiline
              defaultValue={editing?.notes ?? ''}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
            />
            <Button type="submit" variant="contained" disabled={busy}>
              Salvar veículo
            </Button>
            {editing && <Button onClick={() => setEditing(undefined)}>Cancelar edição</Button>}
          </Stack>
        </Paper>
      )}
      {vehicles.isPending ? (
        <Loading />
      ) : (
        <TextField
          select
          label="Consultar veículo"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          {vehicles.data?.map((v) => (
            <MenuItem key={v.id} value={v.id}>
              {v.plate} · {v.model}
            </MenuItem>
          ))}
        </TextField>
      )}
      {current && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography component="h2" variant="h6">
              {current.plate} · {current.model}
            </Typography>
            <Typography>
              {!current.active ? 'Inativo' : current.inMaintenance ? 'Em manutenção' : 'Ativo'} ·{' '}
              {current.currentOdometerKm} km · {current.capacity} ocupantes
            </Typography>
            {writable && current.active && (
              <Button onClick={() => setEditing(current)}>Editar cadastro</Button>
            )}
            <Divider />
            <Typography component="h3">Documentos</Typography>
            {documents.data?.length === 0 && <Typography>Nenhum documento cadastrado.</Typography>}
            {documents.data?.map((d) => (
              <Typography key={d.id}>
                {documentTypes[d.type as keyof typeof documentTypes] ?? d.type} · {d.documentNumber}{' '}
                · validade {d.expiresOn} ·{' '}
                {d.status === 'ACTIVE' ? (d.expired ? 'Vencido' : 'Vigente') : 'Substituído'}
              </Typography>
            ))}
            {writable && current.active && (
              <Stack component="form" spacing={2} onSubmit={(event) => void saveDocument(event)}>
                <TextField name="type" select label="Documento" required defaultValue="LICENSING">
                  {Object.entries(documentTypes).map(([v, label]) => (
                    <MenuItem key={v} value={v}>
                      {label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField name="documentNumber" label="Número do documento" />
                <TextField
                  name="issuedOn"
                  label="Emissão"
                  type="date"
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  name="expiresOn"
                  label="Validade"
                  type="date"
                  required
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <Button type="submit" disabled={busy}>
                  Registrar documento
                </Button>
              </Stack>
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
