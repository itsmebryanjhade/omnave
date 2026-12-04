'use client';

import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Calendar, Camera, Check, Download, Mail, Map, MessageCircle, Music, Settings } from 'lucide-react';
import { OmnaveMark } from '@/components/brand/OmnaveLogo';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';

type Platform = 'android' | 'apple' | 'desktop';
const PLATFORMS: { key: Platform; label: string; steps: string[] }[] = [
  { key: 'android', label: 'Android', steps: ['Open Omnave in Chrome.', 'Tap Install app, or open the ⋮ menu and choose Install app.', 'Open Omnave from your home screen.'] },
  { key: 'apple', label: 'iPhone & iPad', steps: ['Open Omnave in Safari.', 'Tap the Share button.', 'Tap Add to Home Screen, then Add.'] },
  { key: 'desktop', label: 'Windows & Mac', steps: ['Open Omnave in Chrome or Edge.', 'Click the install icon at the right of the address bar.', 'Open Omnave from the Start menu, Dock or Launchpad.'] },
];

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'apple';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

const APPS = [
  { Icon: MessageCircle, look: 'bg-emerald-400 text-white' }, { Icon: Calendar, look: 'bg-white text-rose-500' }, { Icon: Camera, look: 'bg-slate-700 text-white' },
  { Icon: Mail, look: 'bg-sky-500 text-white' }, { Icon: Music, look: 'bg-rose-400 text-white' }, { Icon: Map, look: 'bg-emerald-200 text-emerald-800' },
  { Icon: Settings, look: 'bg-slate-400 text-white' },
];

/** A phone home screen where the Omnave icon arrives among the usual apps (decorative). */
function PhoneMockup() {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden="true" className="relative mx-auto h-[420px] w-[214px] rounded-[44px] border-[7px] border-[var(--ux-ink)] bg-[linear-gradient(160deg,var(--ux-notes-bg),var(--ux-cards-bg)_60%,var(--ux-quiz-bg))] p-4 shadow-[0_30px_60px_rgba(40,28,70,0.25)]">
      <div className="mx-auto h-5 w-20 rounded-full bg-[var(--ux-ink)]" />
      <p className="m-0 mt-4 text-center text-3xl font-semibold text-[var(--ux-ink)]">9:41</p>
      <div className="mt-6 grid grid-cols-4 gap-3">
        {APPS.map(({ Icon, look }, i) => (
          <span key={i} className={`flex aspect-square items-center justify-center rounded-xl shadow-sm ${look}`}><Icon className="h-4 w-4" /></span>
        ))}
        <motion.span
          className="relative flex flex-col items-center"
          initial={reduce ? false : { scale: 0, rotate: -12 }}
          whileInView={{ scale: 1, rotate: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.4 }}
        >
          <span className="flex aspect-square w-full items-center justify-center rounded-xl bg-[var(--ux-canvas)] shadow-md ring-2 ring-white"><OmnaveMark size={26} /></span>
          <span className="absolute -bottom-4 whitespace-nowrap text-[9px] font-semibold text-[var(--ux-ink)]">Omnave</span>
        </motion.span>
      </div>
      <motion.div
        className="absolute inset-x-4 bottom-8 flex items-center gap-2 rounded-2xl bg-white/85 p-2.5 text-[10px] font-semibold text-[var(--ux-ink)] shadow-sm backdrop-blur"
        initial={reduce ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ delay: 1.1 }}
      >
        <OmnaveMark size={20} />
        <span className="min-w-0 flex-1"><span className="block">Omnave</span><span className="block font-medium text-[var(--ux-muted)]">Opens like an app</span></span>
        <Check className="h-4 w-4 text-emerald-700" />
      </motion.div>
    </div>
  );
}

export function InstallSection({ onInstall, installed }: { onInstall: () => void; installed: boolean }) {
  const [platform, setPlatform] = useState<Platform>('android');
  // Pick the visitor's own platform after mount (the server cannot know it).
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser after mount
  useEffect(() => { setPlatform(detectPlatform()); }, []);
  const current = PLATFORMS.find((p) => p.key === platform)!;

  return (
    <section id="install" aria-labelledby="install-title" className="mx-auto scroll-mt-24 w-full max-w-6xl xl:max-w-[min(72rem,76vw)] px-5 pb-20 sm:px-8 sm:pb-24">
      <div className="relative isolate grid items-center gap-10 overflow-hidden rounded-[36px] border border-[var(--ux-border)] bg-[var(--ux-surface)] p-5 sm:p-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div aria-hidden="true" className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-[var(--ux-import-bg)] blur-3xl" />
        <div>
          <p className="m-0 text-sm font-semibold text-[var(--ux-brand)]">Install</p>
          <h2 id="install-title" className="m-0 mt-2 text-balance text-3xl font-semibold tracking-tight text-[var(--ux-ink)] sm:text-4xl">Study on your phone and your laptop</h2>
          <p className="m-0 mt-4 max-w-lg leading-7 text-[var(--ux-muted)]">Install Omnave from your browser. It opens like an app, right from your home screen or dock, with no app store needed.</p>

          <div role="tablist" aria-label="Your device" className="mt-8 grid w-full grid-cols-3 gap-1 rounded-full bg-[var(--ux-canvas)] p-1 sm:flex sm:w-fit">
            {PLATFORMS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`install-tab-${key}`}
                aria-selected={platform === key}
                aria-controls="install-steps"
                onClick={() => setPlatform(key)}
                className={`min-h-[40px] whitespace-nowrap rounded-full px-2 text-xs font-medium transition-colors sm:px-4 sm:text-sm motion-reduce:transition-none ${FOCUS} ${platform === key ? 'bg-[var(--ux-surface)] font-semibold text-[var(--ux-ink)] shadow-sm' : 'text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <ol id="install-steps" role="tabpanel" aria-labelledby={`install-tab-${platform}`} className="m-0 mt-5 space-y-3 p-0">
            {current.steps.map((step, index) => (
              <li key={step} className="flex list-none items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ux-notes-bg)] text-sm font-semibold text-[var(--ux-notes-ink)]">{index + 1}</span>
                <span className="pt-0.5 leading-6 text-[var(--ux-ink)]">{step}</span>
              </li>
            ))}
          </ol>

          <button type="button" onClick={onInstall} disabled={installed} className={`mt-8 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--ux-brand)] px-6 text-base font-semibold text-white hover:bg-[var(--ux-brand-hover)] disabled:opacity-60 ${FOCUS}`}>
            {installed ? <><Check className="h-5 w-5" aria-hidden="true" /> Installed</> : <><Download className="h-5 w-5" aria-hidden="true" /> Install the app</>}
          </button>
        </div>
        <PhoneMockup />
      </div>
    </section>
  );
}
