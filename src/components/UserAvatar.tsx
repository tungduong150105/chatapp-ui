import { useMemo } from 'react';

import { avatarGradientStyle } from '../lib/avatarMeta';

const sizeClass = {
  sm: 'h-8 w-8 text-[0.68rem] font-semibold',
  md: 'h-11 w-11 text-sm font-semibold',
  xs: 'h-6 w-6 text-[0.6rem] font-semibold',
} as const;

export type UserAvatarSize = keyof typeof sizeClass;

type UserAvatarProps = {
  seed: string;
  initial: string;
  size?: UserAvatarSize;
  className?: string;
  ariaLabel?: string;
};

export function UserAvatar({
  seed,
  initial,
  size = 'md',
  className = '',
  ariaLabel,
}: UserAvatarProps) {
  const style = useMemo(() => avatarGradientStyle(seed), [seed]);
  const ch = (initial.slice(0, 1).toUpperCase() || '?').slice(0, 1);

  return (
    <div
      role="img"
      aria-label={ariaLabel ?? `Avatar ${ch}`}
      className={`flex shrink-0 select-none items-center justify-center rounded-full text-white shadow-sm ring-1 ring-black/5 dark:ring-white/10 ${sizeClass[size]} ${className}`}
      style={style}
    >
      {ch}
    </div>
  );
}
