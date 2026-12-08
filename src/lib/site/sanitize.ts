import 'server-only';
import sanitizeHtml from 'sanitize-html';

/**
 * Rich text coming from the CMS is a limited HTML subset and is ALWAYS sanitized at render.
 *  - 'basic': page copy (paragraphs, bold/italic, links, lists, small headings)
 *  - 'area' : service-area pages (+ blockquote and images)
 *  - 'post' : blog posts (+ layout divs, details/summary, hr, images, and a safe subset of inline styles
 *             so the original article designs survive; url(), expressions and scripts are never allowed)
 */
export type RichTextProfile = 'basic' | 'area' | 'post';

const SAFE_VALUE = /^(?!.*(?:url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:|<|>)).*$/i;
const STYLE_PROPS = [
  'color', 'background', 'background-color', 'font-size', 'font-weight', 'font-style', 'font-family', 'line-height', 'letter-spacing',
  'text-align', 'text-decoration', 'text-transform', 'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border', 'border-top', 'border-bottom', 'border-left',
  'border-right', 'border-radius', 'border-color', 'border-width', 'border-style', 'display', 'gap', 'grid-template-columns', 'grid-column',
  'align-items', 'justify-content', 'flex', 'flex-wrap', 'flex-direction', 'width', 'max-width', 'min-width', 'height', 'max-height',
  'opacity', 'box-shadow', 'overflow', 'position', 'inset', 'top', 'right', 'bottom', 'left', 'transform', 'transition', 'list-style',
  'cursor', 'white-space', 'vertical-align', 'backdrop-filter', 'z-index',
];
const allowedStyles = Object.fromEntries(STYLE_PROPS.map((p) => [p, [SAFE_VALUE]]));

const linkTransform: sanitizeHtml.Transformer = (tagName, attribs) => {
  const href = attribs.href ?? '';
  const external = /^https?:\/\//i.test(href) && !/^https?:\/\/(www\.)?garrettwebbsolutions\.com/i.test(href);
  const out: Record<string, string> = { ...attribs };
  if (external) {
    out.target = '_blank';
    out.rel = 'noopener noreferrer';
  } else {
    delete out.target;
    out.href = href.replace(/^https?:\/\/(www\.)?garrettwebbsolutions\.com/i, '') || '/';
  }
  return { tagName, attribs: out };
};

const BASIC: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'a', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'span'],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  allowedClasses: { ul: ['check-list'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  transformTags: { a: linkTransform },
};

const AREA: sanitizeHtml.IOptions = {
  ...BASIC,
  allowedTags: [...(BASIC.allowedTags as string[]), 'blockquote', 'img', 'h1'],
  allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt', 'width', 'height'] },
  allowedSchemesByTag: { img: ['https'] },
  allowProtocolRelative: false,
};

const POST: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'span', 'div', 'section',
    'blockquote', 'hr', 'img', 'details', 'summary', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'td', 'th'],
  allowedAttributes: {
    '*': ['style', 'data-indent'],
    a: ['href', 'target', 'rel', 'style'],
    img: ['src', 'alt', 'width', 'height', 'style', 'loading'],
    // Section anchors for the article table of contents.
    h2: ['id', 'style', 'data-indent'],
  },
  allowedStyles: { '*': allowedStyles },
  allowedClasses: { h2: ['gws-post-h1'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['https'] },
  transformTags: {
    a: linkTransform,
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } }),
  },
};

const PROFILES: Record<RichTextProfile, sanitizeHtml.IOptions> = { basic: BASIC, area: AREA, post: POST };

export function sanitizeRichText(html: string | undefined | null, profile: RichTextProfile = 'basic'): string {
  if (!html) return '';
  return sanitizeHtml(html, PROFILES[profile]);
}
