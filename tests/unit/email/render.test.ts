import { describe, expect, it } from 'vitest';
import { renderEmail, resolveUrl, validateTemplate, systemDoc, type EmailDoc } from '@/lib/email/render';
import { validateTokens } from '@/lib/email/merge-fields';

const layout = { siteUrl: 'https://garrettwebbsolutions.com', businessName: 'Garrett Webb Solutions', mailingAddress: '123 Main St\nTupelo, MS 38801', unsubscribeUrl: 'https://garrettwebbsolutions.com/email/unsubscribe/abc' };

const doc: EmailDoc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2, textAlign: 'center' }, content: [{ type: 'text', text: 'Hey {{contact.first_name}}, We Got Your Request! 🚀' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Call us at ' },
        { type: 'text', text: '{{business.phone}}', marks: [{ type: 'bold' }, { type: 'link', attrs: { href: 'tel:{{business.phone_digits}}' } }] },
        { type: 'text', text: ' today', marks: [{ type: 'italic' }, { type: 'underline' }] },
      ],
    },
    { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Service: {{submission.service}}' }] }] }] },
    { type: 'orderedList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'First' }] }] }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Message: {{submission.message}}' }] },
    { type: 'image', attrs: { src: 'https://example.com/a.jpg', alt: 'House' } },
    { type: 'image', attrs: { src: 'http://insecure.example.com/b.jpg', alt: 'Insecure' } },
    { type: 'emailButton', attrs: { label: 'Open lead', href: '{{links.lead_url}}' } },
  ],
};

const values = {
  'contact.first_name': 'Jordan',
  'business.phone': '662.584.6019',
  'business.phone_digits': '6625846019',
  'submission.service': 'House Washing',
  'submission.message': '<script>alert("x")</script> & <img src=x onerror=alert(1)>',
  'links.lead_url': 'https://app.example.com/admin/opportunities/1',
};

