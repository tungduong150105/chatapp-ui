import type { Conversation } from './types';

/** Map UUID-ish string to a stable display character. */
export function initialFromUserId(userId: string): string {
  const hex = userId.replace(/-/g, '');
  if (hex.length < 4) {
    return '?';
  }
  const n = parseInt(hex.slice(-4), 16);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return alphabet[n % alphabet.length] ?? '?';
}

function hashHue(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(31, h) + seed.charCodeAt(i);
  }
  return Math.abs(h) % 360;
}

export function avatarGradientStyle(seed: string): { background: string } {
  const hue = hashHue(seed);
  const h2 = (hue + 38) % 360;
  return {
    background: `linear-gradient(145deg, hsl(${hue} 52% 46%), hsl(${h2} 56% 38%))`,
  };
}

/** Seed + initial for a conversation row (DM = other user, group = sorted ids + title letter). */
export function peerAvatarMeta(
  c: Conversation,
  selfId: string | null,
): { seed: string; initial: string } {
  const title = (c.title?.trim() || 'Chat').replace(/\s+/g, ' ');
  const participants = c.participantIds;
  const others = selfId ? participants.filter((id) => id !== selfId) : [...participants];

  if (others.length === 1) {
    const id = others[0]!;
    return { seed: id, initial: initialFromUserId(id) };
  }
  if (others.length > 1) {
    return {
      seed: [...participants].sort().join('|'),
      initial: title.slice(0, 1).toUpperCase() || 'G',
    };
  }
  const solo = participants[0] ?? selfId ?? '';
  return { seed: solo, initial: solo ? initialFromUserId(solo) : '?' };
}
