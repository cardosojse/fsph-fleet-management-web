import { expect, test } from '@playwright/test';

const permissions = [
  'DRIVERS_READ',
  'DRIVERS_WRITE',
  'USERS_WRITE',
  'SECTORS_READ',
  'VEHICLES_READ',
  'VEHICLES_WRITE',
  'PERMISSIONS_READ',
  'PERMISSIONS_WRITE',
  'TRIP_REQUESTS_READ',
  'TRIP_REQUESTS_WRITE',
  'TRIP_REQUESTS_MANAGE',
  'SVO_REQUESTS_READ',
  'SVO_REQUESTS_WRITE',
  'SVO_REQUESTS_MANAGE',
  'SVO_TEAMS_READ',
  'SVO_TEAMS_WRITE',
  'SVO_SHIFTS_READ',
  'SVO_SHIFTS_WRITE',
  'FUELINGS_READ',
];
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem('fsph-fleet-management.access-token', 'browser-test'),
  );
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path.endsWith('/auth/me'))
      data = { id: 'actor', name: 'Gestor de teste', role: 'ADMIN', sectorId: null, permissions };
    else if (path.endsWith('/roles/permissions'))
      data = {
        ADMIN: permissions,
        GESTOR_FROTA: ['VEHICLES_READ'],
        EMPLOYEE: ['TRIP_REQUESTS_WRITE'],
      };
    else if (path.endsWith('/svo/requests'))
      data = { content: [], totalPages: 0, totalElements: 0 };
    await route.fulfill({ json: data });
  });
});

for (const [path, heading] of [
  ['/motoristas', 'Motoristas e documentos'],
  ['/veiculos', 'Veículos'],
  ['/permissoes', 'Permissões'],
  ['/solicitacoes', 'Solicitação de viagem'],
  ['/agendamentos', 'Análise e agendamento'],
  ['/svo/solicitacoes/nova', 'Nova solicitação do SVO'],
  ['/svo/triagem', 'Triagem do SVO'],
  ['/svo/equipes', 'Equipes do SVO'],
  ['/svo/plantoes', 'Plantões e escalas do SVO'],
] as const) {
  test(`abre ${heading} em desktop e celular`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible();
    await expect(page.getByText('Não foi possível concluir')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('mobile.png'), fullPage: true });
    expect(errors).toEqual([]);
  });
}

test('registra uma ocorrência do SVO com os dados e horários do formulário', async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route('**/api/v1/svo/requests', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    submitted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ json: { id: 'svo-new', protocolNumber: 'SVO-20261203-0010' } });
  });
  await page.goto('/svo/solicitacoes/nova');
  await page.getByLabel('Nome do falecido (se conhecido)').fill('José de teste');
  await page.getByLabel(/Data e hora aproximada do óbito/).fill('2026-12-03T09:30');
  await page.getByRole('combobox', { name: /Local da ocorrência/ }).click();
  await page.getByRole('option', { name: 'Domicílio' }).click();
  for (const [label, value] of [
    ['Endereço', 'Rua A, 10'],
    ['Bairro', 'Centro'],
    ['Cidade', 'Aracaju'],
    ['Nome do contato', 'Maria'],
    ['Telefone do contato', '79999999999'],
  ])
    await page.getByRole('textbox', { name: new RegExp(`^${label}`) }).fill(value);
  await page.getByRole('button', { name: 'Registrar solicitação SVO' }).click();
  await expect(page.getByText('Solicitação SVO-20261203-0010 registrada.')).toBeVisible();
  expect(submitted).toMatchObject({
    deceasedName: 'José de teste',
    deathLocationType: 'DOMICILE',
    city: 'Aracaju',
    contactName: 'Maria',
    hasSuspectedViolence: false,
  });
  expect(Number.isFinite(Date.parse(String(submitted?.occurredAt)))).toBe(true);
});

test('salva plantão com equipe e mostra lacuna retornada pela API', async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route('**/api/v1/svo/teams', (route) =>
    route.fulfill({
      json: [{ id: 'team-1', name: 'Equipe de plantão', active: true, members: [] }],
    }),
  );
  await page.route('**/api/v1/svo/shifts', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    submitted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ json: { id: 'shift-1' } });
  });
  await page.route('**/api/v1/svo/shifts/coverage-gaps?*', (route) =>
    route.fulfill({
      json: {
        gaps: [
          { gapStart: '2026-12-04T12:00:00Z', gapEnd: '2026-12-04T13:00:00Z', durationMinutes: 60 },
        ],
      },
    }),
  );
  await page.goto('/svo/plantoes');
  await page.getByRole('combobox', { name: 'Equipe' }).click();
  await page.getByRole('option', { name: 'Equipe de plantão' }).click();
  await page.getByLabel(/Início do plantão/).fill('2026-12-04T08:00');
  await page.getByLabel(/Fim do plantão/).fill('2026-12-04T12:00');
  await page.getByRole('button', { name: 'Salvar plantão' }).click();
  await expect.poll(() => submitted?.teamId).toBe('team-1');
  expect(submitted?.vehicleId).toBeNull();
  expect(Date.parse(String(submitted?.endAt))).toBeGreaterThan(
    Date.parse(String(submitted?.startAt)),
  );
  await page.getByLabel(/Consultar desde/).fill('2026-12-04T08:00');
  await page.getByLabel(/Consultar até/).fill('2026-12-04T20:00');
  await page.getByRole('button', { name: 'Consultar lacunas' }).click();
  await expect(page.getByText(/Sem cobertura:/)).toBeVisible();
  await expect(page.getByText(/Invalid Date/)).toHaveCount(0);
});
