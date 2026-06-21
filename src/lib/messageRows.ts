import type { Message, MessageAttachment } from './types';

export type ThreadRow =
  | { kind: 'media'; message: Message; attachment: MessageAttachment; rowKey: string }
  | { kind: 'text'; message: Message; rowKey: string };

/** Each attachment and text body render as separate thread rows (iMessage-style). */
export function expandMessagesToRows(messages: Message[]): ThreadRow[] {
  const rows: ThreadRow[] = [];

  for (const message of messages) {
    const attachments = message.attachments ?? [];
    for (const attachment of attachments) {
      rows.push({
        kind: 'media',
        message,
        attachment,
        rowKey: `${message.id}:media:${attachment.mediaId}`,
      });
    }
    if (message.body.trim().length > 0) {
      rows.push({ kind: 'text', message, rowKey: `${message.id}:text` });
    }
  }

  return rows;
}

/** Last visual row index per message id (for receipt ticks on the bottom row of a message). */
export function lastRowIndexByMessageId(rows: ThreadRow[]): Map<string, number> {
  const map = new Map<string, number>();
  rows.forEach((row, index) => {
    map.set(row.message.id, index);
  });
  return map;
}
