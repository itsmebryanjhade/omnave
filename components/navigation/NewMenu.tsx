'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { FileText, HelpCircle, Layers, Upload } from 'lucide-react';
import { NEW_EVENT, NEW_ITEMS, type NewIntent } from '@/lib/navigation/appNavigation';
import { TONE, type Tone } from '@/components/ds/dashboard';

const LOOK: Record<NewIntent, { tone: Tone; Icon: React.ComponentType<{ className?: string }> }> = {
  note: { tone: 'notes', Icon: FileText },
  flashcards: { tone: 'cards', Icon: Layers },
  quiz: { tone: 'quiz', Icon: HelpCircle },
  import: { tone: 'import', Icon: Upload },
};

/**
 * The New button: opens a short menu of things to start. On Home it starts the flow in place
 * (the click stays a user gesture, so the file picker can open); elsewhere it opens Home with the intent.
 */
export function NewMenu({ triggerClassName, menuClassName, wrapperClassName = 'relative', children }: {
  triggerClassName: string;
  menuClassName: string;
  wrapperClassName?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    items.current[0]?.focus();
    const outside = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const close = () => { setOpen(false); trigger.current?.focus(); };

  const choose = (intent: NewIntent, href: string) => {
    setOpen(false);
    if (pathname === '/desk') window.dispatchEvent(new CustomEvent(NEW_EVENT, { detail: intent }));
    else router.push(href);
  };

  const onMenuKey = (event: React.KeyboardEvent) => {
    const list = items.current.filter(Boolean) as HTMLButtonElement[];
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); list[(at + 1) % list.length]?.focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); list[(at - 1 + list.length) % list.length]?.focus(); }
    else if (event.key === 'Home') { event.preventDefault(); list[0]?.focus(); }
    else if (event.key === 'End') { event.preventDefault(); list[list.length - 1]?.focus(); }
    else if (event.key === 'Tab') setOpen(false);
  };

  return (
    <div ref={wrapper} className={wrapperClassName}>
      <button
        ref={trigger}
        type="button"
        aria-label="New"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => { if (event.key === 'ArrowDown' && !open) { event.preventDefault(); setOpen(true); } }}
        className={triggerClassName}
      >
        {children}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Start something new"
          onKeyDown={onMenuKey}
          className={`z-[60] w-72 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-2 text-left text-[var(--ux-ink)] shadow-[0_18px_40px_rgba(28,22,40,0.14)] ${menuClassName}`}
        >
          <p className="m-0 px-3 pb-1 pt-2 text-xs font-medium text-[var(--ux-muted)]">Start something new</p>
          {NEW_ITEMS.map((item, index) => {
            const { tone, Icon } = LOOK[item.intent];
            return (
              <button
                key={item.intent}
                ref={(node) => { items.current[index] = node; }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => choose(item.intent, item.href)}
                className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left hover:bg-[var(--ux-canvas)] focus-visible:bg-[var(--ux-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${TONE[tone]}`}><Icon className="h-4 w-4" /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="block text-xs text-[var(--ux-muted)]">{item.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
