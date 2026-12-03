import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Divider,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useSession } from '@/features/auth/useSession';
import { get, send, downloadFile } from '@/shared/api/http';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';

type Driver = { id: string; name: string; email: string; active: boolean; userId: string };
type User = { id: string; name: string };
type Sector = { id: string; name: string };
type License = {
  id: string;
  licenseNumber: string;
  category: string;
  expiresOn: string;
  status: string;
};
type Document = { id: string; filename: string; licenseId: string | null };
const base = '/api/v1/drivers';

export function DriversPage() {
  const { data: session } = useSession();
  const cache = useQueryClient();
  const [selected, setSelected] = useState('');
  const [mode, setMode] = useState('existing');
  const [error, setError] = useState<unknown>();
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const writable = session?.permissions.includes('DRIVERS_WRITE');
  const drivers = useQuery({
    queryKey: ['drivers'],
    queryFn: ({ signal }) => get<Driver[]>(base, signal),
  });
  const users = useQuery({
    queryKey: ['driver-candidates'],
    queryFn: ({ signal }) => get<User[]>('/api/v1/drivers/candidates', signal),
    enabled: !!writable,
  });
  const sectors = useQuery({
    queryKey: ['sectors'],
    queryFn: ({ signal }) => get<Sector[]>('/api/v1/sectors', signal),
    enabled: !!writable && mode === 'new',
  });
  const licenses = useQuery({
    queryKey: ['driver-licenses', selected],
    queryFn: ({ signal }) => get<License[]>(`${base}/${selected}/licenses`, signal),
    enabled: !!selected,
  });
  const documents = useQuery({
    queryKey: ['driver-documents', selected],
    queryFn: ({ signal }) => get<Document[]>(`${base}/${selected}/documents`, signal),
    enabled: !!selected,
  });

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (name: string) => String(fields.get(name) ?? '').trim();
    setBusy(true);
    setError(undefined);
    setSuccess('');
    try {
      const data = {
        ...(mode === 'existing'
          ? { userId: value('userId') }
          : {
              newUser: {
                name: value('name'),
                email: value('email'),
                password: fields.get('password'),
                sectorId: value('sectorId'),
              },
            }),
        license: {
          licenseNumber: value('licenseNumber'),
          category: value('category'),
          issuedOn: value('issuedOn'),
          expiresOn: value('expiresOn'),
        },
      };
      const payload = new FormData();
      payload.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));
      for (const key of ['cnh', 'documents']) {
        for (const file of fields.getAll(key)) {
          if (file instanceof File && file.size) {
            if (file.size > 5 * 1024 * 1024) throw new Error('Cada arquivo deve ter até 5 MB.');
            payload.append(key, file);
          }
        }
      }
      const created = await send<Driver>(`${base}/registration`, 'POST', payload);
      form.reset();
      setSelected(created.id);
      setSuccess('Motorista, CNH e documentos cadastrados.');
      await cache.invalidateQueries({ queryKey: ['drivers'] });
      await cache.invalidateQueries({ queryKey: ['driver-candidates'] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const licenseId = String(data.get('licenseId') ?? '');
    data.delete('licenseId');
    setBusy(true);
    setError(undefined);
    try {
      await send(
        `${base}/${selected}/documents${licenseId ? `?licenseId=${encodeURIComponent(licenseId)}` : ''}`,
        'POST',
        data,
      );
      form.reset();
      await cache.invalidateQueries({ queryKey: ['driver-documents', selected] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={3}>
      <PageHeading
        title="Motoristas e documentos"
        description="Cadastre o motorista, a CNH e seus arquivos no mesmo formulário."
      />
      <ApiFeedback
        error={
          error ??
          drivers.error ??
          users.error ??
          sectors.error ??
          licenses.error ??
          documents.error
        }
      />
      {success && <Alert severity="success">{success}</Alert>}
      {writable && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack component="form" spacing={2} onSubmit={(event) => void register(event)}>
            <Typography variant="h6" component="h2">
              Cadastrar motorista
            </Typography>
            <TextField
              select
              label="Vincular usuário"
              value={mode}
              onChange={(event) => setMode(event.target.value)}
            >
              <MenuItem value="existing">Usuário existente</MenuItem>
              {session?.permissions.includes('USERS_WRITE') &&
                session.permissions.includes('SECTORS_READ') && (
                  <MenuItem value="new">Criar usuário e motorista</MenuItem>
                )}
            </TextField>
            {mode === 'existing' ? (
              <TextField
                select
                name="userId"
                label="Usuário motorista"
                required
                defaultValue=""
                helperText="Somente usuários ativos com perfil MOTORISTA e sem cadastro de motorista."
              >
                {(users.data ?? []).map((u) => (
                  <MenuItem key={u.id} value={u.id}>
                    {u.name}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <>
                <TextField
                  name="name"
                  label="Nome"
                  required
                  slotProps={{ htmlInput: { maxLength: 150 } }}
                />
                <TextField name="email" label="E-mail" type="email" required />
                <TextField
                  name="password"
                  label="Senha inicial"
                  type="password"
                  required
                  slotProps={{ htmlInput: { minLength: 8, maxLength: 72 } }}
                  autoComplete="new-password"
                />
                <TextField select name="sectorId" label="Setor" required defaultValue="">
                  {sectors.data?.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.name}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
            <Divider />
            <Typography component="h3">CNH</Typography>
            <TextField
              name="licenseNumber"
              label="Número da CNH"
              required
              slotProps={{ htmlInput: { maxLength: 30 } }}
            />
            <TextField select name="category" label="Categoria" required defaultValue="">
              {['A', 'B', 'AB', 'C', 'AC', 'D', 'AD', 'E', 'AE'].map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              name="issuedOn"
              label="Data de emissão"
              type="date"
              required
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              name="expiresOn"
              label="Validade"
              type="date"
              required
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <Box>
              <Typography component="label" sx={{ display: 'block', mb: 1 }} htmlFor="cnh-file">
                Arquivo da CNH (PDF, PNG ou JPEG, até 5 MB)
              </Typography>
              <input
                id="cnh-file"
                name="cnh"
                type="file"
                accept="application/pdf,image/png,image/jpeg"
              />
            </Box>
            <Box>
              <Typography component="label" sx={{ display: 'block', mb: 1 }} htmlFor="driver-files">
                Outros documentos (até cinco arquivos de 5 MB)
              </Typography>
              <input
                id="driver-files"
                name="documents"
                type="file"
                multiple
                accept="application/pdf,image/png,image/jpeg"
              />
            </Box>
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? 'Salvando…' : 'Cadastrar motorista e documentos'}
            </Button>
          </Stack>
        </Paper>
      )}
      {drivers.isPending ? (
        <Loading />
      ) : (
        <TextField
          select
          label="Consultar motorista"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          {drivers.data?.map((d) => (
            <MenuItem key={d.id} value={d.id}>
              {d.name}
              {!d.active ? ' (inativo)' : ''}
            </MenuItem>
          ))}
        </TextField>
      )}
      {selected && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              CNHs e documentos
            </Typography>
            {licenses.data?.map((l) => (
              <Typography key={l.id}>
                {l.licenseNumber} · {l.category} · validade {l.expiresOn} ·{' '}
                {l.status === 'ACTIVE' ? 'Vigente' : 'Substituída'}
              </Typography>
            ))}
            {documents.data?.length === 0 && <Typography>Nenhum arquivo anexado.</Typography>}
            {documents.data?.map((d) => (
              <Button
                key={d.id}
                sx={{ alignSelf: 'flex-start' }}
                onClick={() =>
                  void downloadFile(`${base}/${selected}/documents/${d.id}`, d.filename).catch(
                    setError,
                  )
                }
              >
                {d.licenseId ? 'CNH: ' : ''}
                {d.filename}
              </Button>
            ))}
            {writable && drivers.data?.find((d) => d.id === selected)?.active && (
              <Stack component="form" spacing={2} onSubmit={(event) => void upload(event)}>
                <TextField name="licenseId" select label="Tipo de documento" defaultValue="">
                  <MenuItem value="">Outro documento</MenuItem>
                  {licenses.data?.map((l) => (
                    <MenuItem key={l.id} value={l.id}>
                      CNH {l.licenseNumber}
                    </MenuItem>
                  ))}
                </TextField>
                <input
                  aria-label="Anexar documento"
                  name="file"
                  type="file"
                  required
                  accept="application/pdf,image/png,image/jpeg"
                />
                <Button type="submit" disabled={busy}>
                  Anexar documento
                </Button>
              </Stack>
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
