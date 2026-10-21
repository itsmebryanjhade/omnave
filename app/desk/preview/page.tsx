import { notFound } from 'next/navigation';
import { DeskPreviewClient } from './DeskPreviewClient';

export const dynamic = 'force-dynamic';

export default function DeskPreviewPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <DeskPreviewClient />;
}
