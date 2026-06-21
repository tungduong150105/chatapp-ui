import type { ApiClientContext, Message, MessageAttachment, MessageReceiptStatus } from '../lib/types';

import { UserAvatar } from './UserAvatar';
import { MessageMedia } from './MessageMedia';
import { initialFromUserId } from '../lib/avatarMeta';

type MessageBubbleProps = {
  message: Message;
  variant: 'text' | 'media';
  attachment?: MessageAttachment;
  isOutbound: boolean;
  showSender: boolean;
  viewerUserId: string;
  /** Show circular avatars for sender (left) and you (right). */
  showAvatars?: boolean;
  /** Only the chronologically last outbound bubble shows delivery/read icon */
  showReceiptIcon?: boolean;
  mediaCtx?: (ApiClientContext & { baseUrl: string }) | null;
};

/** Sent: hollow circle + outline tick only (no fill). */
function SentCircleTick() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      className="shrink-0 text-neutral-500 dark:text-neutral-400"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9.25" fill="none" stroke="currentColor" strokeWidth="1.35" />
      <path
        d="M7.2 12.2 L10.8 15.7 L16.9 8.35"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Two overlapping ticks: filled look = thick solid stroke (delivered white / seen green). */
function TicksDouble({ variant }: { variant: 'delivered' | 'read' }) {
  const stroke = variant === 'read' ? '#34C759' : 'rgba(255,255,255,0.95)';
  const w = variant === 'read' ? 2.05 : 1.85;
  return (
    <svg width="22" height="12" viewBox="0 0 22 12" className="shrink-0" aria-hidden>
      <path
        d="M1.2 6.3 L5.6 11 L11.2 4.6"
        fill="none"
        stroke={stroke}
        strokeWidth={w}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.8 6.3 L11.2 11 L20 1.2"
        fill="none"
        stroke={stroke}
        strokeWidth={w}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ReceiptTicks({ status }: { status: MessageReceiptStatus }) {
  if (status === 'sent') {
    return (
      <span className="inline-flex items-center justify-center" aria-label="Sent">
        <SentCircleTick />
      </span>
    );
  }
  if (status === 'delivered') {
    return (
      <span className="inline-flex items-center" aria-label="Delivered">
        <TicksDouble variant="delivered" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center" aria-label="Seen">
      <TicksDouble variant="read" />
    </span>
  );
}

const outboundBubble =
  'inline-block rounded-[1.125rem] px-3.5 py-2 text-left text-[0.95rem] leading-snug shadow-sm bg-[#007AFF] text-white';

const incomingBubble =
  'inline-block rounded-[1.125rem] px-3.5 py-2 text-left text-[0.95rem] leading-snug shadow-sm bg-[#E9E9EB] text-black dark:bg-neutral-700 dark:text-white';

export function MessageBubble({
  message,
  variant,
  attachment,
  isOutbound,
  showSender,
  viewerUserId,
  showAvatars = true,
  showReceiptIcon = false,
  mediaCtx = null,
}: MessageBubbleProps) {
  const receipt = message.receiptStatus ?? 'sent';

  const textBubble =
    variant === 'text' ? (
      <div className={isOutbound ? outboundBubble : incomingBubble}>
        <p className="m-0 whitespace-pre-wrap break-words">{message.body}</p>
      </div>
    ) : null;

  const attachmentBlock =
    variant === 'media' && attachment ? (
      mediaCtx ? (
        <MessageMedia
          ctx={mediaCtx}
          mediaId={attachment.mediaId}
          mimeType={attachment.mimeType}
          filename={attachment.filename}
          standalone
        />
      ) : (
        <p className="m-0 text-sm text-neutral-600 dark:text-neutral-300">
          {attachment.filename ?? attachment.mediaId}
        </p>
      )
    ) : null;

  const receiptPillClass =
    receipt === 'read'
      ? 'bg-emerald-500/20 dark:bg-emerald-500/15'
      : 'bg-black/15 dark:bg-white/10';

  const receiptWrapClass =
    receipt === 'sent'
      ? 'inline-flex min-h-[1.125rem] items-center justify-center'
      : `flex h-[1.15rem] min-w-[1.5rem] items-center justify-end rounded-full px-1 ${receiptPillClass}`;

  const column = (
    <div className="min-w-0 max-w-[min(65%,28rem)]">
      {showSender && !isOutbound && (
        <div className="mb-0.5 pl-1 text-[0.7rem] text-neutral-500">
          {message.senderId.slice(0, 8)}…
        </div>
      )}
      {attachmentBlock}
      {textBubble}
      {isOutbound && showReceiptIcon && (
        <div className="mt-1 flex justify-end pr-1">
          <div className={receiptWrapClass}>
            <ReceiptTicks status={receipt} />
          </div>
        </div>
      )}
    </div>
  );

  if (!showAvatars) {
    return (
      <div className={`mb-1 flex w-full ${isOutbound ? 'justify-end' : 'justify-start'}`}>
        <div className="px-1">{column}</div>
      </div>
    );
  }

  return (
    <div
      className={`mb-2 flex w-full items-end gap-2 ${isOutbound ? 'justify-end' : 'justify-start'} px-1`}
    >
      {!isOutbound && (
        <UserAvatar
          seed={message.senderId}
          initial={initialFromUserId(message.senderId)}
          size="sm"
          className="mb-0.5"
          ariaLabel={`Message from ${message.senderId.slice(0, 8)}`}
        />
      )}
      {column}
      {isOutbound && (
        <UserAvatar
          seed={viewerUserId}
          initial={initialFromUserId(viewerUserId)}
          size="sm"
          className="mb-0.5"
          ariaLabel="You"
        />
      )}
    </div>
  );
}
