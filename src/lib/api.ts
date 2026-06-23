import type { ApiClientContext, Conversation, Message, MessageAttachment } from './types';

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as {
        message?: string;
        details?: { issues?: { path: string; message: string }[] };
      };
      if (body.details?.issues?.length) {
        detail = body.details.issues.map((i) => `${i.path}: ${i.message}`).join('; ');
      } else if (typeof body?.message === 'string') {
        detail = body.message;
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail || `Request failed (${res.status})`);
  }
  return parseJson<T>(res);
}

async function handleNoContent(res: Response): Promise<void> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as { message?: string };
      if (typeof body?.message === 'string') {
        detail = body.message;
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail || `Request failed (${res.status})`);
  }
}


export async function listConversations(ctx: ApiClientContext): Promise<Conversation[]> {
  const res = await fetch(`${ctx.baseUrl}/conversations`, {
    headers: {
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
  });
  const json = await handle<{ data: Conversation[] }>(res);
  return json.data;
}

export async function getConversation(ctx: ApiClientContext, id: string): Promise<Conversation> {
  const res = await fetch(`${ctx.baseUrl}/conversations/${id}`, {
    headers: {
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
  });
  const json = await handle<{ data: Conversation }>(res);
  return json.data;
}

export async function createConversation(
  ctx: ApiClientContext,
  input: { title?: string; participantIds: string[]; type?: 'direct' | 'group' },
): Promise<Conversation> {
  const res = await fetch(`${ctx.baseUrl}/conversations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
    body: JSON.stringify(input),
  });
  const json = await handle<{ data: Conversation }>(res);
  return json.data;
}

export async function listMessages(
  ctx: ApiClientContext,
  conversationId: string,
  options: { limit?: number } = {},
): Promise<Message[]> {
  const qs = new URLSearchParams();
  if (options.limit != null) {
    qs.set('limit', String(options.limit));
  }
  const q = qs.toString();
  const res = await fetch(
    `${ctx.baseUrl}/conversations/${conversationId}/messages${q ? `?${q}` : ''}`,
    {
      headers: {
        'x-internal-token': ctx.internalToken,
        'x-user-id': ctx.userId,
      },
    },
  );
  const json = await handle<{ data: Message[] }>(res);
  return json.data;
}

export async function sendMessage(
  ctx: ApiClientContext,
  conversationId: string,
  input: { body: string; attachments?: MessageAttachment[] },
): Promise<Message> {
  const res = await fetch(`${ctx.baseUrl}/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
    body: JSON.stringify({
      body: input.body,
      ...(input.attachments?.length ? { attachments: input.attachments } : {}),
    }),
  });
  const json = await handle<{ data: Message }>(res);
  return json.data;
}

export async function postPresence(ctx: ApiClientContext): Promise<void> {
  const res = await fetch(`${ctx.baseUrl}/presence`, {
    method: 'POST',
    headers: {
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
  });
  await handleNoContent(res);
}

export async function deletePresence(ctx: ApiClientContext): Promise<void> {
  const res = await fetch(`${ctx.baseUrl}/presence`, {
    method: 'DELETE',
    headers: {
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
  });
  await handleNoContent(res);
}

export async function markMessagesDelivered(
  ctx: ApiClientContext,
  conversationId: string,
  messageIds: string[],
): Promise<void> {
  const res = await fetch(`${ctx.baseUrl}/conversations/${conversationId}/receipts/delivered`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
    body: JSON.stringify({ messageIds }),
  });
  await handleNoContent(res);
}

export async function markMessagesNotifyReceived(
  ctx: ApiClientContext,
  conversationId: string,
  messageIds: string[],
): Promise<void> {
  const res = await fetch(`${ctx.baseUrl}/conversations/${conversationId}/receipts/notify-received`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
    body: JSON.stringify({ messageIds }),
  });
  await handleNoContent(res);
}

export async function markMessagesRead(
  ctx: ApiClientContext,
  conversationId: string,
  lastReadMessageId: string,
): Promise<void> {
  const res = await fetch(`${ctx.baseUrl}/conversations/${conversationId}/receipts/read`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
    body: JSON.stringify({ lastReadMessageId }),
  });
  await handleNoContent(res);
}

export function getApiConfig(): { baseUrl: string; internalToken: string } | null {
  const baseUrl = import.meta.env.VITE_CHAT_SERVICE_URL?.replace(/\/$/, '');
  const internalToken = import.meta.env.VITE_INTERNAL_TOKEN;
  if (!baseUrl || !internalToken) {
    return null;
  }
  return { baseUrl, internalToken };
}
