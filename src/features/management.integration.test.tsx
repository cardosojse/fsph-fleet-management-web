import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/providers/AppProviders';
import { routes } from '@/app/router';
import { queryClient } from '@/app/providers/queryClient';
import { authToken } from '@/shared/api/auth-token';

const calls: Request[] = [];
let permissions: string[];
let handler: (request: Request) => Promise<Response>;
const pending = {
  id: 'trip-1',
  requesterName: 'Ana',
  origin: 'Hospital',
  destination: 'Laboratório',
  purpose: 'Serviço',
  passengerCount: 2,
  departureAt: '2026-12-04T12:00:00Z',
  expectedReturnAt: '2026-12-04T14:00:00Z',
  status: 'PENDING',
};
beforeEach(() => {
  calls.length = 0;
  permissions = [];
  queryClient.clear();
  handler = async () => Response.json([]);
  vi.stubGlobal('fetch', async (request: Request) => {
    calls.push(request.clone());
    if (new URL(request.url).pathname === '/api/v1/auth/me')
      return Response.json({
        id: 'actor',
        name: 'Gestor',
        role: 'ADMIN',
        sectorId: null,
        permissions,
      });
    return handler(request);
  });
  authToken.set('management-test');
});
afterEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
});
function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

it('separa os pedidos pessoais da análise e usa os endpoints próprios de cada fluxo', async () => {
  permissions = ['TRIP_REQUESTS_WRITE', 'TRIP_REQUESTS_MANAGE'];
  handler = async (request) => {
    const path = new URL(request.url).pathname;
    if (path.endsWith('/availability'))
      return Response.json({ availableVehicles: [], availableDrivers: [] });
    if (path.endsWith('/approve')) return Response.json({ ...pending, status: 'APPROVED' });
    return Response.json([pending]);
  };
  const user = userEvent.setup();
  const router = open('/solicitacoes');
  await screen.findByRole('heading', { name: 'Minhas solicitações' });
  expect(await screen.findByRole('button', { name: 'Editar pedido' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Aprovar pedido' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Análise e agendamento' }));
  await screen.findByRole('heading', { name: 'Análise e agendamento' });
  await user.click(await screen.findByRole('button', { name: 'Analisar pedido' }));
  expect(screen.queryByRole('button', { name: 'Enviar solicitação' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Aprovar pedido' }));
  await waitFor(() =>
    expect(calls.some((r) => r.method === 'PATCH' && r.url.endsWith('/trip-1/approve'))).toBe(true),
  );
  expect(calls.some((r) => r.url.endsWith('/trip-requests/mine'))).toBe(true);
  expect(router.state.location.pathname).toBe('/agendamentos');
});

it('busca solicitações de óbito na triagem SVO sem consultar viagens comuns', async () => {
  permissions = ['SVO_REQUESTS_READ', 'SVO_REQUESTS_MANAGE'];
  handler = async () =>
    Response.json({
      content: [
        {
          id: 'svo-1',
          protocolNumber: 'SVO-20261203-0001',
          deceasedName: 'José',
          address: 'Rua A',
          neighborhood: 'Centro',
          city: 'Aracaju',
          contactName: 'Maria',
          contactPhone: '79999999999',
          occurredAt: '2026-12-03T12:00:00Z',
          status: 'PENDING_TRIAGE',
        },
      ],
      totalPages: 1,
      totalElements: 1,
    });
  open('/svo/triagem');
  expect(await screen.findByRole('heading', { name: /SVO-20261203-0001/ })).toBeVisible();
  expect(calls.some((r) => new URL(r.url).pathname === '/api/v1/svo/requests')).toBe(true);
  expect(calls.some((r) => r.url.includes('/trip-requests'))).toBe(false);
});

it('envia o cadastro de motorista e CNH na mesma requisição multipart', async () => {
  permissions = ['DRIVERS_READ', 'DRIVERS_WRITE'];
  handler = async (request) => {
    if (request.method === 'POST') return Response.json({ id: 'driver-1' });
    if (request.url.endsWith('/candidates'))
      return Response.json([{ id: 'user-1', name: 'Motorista disponível' }]);
    return Response.json([]);
  };
  const user = userEvent.setup();
  open('/motoristas');
  await screen.findByRole('heading', { name: 'Cadastrar motorista' });
  await user.click(screen.getByRole('combobox', { name: 'Usuário motorista' }));
  await user.click(await screen.findByRole('option', { name: 'Motorista disponível' }));
  await user.type(screen.getByLabelText(/Número da CNH/), '123456789');
  await user.click(screen.getByRole('combobox', { name: 'Categoria' }));
  await user.click(screen.getByRole('option', { name: /^B$/ }));
  fireEvent.change(screen.getByLabelText(/Data de emissão/), { target: { value: '2026-01-01' } });
  fireEvent.change(screen.getByLabelText(/Validade/), { target: { value: '2030-01-01' } });
  await user.click(screen.getByRole('button', { name: 'Cadastrar motorista e documentos' }));
  await screen.findByText('Motorista, CNH e documentos cadastrados.');
  const post = calls.find((r) => r.method === 'POST')!;
  expect(new URL(post.url).pathname).toBe('/api/v1/drivers/registration');
  expect(post.headers.get('Content-Type')).toMatch(/multipart\/form-data/);
  expect(calls.filter((r) => r.method === 'POST')).toHaveLength(1);
});

it('edita e salva apenas as permissões do perfil escolhido', async () => {
  permissions = ['PERMISSIONS_READ', 'PERMISSIONS_WRITE'];
  handler = async (request) =>
    request.method === 'PUT'
      ? Response.json(['USERS_READ', 'USERS_WRITE'])
      : Response.json({ ADMIN: [], EMPLOYEE: ['USERS_READ'] });
  const user = userEvent.setup();
  open('/permissoes');
  await screen.findByRole('checkbox', { name: 'Consultar', checked: true });
  const users = screen
    .getByRole('button', { name: 'Usuários · 1/2' })
    .closest('.MuiAccordion-root')!;
  await user.click(
    within(users as HTMLElement).getByRole('checkbox', { name: 'Cadastrar e editar' }),
  );
  expect(screen.getByRole('combobox', { name: 'Perfil' })).toHaveAttribute('aria-disabled', 'true');
  await user.click(screen.getByRole('button', { name: 'Salvar perfil' }));
  await screen.findByText('Permissões salvas.');
  const saved = calls.find((r) => r.method === 'PUT')!;
  expect(new URL(saved.url).pathname).toBe('/api/v1/roles/EMPLOYEE/permissions');
  expect(await saved.json()).toEqual({ permissions: ['USERS_READ', 'USERS_WRITE'] });
});

it('redireciona transporte para o fluxo de solicitação de viagem', async () => {
  permissions = ['TRIP_REQUESTS_WRITE'];
  const router = open('/transporte');
  await screen.findByRole('heading', { name: 'Solicitação de viagem' });
  expect(router.state.location.pathname).toBe('/solicitacoes');
});

it('abre o Geral do SVO com apenas SVO_REQUESTS_READ e aceita os painéis de óbito', async () => {
  permissions = ['SVO_REQUESTS_READ'];
  handler = async (request) => {
    if (new URL(request.url).pathname === '/api/v1/reports/svo/general')
      return Response.json({
        snapshotId: 'ba3374c0-0b65-4d0c-865a-263ae12a59b2',
        title: 'Relatório geral do SVO',
        referenceAt: '2026-12-03T12:00:00Z',
        referenceLabel: '03/12/2026 09:00',
        sections: ['triage', 'daily-requests'].map((indicator) => ({
          indicator,
          title: indicator === 'triage' ? 'Triagem do SVO' : 'Solicitações do SVO por dia',
          context: 'Solicitações de óbito',
          columns: ['Indicador', 'Quantidade'],
          rows: [['Pendentes', '1']],
        })),
      });
    throw new Error(`Endpoint inesperado: ${request.url}`);
  };
  const user = userEvent.setup();
  open('/relatorios');
  await user.click(await screen.findByRole('button', { name: 'Consultar relatório' }));
  expect(await screen.findByRole('region', { name: 'Relatório geral do SVO' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Gerar PDF' })).toBeEnabled();
  expect(
    calls.every(
      (r) =>
        new URL(r.url).pathname === '/api/v1/auth/me' ||
        new URL(r.url).pathname === '/api/v1/reports/svo/general',
    ),
  ).toBe(true);
});
