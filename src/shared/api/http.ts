import { apiRequest } from './client';
import { readResponse } from '@/features/auth/api';

export async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  return readResponse<T>(await apiRequest(path, { signal }));
}
export async function send<T>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await apiRequest(path, {
    method,
    ...(body instanceof FormData
      ? { body }
      : body === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (response.status === 204) return undefined as T;
  return readResponse<T>(response);
}
export async function downloadFile(path: string, filename: string) {
  const response = await apiRequest(path);
  if (!response.ok) await readResponse(response);
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
