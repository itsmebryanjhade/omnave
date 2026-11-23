import React from 'react';
import { MARK_BOOKS, MARK_CARD } from './omnaveMark';

// Colours are fixed on purpose: the mark looks the same everywhere. Geometry lives in omnaveMark.ts (also used for app icons).
export function OmnaveMark({ size = 36, title, className = '' }: { size?: number; title?: string; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
    >
      {MARK_BOOKS.map(({ rotate, book, pages, fill }) => (
        <g key={fill} transform={rotate}>
          <rect {...book} rx="4" fill={fill} />
          <rect {...pages} rx="1.5" fill="#ffffff" />
        </g>
      ))}
      <g transform={MARK_CARD.rotate}>
        <path d={MARK_CARD.body.d} fill={MARK_CARD.body.fill} />
        <path d={MARK_CARD.fold.d} fill={MARK_CARD.fold.fill} />
        {MARK_CARD.lines.map(({ opacity, ...line }) => <rect key={line.y} {...line} rx="1" fill="#ffffff" opacity={opacity} />)}
      </g>
    </svg>
  );
}

export function OmnaveLogo({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <OmnaveMark size={size} />
      <span className="text-lg font-semibold tracking-tight text-[var(--ux-ink)]">omnave</span>
    </span>
  );
}
