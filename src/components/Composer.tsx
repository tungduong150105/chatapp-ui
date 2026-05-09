import { useRef, useEffect, type FormEvent, type KeyboardEvent } from 'react';

type ComposerProps = {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  disabled?: boolean;
};

export function Composer({ value, onChange, onSend, disabled }: ComposerProps) {
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = '0';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [value]);

  const submit = () => {
    if (disabled || !value.trim()) return;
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
      className="flex items-end gap-2 border-t border-neutral-200 bg-white/90 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur dark:border-neutral-700 dark:bg-neutral-900/90"
    >
      <textarea
        ref={ta}
        rows={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="iMessage"
        className="max-h-[120px] min-h-[2.5rem] flex-1 resize-none rounded-3xl border border-neutral-300 bg-white px-4 py-2.5 text-[0.95rem] outline-none focus:border-[#007AFF] focus:ring-1 focus:ring-[#007AFF] disabled:opacity-50 dark:border-neutral-600 dark:bg-neutral-800 dark:text-white"
      />
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        className="mb-0.5 inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-[#007AFF] px-4 text-sm font-medium text-white disabled:opacity-40"
      >
        Send
      </button>
    </form>
  );
}
