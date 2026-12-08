import { sanitizeRichText, type RichTextProfile } from '@/lib/site/sanitize';

type Props = { html: string | undefined; profile?: RichTextProfile; className?: string; as?: 'div' | 'section' };

/** Renders CMS rich text after sanitizing it (never trust stored HTML). */
export function RichText({ html, profile = 'basic', className, as: Tag = 'div' }: Props) {
  const clean = sanitizeRichText(html, profile);
  if (!clean) return null;
  return <Tag className={['gws-rt', className].filter(Boolean).join(' ')} dangerouslySetInnerHTML={{ __html: clean }} />;
}
