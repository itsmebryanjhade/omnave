'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, HardDrive, Laptop, Layers, Lock, Package, Send, Smartphone, Wifi, WifiOff } from 'lucide-react';

/** Ticks a boolean on an interval (stays put with reduced motion). */
function useToggle(ms: number) {
  const reduce = useReducedMotion();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => setOn((value) => !value), ms);
    return () => window.clearInterval(timer);
  }, [reduce, ms]);
  return on;
}

// ── Pictures of each promise (sample UI on the dark panel). ──

function ConsentVisual() {
  const asking = useToggle(2600);
  return (
    <div className="w-full rounded-2xl bg-white p-3 text-[var(--ux-ink)] shadow-lg">
      <p className="m-0 flex items-center gap-2 text-xs font-semibold"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]"><Layers className="h-3.5 w-3.5" aria-hidden="true" /></span>Make flashcards from this note?</p>
      <div className="mt-2.5 flex gap-1.5 text-[11px] font-semibold">
        <span className="rounded-full border border-[var(--ux-border)] px-2.5 py-1">Not now</span>
        <span className={`rounded-full px-2.5 py-1 text-white transition-colors duration-300 motion-reduce:transition-none ${asking ? 'bg-[var(--ux-brand-hover)] ring-2 ring-[var(--ux-notes-bg)]' : 'bg-[var(--ux-brand)]'}`}>Yes, make drafts</span>
      </div>
    </div>
  );
}

function OfflineVisual() {
  const offline = useToggle(2200);
  return (
    <div className="flex w-full items-center gap-2 rounded-2xl bg-white p-3 text-xs font-semibold text-[var(--ux-ink)] shadow-lg">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-300 motion-reduce:transition-none ${offline ? 'bg-amber-50 text-amber-700' : 'bg-[var(--ux-import-bg)] text-[var(--ux-import-ink)]'}`}>
        {offline ? <WifiOff className="h-4 w-4" aria-hidden="true" /> : <Wifi className="h-4 w-4" aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1 text-[var(--ux-muted)]">{offline ? 'Offline' : 'Online'}</span>
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] text-emerald-800"><Check className="h-3 w-3" aria-hidden="true" />Saved on this device</span>
    </div>
  );
}

function ExportVisual() {
  const reduce = useReducedMotion();
  return (
    <div className="flex w-full items-center gap-2 rounded-2xl bg-white p-3 text-[var(--ux-muted)] shadow-lg" aria-hidden="true">
      <Laptop className="h-6 w-6 shrink-0" />
      <span className="relative h-8 flex-1">
        <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-[var(--ux-border)]" />
        <motion.span
          className="absolute top-0.5 flex items-center gap-1 rounded-lg bg-[var(--ux-notes-bg)] px-1.5 py-1 text-[10px] font-semibold text-[var(--ux-notes-ink)]"
          initial={false}
          animate={reduce ? { left: '15%' } : { left: ['0%', '30%'] }}
          transition={{ duration: 2.2, repeat: reduce ? 0 : Infinity, ease: 'easeInOut', repeatDelay: 0.6 }}
        >
          <Package className="h-3 w-3" />biology.omnave
        </motion.span>
      </span>
      <Smartphone className="h-6 w-6 shrink-0" />
    </div>
  );
}

const PROMISES = [
  { Icon: Lock, title: 'Nothing is generated automatically', text: 'Uploading a file or writing a note never starts AI. Optional AI only runs when you ask for it.', Visual: ConsentVisual },
  { Icon: HardDrive, title: 'Saved on your device first', text: 'Your Library lives on this device, so a dropped connection never costs you your work.', Visual: OfflineVisual },
  { Icon: Send, title: 'Your work moves with you', text: 'Export a backup file, or send selected materials to your other devices through your account.', Visual: ExportVisual },
] as const;

export function Control() {
  const reduce = useReducedMotion();
  return (
    <section aria-labelledby="control-title" className="mx-auto w-full max-w-6xl xl:max-w-[min(72rem,76vw)] px-5 py-20 sm:px-8 sm:py-24">
      <div className="relative isolate overflow-hidden rounded-[36px] bg-[var(--ux-ink)] p-8 text-white sm:p-12">
        <div aria-hidden="true" className="absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-[var(--ux-brand)] opacity-40 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-32 right-0 -z-10 h-80 w-80 rounded-full bg-[var(--ux-cards-ink)] opacity-20 blur-3xl" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-end">
          <div>
            <p className="m-0 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-[var(--ux-cards-bg)]"><Lock className="h-4 w-4" aria-hidden="true" />Our promise</p>
            <h2 id="control-title" className="m-0 mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-[40px] sm:leading-[1.15]">You stay in control. Omnave removes the busywork.</h2>
          </div>
          <p className="m-0 max-w-md leading-7 text-white/75 lg:justify-self-end">Your notes, cards and quizzes are complete on their own. No hidden processing, no surprise costs, and no lock-in.</p>
        </div>
        <ul className="m-0 mt-10 grid gap-4 p-0 md:grid-cols-3">
          {PROMISES.map(({ Icon, title, text, Visual }, index) => (
            <motion.li
              key={title}
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.45, delay: index * 0.12 }}
              className="flex list-none flex-col rounded-3xl border border-white/10 bg-white/[0.06] p-5"
            >
              <div className="flex h-32 items-center rounded-2xl bg-white/[0.05] px-4"><Visual /></div>
              <span className="mt-5 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <span className="mt-3 block text-lg font-semibold">{title}</span>
              <span className="mt-1 block text-sm leading-6 text-white/75">{text}</span>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
