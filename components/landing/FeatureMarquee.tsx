import React from 'react';
import { AlignLeft, BarChart3, Check, FileText, HelpCircle, Laptop, Layers, Send, Smartphone, Upload } from 'lucide-react';

type Tone = 'notes' | 'cards' | 'quiz' | 'summary' | 'import';
const TINT: Record<Tone, string> = {
  notes: 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]',
  cards: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]',
  quiz: 'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]',
  summary: 'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]',
  import: 'bg-[var(--ux-import-bg)] text-[var(--ux-import-ink)]',
};

// Small, faithful previews of real Omnave screens with sample content: what the app does, not invented praise or numbers.
function Tile({ tone, Icon, label, children }: { tone: Tone; Icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <li className="w-[272px] shrink-0 list-none rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 text-left text-sm text-[var(--ux-ink)] shadow-[0_8px_24px_rgba(40,28,70,0.06)]">
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${TINT[tone]}`}><Icon className="h-3.5 w-3.5" />{label}</span>
      <div className="mt-3">{children}</div>
    </li>
  );
}

const Pill = ({ className, children }: { className: string; children: React.ReactNode }) => <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${className}`}>{children}</span>;

const ROW_ONE = [
  <Tile key="card" tone="cards" Icon={Layers} label="Flashcards">
    <p className="m-0 text-base font-semibold">Photosynthesis</p>
    <p className="m-0 mt-1 text-[var(--ux-muted)]">Turns light into chemical energy.</p>
    <div className="mt-3 flex gap-1"><Pill className="bg-rose-50 text-rose-800">Again</Pill><Pill className="bg-amber-50 text-amber-800">Hard</Pill><Pill className="bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300">Good</Pill><Pill className="bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]">Easy</Pill></div>
  </Tile>,
  <Tile key="tf" tone="quiz" Icon={HelpCircle} label="True or false">
    <p className="m-0 font-semibold">Ribosomes build proteins.</p>
    <div className="mt-3 grid grid-cols-2 gap-1.5 text-xs font-semibold">
      <span className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-2">True <Check className="h-3.5 w-3.5 text-emerald-700" /></span>
      <span className="rounded-xl border border-[var(--ux-border)] px-2.5 py-2 text-[var(--ux-muted)]">False</span>
    </div>
  </Tile>,
  <Tile key="import" tone="import" Icon={Upload} label="Import">
    <div className="flex items-center gap-2"><span className="rounded-lg bg-red-50 px-1.5 py-1 text-[10px] font-bold text-red-700">PDF</span><span className="truncate font-medium">lecture-3-cells.pdf</span></div>
    <p className="m-0 mt-2 text-xs text-[var(--ux-muted)]">Converted on this device</p>
    <p className="m-0 mt-2 flex items-center gap-1 text-xs font-semibold text-[var(--ux-import-ink)]"><Check className="h-3.5 w-3.5" /> Editable copy ready · original kept</p>
  </Tile>,
  <Tile key="progress" tone="notes" Icon={BarChart3} label="Progress">
    <div className="flex h-12 items-end gap-1.5">{[30, 10, 55, 40, 70, 45, 90].map((h, i) => <span key={i} className={`flex-1 rounded-md ${i === 6 ? 'bg-[var(--ux-brand)]' : 'bg-[var(--ux-notes-bg)]'}`} style={{ height: `${h}%` }} />)}</div>
    <p className="m-0 mt-2 text-xs text-[var(--ux-muted)]">Study days this week, from real reviews</p>
  </Tile>,
  <Tile key="summary" tone="summary" Icon={AlignLeft} label="Summary">
    <p className="m-0 font-semibold">In my own words</p>
    <p className="m-0 mt-1 line-clamp-2 text-[var(--ux-muted)]">Cells are the basic unit of life. The nucleus holds DNA; mitochondria make energy.</p>
  </Tile>,
  <Tile key="self" tone="quiz" Icon={HelpCircle} label="Short answer">
    <p className="m-0 font-semibold">Name the cell’s control centre.</p>
    <p className="m-0 mt-1 text-xs text-[var(--ux-muted)]">Expected: Nucleus. Did you get it?</p>
    <div className="mt-2 flex gap-1.5"><Pill className="bg-emerald-700 text-white">I got it</Pill><Pill className="border border-[var(--ux-border)] text-[var(--ux-ink)]">Not yet</Pill></div>
  </Tile>,
];

const ROW_TWO = [
  <Tile key="note" tone="notes" Icon={FileText} label="Note">
    <p className="m-0 font-semibold">Chemical bonds</p>
    <p className="m-0 mt-1 truncate"><strong>Ionic</strong> <span className="font-mono text-[var(--ux-cards-ink)]">::</span> <span className="text-[var(--ux-muted)]">electrons transferred</span></p>
    <p className="m-0 truncate"><strong>Covalent</strong> <span className="font-mono text-[var(--ux-cards-ink)]">::</span> <span className="text-[var(--ux-muted)]">electrons shared</span></p>
  </Tile>,
  <Tile key="ratings" tone="cards" Icon={Layers} label="How you rated cards">
    {[['Again', 15, 'bg-rose-300'], ['Hard', 30, 'bg-amber-300'], ['Good', 80, 'bg-emerald-400'], ['Easy', 45, 'bg-[var(--ux-brand)]']].map(([label, w, color]) => (
      <div key={label as string} className="flex items-center gap-2 text-xs"><span className="w-10 text-[var(--ux-muted)]">{label}</span><span className="h-1.5 flex-1 rounded-full bg-[var(--ux-canvas)]"><span className={`block h-full rounded-full ${color}`} style={{ width: `${w}%` }} /></span></div>
    ))}
  </Tile>,
  <Tile key="move" tone="import" Icon={Send} label="Move between devices">
    <div className="flex items-center gap-3 text-[var(--ux-muted)]"><Laptop className="h-6 w-6" /><span className="h-px flex-1 border-t-2 border-dashed border-[var(--ux-border)]" /><Smartphone className="h-6 w-6" /></div>
    <p className="m-0 mt-2 text-xs font-semibold text-[var(--ux-import-ink)]">Send notes, cards and quizzes to your phone</p>
  </Tile>,
  <Tile key="mc" tone="quiz" Icon={HelpCircle} label="Multiple choice">
    <p className="m-0 font-semibold">Largest planet?</p>
    <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">{['Mars', 'Jupiter', 'Venus', 'Saturn'].map((o, i) => <span key={o} className={`rounded-xl border px-2 py-1.5 ${o === 'Jupiter' ? 'border-emerald-300 bg-emerald-50 font-semibold' : 'border-[var(--ux-border)] text-[var(--ux-muted)]'}`}>{'ABCD'[i]}. {o}</span>)}</div>
  </Tile>,
  <Tile key="outdated" tone="summary" Icon={AlignLeft} label="Summary">
    <p className="m-0 rounded-xl bg-amber-50 px-2.5 py-2 text-xs text-amber-900"><strong>Out of date.</strong> The note changed after this summary. Keep it, or edit it to match.</p>
  </Tile>,
  <Tile key="deck" tone="cards" Icon={Layers} label="Review complete">
    <p className="m-0 text-base font-semibold">Spanish verbs</p>
    <p className="m-0 mt-1 text-xs text-[var(--ux-muted)]">Every card rated. Review again whenever you like.</p>
  </Tile>,
];

function Row({ items, reverse = false, seconds }: { items: React.ReactNode[]; reverse?: boolean; seconds: number }) {
  return (
    <div className="landing-marquee-mask overflow-hidden">
      {/* Two copies make a seamless loop; the second is hidden from assistive tech. */}
      <div className={`landing-marquee flex w-max gap-4 py-2 hover:[animation-play-state:paused] ${reverse ? 'landing-marquee-reverse' : ''}`} style={{ '--marquee-duration': `${seconds}s` } as React.CSSProperties}>
        <ul className="m-0 flex gap-4 p-0">{items}</ul>
        <ul className="m-0 flex gap-4 p-0" aria-hidden="true">{items}</ul>
      </div>
    </div>
  );
}

/** Two rows of feature previews drifting in opposite directions. Pauses on hover; still with reduced motion. */
export function FeatureMarquee() {
  return (
    <section aria-label="What you can do in Omnave" className="space-y-2 pb-16 pt-4">
      <p className="m-0 mb-4 text-center text-sm font-semibold text-[var(--ux-muted)]">Everything you study, in one place</p>
      <Row items={ROW_ONE} seconds={55} />
      <Row items={ROW_TWO} reverse seconds={60} />
    </section>
  );
}
