'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion, useScroll } from 'framer-motion';
import { ArrowRight, Menu, X } from 'lucide-react';
import { OmnaveLogo } from '@/components/brand/OmnaveLogo';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';
const LINKS = [
  ['Features', '#features'],
  ['How it works', '#how-it-works'],
  ['FAQ', '#faq'],
  ['Install', '#install'],
] as const;

/** Which section is in the middle of the screen, for the "you are here" highlight. */
function useActiveSection() {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const sections = LINKS.map(([, href]) => document.querySelector(href)).filter((el): el is Element => Boolean(el));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).map((e) => `#${e.target.id}`);
        if (visible.length) setActive(visible[0]);
        else if (window.scrollY < 300) setActive(null); // back at the hero
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);
  return active;
}

export function LandingNav({ onSignIn, onSignUp }: { onSignIn: () => void; onSignUp: () => void }) {
  const reduce = useReducedMotion();
  const active = useActiveSection();
  const { scrollYProgress } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The phone menu closes on Escape (focus back to its button) or a tap outside.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { setMenuOpen(false); menuButton.current?.focus(); } };
    const onPointer = (event: PointerEvent) => { if (!shell.current?.contains(event.target as Node)) setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer); };
  }, [menuOpen]);

  const act = (fn: () => void) => () => { setMenuOpen(false); fn(); };

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}>
      <div ref={shell} className="relative mx-auto max-w-6xl xl:max-w-[min(72rem,76vw)]">
        <nav
          aria-label="Main"
          className={`relative flex items-center gap-2 overflow-hidden rounded-full border bg-[var(--ux-surface)]/80 pl-4 pr-2 backdrop-blur-xl transition-[height,box-shadow,border-color] duration-300 motion-reduce:transition-none sm:pl-5 ${scrolled ? 'h-14 border-[var(--ux-border)] shadow-[0_10px_30px_rgba(40,28,70,0.10)]' : 'h-16 border-transparent'}`}
        >
          <Link href="/" aria-label="Omnave home" className={`shrink-0 rounded-xl ${FOCUS}`}><OmnaveLogo size={30} /></Link>

          <ul className="m-0 ml-4 hidden items-center gap-1 p-0 lg:flex">
            {LINKS.map(([label, href]) => (
              <li key={href} className="relative list-none">
                {active === href && (
                  <motion.span layoutId={reduce ? undefined : 'nav-active'} className="absolute inset-0 rounded-full bg-[var(--ux-notes-bg)]" transition={{ type: 'spring', stiffness: 380, damping: 32 }} aria-hidden="true" />
                )}
                <a
                  href={href}
                  aria-current={active === href ? 'location' : undefined}
                  className={`relative block whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors motion-reduce:transition-none ${FOCUS} ${active === href ? 'text-[var(--ux-notes-ink)]' : 'text-[var(--ux-muted)] hover:text-[var(--ux-ink)]'}`}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>

          <span className="flex-1" />
          <button type="button" onClick={onSignIn} className={`hidden min-h-[44px] whitespace-nowrap rounded-full px-4 text-sm font-semibold text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] sm:block ${FOCUS}`}>Sign in</button>
          <button type="button" onClick={onSignUp} className={`hidden min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--ux-brand)] px-5 text-sm font-semibold text-white transition-transform hover:-translate-y-px hover:bg-[var(--ux-brand-hover)] motion-reduce:transform-none sm:inline-flex ${FOCUS}`}>
            Create free account <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            ref={menuButton}
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="landing-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className={`flex h-11 w-11 items-center justify-center rounded-full text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] lg:hidden ${FOCUS}`}
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>

          {/* Reading progress along the bottom edge of the bar. */}
          <motion.span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[var(--ux-brand)]" style={{ scaleX: scrollYProgress, opacity: scrolled ? 1 : 0 }} />
        </nav>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              id="landing-menu"
              initial={reduce ? false : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-x-0 top-[calc(100%+8px)] rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-3 shadow-[0_18px_40px_rgba(40,28,70,0.16)] lg:hidden"
            >
              <ul className="m-0 p-0">
                {LINKS.map(([label, href]) => (
                  <li key={href} className="list-none">
                    <a href={href} onClick={() => setMenuOpen(false)} aria-current={active === href ? 'location' : undefined} className={`flex min-h-[48px] items-center rounded-2xl px-4 text-base font-medium ${FOCUS} ${active === href ? 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]' : 'text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)]'}`}>{label}</a>
                  </li>
                ))}
              </ul>
              <div className="mt-2 grid gap-2 border-t border-[var(--ux-border)] pt-3">
                <button type="button" onClick={act(onSignUp)} className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--ux-brand)] px-5 font-semibold text-white ${FOCUS}`}>Create free account <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
                <button type="button" onClick={act(onSignIn)} className={`min-h-[48px] rounded-full border border-[var(--ux-border)] px-5 font-semibold text-[var(--ux-ink)] ${FOCUS}`}>Sign in</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