describe('renderEmail', () => {
  const out = renderEmail({ doc, subject: 'Thanks {{contact.first_name}}!', preheader: 'Hi {{contact.first_name}}', category: 'transactional', values, layout });

  it('resolves merge fields in subject, preheader and body', () => {
    expect(out.subject).toBe('Thanks Jordan!');
    expect(out.preheader).toBe('Hi Jordan');
    expect(out.html).toContain('Hey Jordan, We Got Your Request! 🚀');
    expect(out.html).toContain('href="tel:6625846019"');
    expect(out.html).toContain('House Washing');
  });

  it('escapes HTML in merge values (no injection)', () => {
    expect(out.html).not.toContain('<script');
    expect(out.html).not.toMatch(/<img[^>]*onerror/i);
    expect(out.html).toContain('&lt;script&gt;');
  });

  it('renders formatting, lists, safe images, bulletproof button and layout', () => {
    expect(out.html).toContain('<strong');
    expect(out.html).toContain('<em>');
    expect(out.html).toContain('<u>');
    expect(out.html).toMatch(/<ul[^>]*>.*<li/);
    expect(out.html).toMatch(/<ol[^>]*>/);
    expect(out.html).toContain('text-align:center');
    expect(out.html).toContain('src="https://example.com/a.jpg"');
    expect(out.html).not.toContain('insecure.example.com');
    expect(out.html).toContain('href="https://app.example.com/admin/opportunities/1"');
    expect(out.html).toContain('role="presentation"');
    expect(out.html).toContain('https://garrettwebbsolutions.com/site-assets/brand/logo.png');
    expect(out.html).toMatch(/class="preheader"/);
  });

  it('generates a plain-text version', () => {
    expect(out.text).toContain('Hey Jordan, We Got Your Request!');
    expect(out.text).toContain('- Service: House Washing');
    expect(out.text).toContain('1. First');
    expect(out.text).toContain('Open lead: https://app.example.com/admin/opportunities/1');
    expect(out.text).not.toMatch(/<(p|strong|table|a )/i);
    expect(out.text).toContain('Garrett Webb Solutions');
  });

  it('never outputs raw {{ }} tokens; missing values are empty', () => {
    const r = renderEmail({ doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A {{contact.last_name}} B {{unknown.field}} C {{broken' }] }] }, subject: 'S {{nope}}', category: 'transactional', values: {}, layout });
    expect(r.html).not.toMatch(/\{\{|\}\}/);
    expect(r.text).not.toMatch(/\{\{|\}\}/);
    expect(r.subject).toBe('S');
    expect(r.html).toContain('A  B  C broken');
  });

  it('drops buttons/links whose URL is missing or unsafe', () => {
    const r = renderEmail({
      doc: { type: 'doc', content: [
        { type: 'emailButton', attrs: { label: 'Go', href: '{{links.lead_url}}' } },
        { type: 'paragraph', content: [{ type: 'text', text: 'bad', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] },
      ] },
      subject: 's', category: 'transactional', values: {}, layout,
    });
    expect(r.html).not.toContain('javascript:');
    expect(r.html).not.toContain('>Go<');
    expect(r.html).toContain('bad');
  });

  it('adds mailing address + unsubscribe link for promotional emails only', () => {
    const promo = renderEmail({ doc, subject: 's', category: 'promotional', values, layout });
    expect(promo.html).toMatch(/123 Main St<br ?\/?>Tupelo, MS 38801/);
    expect(promo.html).toContain('href="https://garrettwebbsolutions.com/email/unsubscribe/abc"');
    expect(promo.text).toContain('Unsubscribe: https://garrettwebbsolutions.com/email/unsubscribe/abc');
    expect(out.html).not.toContain('Unsubscribe');
    expect(out.html).not.toContain('123 Main St');
  });

  it('renders system emails with the same layout', () => {
    const r = renderEmail({ doc: systemDoc({ heading: 'Hi', paragraphs: ['Line <b>1</b>'], button: { label: 'Accept', href: 'https://app.example.com/x?a=1&b=2' } }), subject: 'Invite', category: 'transactional', values: {}, layout });
    expect(r.html).toContain('Line &lt;b&gt;1&lt;/b&gt;');
    expect(r.html).toContain('href="https://app.example.com/x?a=1&amp;b=2"');
  });
});

describe('URLs', () => {
  it('only allows http/https/mailto/tel and digits in tel', () => {
    expect(resolveUrl('tel:{{p}}', { p: '(662) 584-6019 <x>' })).toBe('tel:6625846019');
    expect(resolveUrl('javascript:alert(1)', {})).toBeNull();
    expect(resolveUrl('data:text/html,hi', {})).toBeNull();
    expect(resolveUrl('mailto:{{e}}', { e: 'a@b.co' })).toBe('mailto:a@b.co');
    expect(resolveUrl('https://x.com/?q={{v}}', { v: 'a&b"<' })).toBe('https://x.com/?q=a%26b%22%3C');
  });
});

describe('template validation', () => {
  it('flags unknown tokens and tokens unavailable in the context', () => {
    expect(validateTokens('{{contact.favorite_color}}', 'automation_form')[0].message).toMatch(/isn’t a known field/);
    expect(validateTokens('{{links.lead_url}}', 'automation_form')[0].message).toMatch(/isn’t available/);
    expect(validateTokens('{{submission.service}}', 'automation')[0].message).toMatch(/isn’t available/);
    expect(validateTokens('{{submission.service}}', 'internal_notification')).toEqual([]);
    expect(validateTokens('{{contact.name}', 'automation')[0].message).toMatch(/incomplete/);
  });

  it('validates the whole template (links, buttons, images, empty body)', () => {
    const issues = validateTemplate(
      { subject: 'Hi {{contact.first_name}}', doc: { type: 'doc', content: [
        { type: 'emailButton', attrs: { label: 'x', href: 'ftp://nope' } },
        { type: 'image', attrs: { src: 'http://x.com/a.png' } },
        { type: 'paragraph', content: [{ type: 'text', text: '{{oops.field}}' }] },
      ] } },
      'automation_form',
    );
    const msgs = issues.map((i) => i.message).join('\n');
    expect(msgs).toMatch(/button link/);
    expect(msgs).toMatch(/https:\/\//);
    expect(msgs).toMatch(/known field/);
    expect(validateTemplate({ subject: '', doc: { type: 'doc', content: [] } }, 'automation').map((i) => i.where)).toEqual(['Subject', 'Body']);
  });
});
