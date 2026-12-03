import { expect, test } from '@playwright/test';

test('exibe os acessos de gestão', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Gestão de Frotas' })).toBeVisible();
  await expect(page.getByText(/acesse os cadastros/i)).toBeVisible();
});
