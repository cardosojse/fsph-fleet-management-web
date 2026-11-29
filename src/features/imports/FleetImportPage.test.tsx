import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { FleetImportPage } from './FleetImportPage';

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

it('requires an administrator before showing the import controls', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ accessToken: 'test-token' }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ role: 'ADMIN' }) });
  vi.stubGlobal('fetch', fetchMock);

  render(<FleetImportPage />);
  expect(screen.getByText('Entrar como administrador')).toBeInTheDocument();
  expect(screen.queryByText('Validar carga')).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText(/E-mail/), { target: { value: 'admin@example.com' } });
  fireEvent.change(screen.getByLabelText(/Senha/), { target: { value: 'senha-forte' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Validar carga' })).toBeInTheDocument(),
  );
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
