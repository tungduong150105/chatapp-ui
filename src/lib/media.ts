export interface MessageAttachment {
  mediaId: string;
  mimeType?: string;
  filename?: string;
}

export interface MultimediaMeta {
  id: string;
  conversationId: string;
  mimeType: string;
  size: number;
  originalFilename: string;
  ownerUserId: string | null;
  createdAt: string;
}

export function getMultimediaConfig(): { baseUrl: string; internalToken: string } | null {
  const baseUrl = import.meta.env.VITE_MULTIMEDIA_SERVICE_URL?.replace(/\/$/, '');
  const internalToken = import.meta.env.VITE_INTERNAL_TOKEN;
  if (!baseUrl || !internalToken) {
    return null;
  }
  return { baseUrl, internalToken };
}

export async function uploadMedia(
  ctx: { baseUrl: string; internalToken: string; userId: string },
  conversationId: string,
  file: File,
): Promise<MultimediaMeta> {
  const form = new FormData();
  form.append('file', file, file.name);

  const res = await fetch(`${ctx.baseUrl}/media`, {
    method: 'POST',
    headers: {
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
      'x-conversation-id': conversationId,
    },
    body: form,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as { message?: string };
      if (body.message) {
        detail = body.message;
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail || `Upload failed (${res.status})`);
  }

  const json = (await res.json()) as { data: MultimediaMeta };
  return json.data;
}

export async function fetchMediaBlob(
  ctx: { baseUrl: string; internalToken: string; userId: string },
  mediaId: string,
): Promise<Blob> {
  const res = await fetch(`${ctx.baseUrl}/media/${mediaId}`, {
    headers: {
      'x-internal-token': ctx.internalToken,
      'x-user-id': ctx.userId,
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to load media (${res.status})`);
  }
  return res.blob();
}
