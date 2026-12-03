import createClient from 'openapi-fetch';

import type { paths } from '@/shared/api/generated/schema';
import { authToken } from '@/shared/api/auth-token';
import { env } from '@/shared/config/env';
import { parseProblemDetail } from '@/shared/api/problem-detail';

// OpenAPI paths already include /api. Preserve a deployment prefix without duplicating it.
const baseUrl = new URL(env.apiBaseUrl, window.location.origin).href
  .replace(/\/api\/?$/, '')
  .replace(/\/$/, '');
export const apiClient = createClient<paths>({
  baseUrl,
  fetch: (request) => globalThis.fetch(request),
});

function authorize(request: Request) {
  const token = authToken.get();
  if (token) request.headers.set('Authorization', `Bearer ${token}`);
  if (!request.headers.has('Accept')) {
    request.headers.set('Accept', 'application/json, application/problem+json');
  }
  return request;
}

function handleUnauthorized(request: Request, response: Response) {
  const token = authToken.get();
  if (
    response.status === 401 &&
    token &&
    request.headers.get('Authorization') === `Bearer ${token}` &&
    !new URL(request.url).pathname.endsWith('/auth/login')
  ) {
    authToken.clear();
  }
}

export async function apiRequest(path: string, init: RequestInit = {}) {
  const request = authorize(new Request(`${baseUrl}${path}`, { ...init, cache: 'no-store' }));
  const response = await fetch(request);
  handleUnauthorized(request, response);
  return response;
}

apiClient.use({
  onRequest: ({ request }) => authorize(request),
  onResponse: ({ request, response }) => handleUnauthorized(request, response),
});

export function apiData<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.response.ok && result.data !== undefined) return result.data;
  const message = {
    401: 'A API exige uma sessão válida para exibir estes dados.',
    403: 'Sua conta não tem permissão para acessar estes dados.',
  }[result.response.status];
  throw new Response(
    message ?? parseProblemDetail(result.error).detail ?? 'A API não retornou os dados esperados.',
    {
      status: result.response.ok ? 502 : result.response.status,
    },
  );
}

export async function apiErrorMessage(error: unknown) {
  return error instanceof Response ? error.clone().text() : 'Não foi possível conectar à API.';
}
