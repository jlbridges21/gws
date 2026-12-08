import type { SectionOf } from '@/content/schema';
import type { RenderCtx } from '../types';
import { RichText } from '../rich-text';
import { SiteImage } from '../site-image';
import { LeadForm } from '../lead-form';

function MissingForm() {
  return <p className="gws-form-msg gws-form-msg-error">This form is not available.</p>;
}

export function QuoteFormSection({ section, ctx }: { section: SectionOf<'quoteForm'>; ctx: RenderCtx }) {
  const d = section.data;
  const form = ctx.content.forms[d.formKey];
  const formEl = form ? <LeadForm formKey={d.formKey} form={form} mode={ctx.mode} /> : <MissingForm />;

  if (d.layout === 'formCard') {
    return (
      <section className="gws-section" data-section-id={section.id}>
        <div className="gws-inner">
          <div className="gws-row">
            <div className="gws-col gws-qcard gws-qform-card">
              {d.heading && <h2 className={d.headingStyle === 'display' ? 'gws-h-display' : 'gws-h-title gws-center'}>{d.heading}</h2>}
              {d.subheading && <p className="gws-qsub">{d.subheading}</p>}
              {formEl}
            </div>
            <div className="gws-col gws-qform-media">{d.image && <SiteImage image={d.image} sizes="(max-width: 767px) 100vw, 490px" />}</div>
          </div>
        </div>
      </section>
    );
  }

  const upper = d.cardHeading ? d.cardHeading === d.cardHeading.toUpperCase() : false;
  return (
    <section className="gws-section" data-section-id={section.id}>
      <div className="gws-inner">
        <div className="gws-row">
          <div className={`gws-col gws-qcard gws-qtext-card ${d.cardTone === 'dark' ? 'gws-qtext-dark' : ''} ${upper ? 'gws-qtext-upper' : ''}`}>
            {d.cardHeading && <h2>{d.cardHeading}</h2>}
            <RichText html={d.cardBody} className="gws-qtext-body" />
          </div>
          <div className="gws-col gws-qside">
            {(d.heading || d.subheading) && (
              <div className="gws-qside-head">
                {d.heading && <h2 className={d.subheading ? 'gws-upper' : undefined}>{d.heading}</h2>}
                {d.subheading && <p className="gws-upper">{d.subheading}</p>}
              </div>
            )}
            {formEl}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ContactQuoteSection({ section, ctx, first }: { section: SectionOf<'contactQuote'>; ctx: RenderCtx; first: boolean }) {
  const d = section.data;
  const form = ctx.content.forms[d.formKey];
  const H = first ? 'h1' : 'h2';
  return (
    <section className="gws-contact" data-section-id={section.id}>
      <div className="gws-contact-bg">
        <SiteImage image={d.background} fill sizes="100vw" priority={first} alt="" />
      </div>
      <div className="gws-inner">
        <div className="gws-col">
          <H className="gws-contact-h">{d.heading}</H>
          <RichText html={d.subheading} className="gws-contact-sub" />
          <div className="gws-contact-rule" />
          <ul className="gws-contact-list">
            {d.checklist.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="gws-contact-form">{form ? <LeadForm formKey={d.formKey} form={form} mode={ctx.mode} variant="wide" /> : <MissingForm />}</div>
        </div>
      </div>
    </section>
  );
}
