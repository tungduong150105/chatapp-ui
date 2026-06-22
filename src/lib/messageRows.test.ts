import { describe, expect, it } from 'vitest';

import { expandMessagesToRows, lastRowIndexByMessageId } from './messageRows';
import type { Message } from './types';

const message = (overrides: Partial<Message> = {}): Message => ({
  id: 'msg-1',
  conversationId: 'conv-1',
  senderId: 'user-a',
  body: 'hello',
  createdAt: '2026-01-01T00:00:00.000Z',
  reactions: [],
  ...overrides,
});

describe('expandMessagesToRows', () => {
  it('splits attachments and text into separate rows', () => {
    const rows = expandMessagesToRows([
      message({
        body: 'caption',
        attachments: [{ mediaId: '550e8400-e29b-41d4-a716-446655440000' }],
      }),
    ]);

    expect(rows).toHaveLength(2);
    expect(rows[0]?.kind).toBe('media');
    expect(rows[1]?.kind).toBe('text');
  });

  it('renders attachment-only messages without a text row', () => {
    const rows = expandMessagesToRows([
      message({
        body: '',
        attachments: [{ mediaId: '550e8400-e29b-41d4-a716-446655440000' }],
      }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.kind).toBe('media');
  });

  it('creates one media row per attachment', () => {
    const rows = expandMessagesToRows([
      message({
        body: '',
        attachments: [
          { mediaId: '550e8400-e29b-41d4-a716-446655440000' },
          { mediaId: '660e8400-e29b-41d4-a716-446655440001' },
        ],
      }),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.kind === 'media')).toBe(true);
  });

  it('skips whitespace-only text bodies', () => {
    const rows = expandMessagesToRows([message({ body: '   \n  ' })]);
    expect(rows).toHaveLength(0);
  });
});

describe('lastRowIndexByMessageId', () => {
  it('returns the last row index for each message id', () => {
    const rows = expandMessagesToRows([
      message({ id: 'm1', body: 'a' }),
      message({
        id: 'm2',
        body: 'b',
        attachments: [{ mediaId: '550e8400-e29b-41d4-a716-446655440000' }],
      }),
    ]);
    const map = lastRowIndexByMessageId(rows);
    expect(map.get('m1')).toBe(0);
    expect(map.get('m2')).toBe(2);
  });
});
