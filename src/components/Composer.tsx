import { useRef, type FormEvent, type KeyboardEvent } from 'react';

import type { MessageAttachment } from '../lib/types';

type ComposerProps = {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onPickFile: (file: File) => void;
  pendingAttachment?: MessageAttachment | null;
  onClearAttachment?: () => void;
  uploading?: boolean;
  disabled?: boolean;
  mediaDisabled?: boolean;
};

export function Composer({
  value,
  onChange,
  onSend,
  onPickFile,
  pendingAttachment,
  onClearAttachment,
  uploading,
  disabled,
  mediaDisabled,
}: ComposerProps) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const canSend =
    !disabled &&
    !uploading &&
    (value.trim().length > 0 || Boolean(pendingAttachment));

  const submit = () => {
    if (!canSend) {
      return;
    }
    onSend();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const onSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  return (
    <form
      onSubmit={onSubmitForm}
      className="flex flex-col gap-2 border-t border-neutral-200 bg-white/90 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur dark:border-neutral-700 dark:bg-neutral-900/90"
    >
      {pendingAttachment && (
        <div className="flex items-center justify-between rounded-xl bg-neutral-100 px-3 py-2 text-sm dark:bg-neutral-800">
          <span className="truncate text-neutral-700 dark:text-neutral-200">
            {uploading ? 'Uploading…' : pendingAttachment.filename ?? 'Attachment ready'}
          </span>
          {!uploading && onClearAttachment && (
            <button
              type="button"
              onClick={onClearAttachment}
              className="shrink-0 text-[#007AFF]"
            >
              Remove
            </button>
          )}
        </div>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInput}
          type="file"
          accept="image/*,video/*,.pdf"
          className="hidden"
          disabled={disabled || mediaDisabled || uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onPickFile(file);
            }
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={disabled || mediaDisabled || uploading}
          onClick={() => fileInput.current?.click()}
          className="mb-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-300 text-lg text-[#007AFF] disabled:opacity-40 dark:border-neutral-600"
          aria-label="Attach file"
        >
          +
        </button>
        <textarea
          ref={ta}
          rows={1}
          value={value}
          disabled={disabled || uploading}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="iMessage"
          className="max-h-[120px] min-h-[2.5rem] flex-1 resize-none rounded-3xl border border-neutral-300 bg-white px-4 py-2.5 text-[0.95rem] outline-none focus:border-[#007AFF] focus:ring-1 focus:ring-[#007AFF] disabled:opacity-50 dark:border-neutral-600 dark:bg-neutral-800 dark:text-white"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="mb-0.5 inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-[#007AFF] px-4 text-sm font-medium text-white disabled:opacity-40"
        >
          Send
        </button>
      </div>
    </form>
  );
}
