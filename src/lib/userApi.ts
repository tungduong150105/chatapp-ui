import type { UserProfile, UserServiceContext } from './types';

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as { message?: string };
      if (typeof body.message === 'string') {
        detail = body.message;
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export function getUserServiceConfig(): UserServiceContext | null {
  const baseUrl = import.meta.env.VITE_USER_SERVICE_URL?.replace(/\/$/, '');
  const internalToken = import.meta.env.VITE_INTERNAL_TOKEN;
  if (!baseUrl || !internalToken) {
    return null;
  }
  return { baseUrl, internalToken };
}

export async function searchUsers(
  ctx: UserServiceContext,
  params: { query: string; limit?: number; exclude?: string[] },
): Promise<UserProfile[]> {
  const qs = new URLSearchParams({ query: params.query });
  if (params.limit != null) {
    qs.set('limit', String(params.limit));
  }
  for (const id of params.exclude ?? []) {
    qs.append('exclude', id);
  }

  const res = await fetch(`${ctx.baseUrl}/users/search?${qs.toString()}`, {
    headers: { 'x-internal-token': ctx.internalToken },
  });
  const json = await handle<{ data: UserProfile[] }>(res);
  return json.data;
}

export async function getUser(ctx: UserServiceContext, id: string): Promise<UserProfile> {
  const res = await fetch(`${ctx.baseUrl}/users/${id}`, {
    headers: { 'x-internal-token': ctx.internalToken },
  });
  const json = await handle<{ data: UserProfile }>(res);
  return json.data;
}
