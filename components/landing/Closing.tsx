'use client';

import React from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, Flame, Layers } from 'lucide-react';
import { OmnaveLogo } from '@/components/brand/OmnaveLogo';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';
const CONTAINER = 'mx-auto w-full max-w-6xl xl:max-w-[min(72rem,76vw)] px-5 sm:px-8';

/** A small study moment floating around the headline (decorative sample UI). */
function Floater({ className, delay, children }: { className: string; delay: number; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden="true"
      className={`absolute hidden items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-[var(--ux-ink)] shadow-[0_16px_36px_rgba(20,10,50,0.25)] md:flex ${className}`}
      initial={reduce ? false : { opacity: 0, scale: 0.8 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ delay, type: 'spring', stiffness: 220, damping: 16 }}
    >
      <span className="landing-float flex items-center gap-2" style={{ animationDelay: `${-delay * 3}s` }}>{children}</span>
    </motion.div>
  );
}

export function FinalCta({ onSignUp, onSignIn }: { onSignUp: () => void; onSignIn: () => void }) {
  return (
    <section aria-labelledby="cta-title" className={`${CONTAINER} pb-20 sm:pb-24`}>
      <div className="relative isolate overflow-hidden rounded-[36px] bg-[linear-gradient(135deg,var(--ux-brand),#4f3489)] px-6 py-16 text-center text-white sm:px-12 sm:py-24">
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-[0.12] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" />
        <div aria-hidden="true" className="landing-float absolute -right-20 -top-24 -z-10 h-80 w-80 rounded-full bg-[var(--ux-quiz-bg)] opacity-40 blur-3xl" />
        <div aria-hidden="true" className="landing-float absolute -bottom-28 -left-16 -z-10 h-80 w-80 rounded-full bg-[var(--ux-cards-bg)] opacity-35 blur-3xl [animation-delay:-4s]" />

        <Floater className="left-[6%] top-[18%] -rotate-6" delay={0.2}>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]"><Layers className="h-4 w-4" /></span>Mitochondria
        </Floater>
        <Floater className="right-[7%] top-[22%] rotate-6" delay={0.4}>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><Check className="h-4 w-4" /></span>Correct!
        </Floater>
        <Floater className="bottom-[12%] left-[9%] -rotate-3" delay={0.6}>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]"><Flame className="h-4 w-4" /></span>3-day streak
        </Floater>

        <p className="m-0 text-sm font-semibold text-white/75">Free to start · Saved on your device</p>
        <h2 id="cta-title" className="m-0 mx-auto mt-3 max-w-2xl text-balance text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-6xl">Your next study session starts here</h2>
        <p className="m-0 mx-auto mt-5 max-w-xl text-lg leading-8 text-white/80">Create a free account in under a minute and start studying today.</p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" onClick={onSignUp} className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-white px-7 text-base font-semibold text-[var(--ux-brand)] shadow-[0_12px_28px_rgba(20,10,50,0.25)] transition-transform hover:-translate-y-0.5 motion-reduce:transform-none ${FOCUS}`}>
            Create free account <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={onSignIn} className={`inline-flex min-h-[52px] items-center justify-center rounded-full border border-white/40 px-7 text-base font-semibold text-white hover:bg-white/10 ${FOCUS}`}>Sign in</button>
        </div>
      </div>
    </section>
  );
}

const LINK = `rounded-md text-sm text-[var(--ux-muted)] hover:text-[var(--ux-ink)] ${FOCUS}`;

export function LandingFooter({ onSignIn, onSignUp }: { onSignIn: () => void; onSignUp: () => void }) {
  const columns: { title: string; links: React.ReactNode[] }[] = [
    { title: 'Product', links: [
      <a key="f" href="#features" className={LINK}>Features</a>,
      <a key="h" href="#how-it-works" className={LINK}>How it works</a>,
      <a key="q" href="#faq" className={LINK}>FAQ</a>,
      <a key="i" href="#install" className={LINK}>Install</a>,
    ] },
    { title: 'Get started', links: [
      <button key="u" type="button" onClick={onSignUp} className={`${LINK} text-left`}>Create free account</button>,
      <button key="s" type="button" onClick={onSignIn} className={`${LINK} text-left`}>Sign in</button>,
    ] },
    { title: 'Help', links: [
      <Link key="sp" href="/support" className={LINK}>Support</Link>,
      <Link key="p" href="/privacy" className={LINK}>Privacy</Link>,
      <Link key="t" href="/terms" className={LINK}>Terms</Link>,
    ] },
  ];
  return (
    <footer className="border-t border-[var(--ux-border)] bg-[var(--ux-surface)]">
      <div className={`${CONTAINER} grid gap-10 py-14 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,3fr)]`}>
        <div>
          <OmnaveLogo size={30} />
          <p className="m-0 mt-3 max-w-xs text-sm leading-6 text-[var(--ux-muted)]">A calm study workspace for notes, flashcards and practice quizzes. You stay in control.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {columns.map(({ title, links }) => (
            <div key={title}>
              <p className="m-0 text-sm font-semibold text-[var(--ux-ink)]">{title}</p>
              <ul className="m-0 mt-3 space-y-2.5 p-0">{links.map((link, i) => <li key={i} className="list-none">{link}</li>)}</ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-[var(--ux-border)]">
        <p className={`${CONTAINER} m-0 py-5 text-sm text-[var(--ux-muted)]`}>
          © {new Date().getFullYear()} Omnave · Built by{' '}
          <a href="https://bryanjhadeebuan.sanx.dev" className={`${LINK} font-medium underline underline-offset-4`}>Bryan Jhade Ebuan</a>
        </p>
      </div>
    </footer>
  );
}
