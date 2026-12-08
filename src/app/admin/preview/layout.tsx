import type { Metadata } from 'next';
import '@/components/site/site.css';
import '@/components/site/modern/modern.css';
import { bricolage } from '@/components/site/modern/fonts';
import { lato } from '@/components/site/fonts';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Minimal layout for draft previews: no admin chrome, no analytics. */
export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${lato.variable} ${bricolage.variable}`}>{children}</div>;
}
