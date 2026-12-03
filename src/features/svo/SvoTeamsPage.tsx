import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Chip, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useSession } from '@/features/auth/useSession';
import { get, send } from '@/shared/api/http';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';

export type Team = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  members: { id: string; userId: string; userName: string; roleInTeam: string; active: boolean }[];
};
const base = '/api/v1/svo/teams';
export function SvoTeamsPage() {
  const { data: session } = useSession();
  const writable = session?.permissions.includes('SVO_TEAMS_WRITE');
  const query = useQuery({
    queryKey: ['svo-teams'],
    queryFn: ({ signal }) => get<Team[]>(base, signal),
  });
  const users = useQuery({
    queryKey: ['svo-team-candidates'],
    queryFn: ({ signal }) =>
      get<{ id: string; name: string }[]>('/api/v1/users/svo-team-candidates', signal),
    enabled: !!writable,
  });
  const cache = useQueryClient();
  const [editing, setEditing] = useState<Team>();
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const selected = query.data?.find((t) => t.id === selectedId);
  async function mutate(path: string, method: string, data?: unknown) {
    setBusy(true);
    setError(undefined);
    try {
      await send(base + path, method, data);
      await cache.invalidateQueries({ queryKey: ['svo-teams'] });
      return true;
    } catch (cause) {
      setError(cause);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (
      await mutate(editing ? `/${editing.id}` : '', editing ? 'PUT' : 'POST', {
        name: data.get('name'),
        description: data.get('description') || null,
        ...(!editing ? { initialMembers: [] } : {}),
      })
    ) {
      form.reset();
      setEditing(undefined);
    }
  }
  async function addMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (
      await mutate(`/${selectedId}/members`, 'POST', {
        userId: data.get('userId'),
        roleInTeam: data.get('roleInTeam'),
      })
    )
      form.reset();
  }
  return (
    <Stack spacing={3}>
      <PageHeading
        title="Equipes do SVO"
        description="Gerencie equipes e os profissionais que compõem cada atendimento."
      />
      <ApiFeedback error={error ?? query.error ?? users.error} />
      {writable && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack
            key={editing?.id ?? 'new'}
            component="form"
            spacing={2}
            onSubmit={(event) => void save(event)}
          >
            <Typography component="h2" variant="h6">
              {editing ? 'Editar equipe' : 'Nova equipe'}
            </Typography>
            <TextField
              name="name"
              label="Nome da equipe"
              required
              defaultValue={editing?.name ?? ''}
              slotProps={{ htmlInput: { maxLength: 150 } }}
            />
            <TextField
              name="description"
              label="Descrição"
              multiline
              defaultValue={editing?.description ?? ''}
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
            <Button type="submit" variant="contained" disabled={busy}>
              Salvar equipe
            </Button>
            {editing && <Button onClick={() => setEditing(undefined)}>Cancelar edição</Button>}
          </Stack>
        </Paper>
      )}
      {query.isPending ? (
        <Loading />
      ) : query.data?.length === 0 ? (
        <Typography>Nenhuma equipe cadastrada.</Typography>
      ) : (
        query.data?.map((t) => (
          <Paper key={t.id} variant="outlined" sx={{ p: 3 }}>
            <Stack spacing={1}>
              <Typography component="h2" variant="h6">
                {t.name}
              </Typography>
              <Typography>{t.description}</Typography>
              <Chip sx={{ alignSelf: 'flex-start' }} label={t.active ? 'Ativa' : 'Inativa'} />
              <Button onClick={() => setSelectedId(t.id)}>Ver integrantes</Button>
              {writable && (
                <Stack direction="row" spacing={2}>
                  <Button onClick={() => setEditing(t)}>Editar</Button>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void mutate(`/${t.id}/${t.active ? 'deactivate' : 'reactivate'}`, 'PATCH')
                    }
                  >
                    {t.active ? 'Desativar' : 'Reativar'}
                  </Button>
                </Stack>
              )}
            </Stack>
          </Paper>
        ))
      )}
      {selected && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography component="h2" variant="h6">
              Integrantes de {selected.name}
            </Typography>
            {selected.members
              .filter((m) => m.active)
              .map((m) => (
                <Stack key={m.id} direction="row" spacing={2}>
                  <Typography>
                    {m.userName} · {m.roleInTeam}
                  </Typography>
                  {writable && (
                    <Button
                      disabled={busy}
                      onClick={() => void mutate(`/${selected.id}/members/${m.id}`, 'DELETE')}
                    >
                      Remover integrante
                    </Button>
                  )}
                </Stack>
              ))}
            {writable && selected.active && (
              <Stack component="form" spacing={2} onSubmit={(event) => void addMember(event)}>
                {users.data ? (
                  <TextField name="userId" label="Profissional" select required defaultValue="">
                    {users.data
                      .filter((u) => !selected.members.some((m) => m.userId === u.id && m.active))
                      .map((u) => (
                        <MenuItem key={u.id} value={u.id}>
                          {u.name}
                        </MenuItem>
                      ))}
                  </TextField>
                ) : (
                  <Typography>Carregando profissionais…</Typography>
                )}
                <TextField
                  name="roleInTeam"
                  label="Função na equipe"
                  required
                  slotProps={{ htmlInput: { maxLength: 100 } }}
                />
                <Button type="submit" disabled={busy}>
                  Adicionar integrante
                </Button>
              </Stack>
            )}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
