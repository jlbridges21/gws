import type { Section } from '@/content/schema';
import type { RenderCtx } from './types';
import { HeroSection } from './sections/hero';
import { IntroAreaCardSection } from './sections/intro-area-card';
import { ImageCardsSection } from './sections/image-cards';
import { FeatureColumnsSection } from './sections/feature-columns';
import { TextMediaSection } from './sections/text-media';
import {
  AreaTilesSection,
  GalleryGridSection,
  LogoStripSection,
  ProjectsShowcaseSection,
  RichTextSection,
  TeamSection,
  TestimonialsSection,
} from './sections/misc';
import { ContactQuoteSection, QuoteFormSection } from './sections/forms';
import { PostGridSection } from './sections/post-grid';
import { SiteFooter } from './footer';
import { isModernSection } from '@/content/modern';
import { renderModernSection } from './modern/sections';

function renderSection(section: Section, ctx: RenderCtx, first: boolean) {
  switch (section.type) {
    case 'hero':
      return <HeroSection section={section} ctx={ctx} first={first} />;
    case 'introAreaCard':
      return <IntroAreaCardSection section={section} ctx={ctx} />;
    case 'imageCards':
      return <ImageCardsSection section={section} ctx={ctx} />;
    case 'featureColumns':
      return <FeatureColumnsSection section={section} />;
    case 'textMedia':
      return <TextMediaSection section={section} ctx={ctx} />;
    case 'richText':
      return <RichTextSection section={section} />;
    case 'team':
      return <TeamSection section={section} />;
    case 'testimonials':
      return <TestimonialsSection section={section} ctx={ctx} />;
    case 'projectsShowcase':
      return <ProjectsShowcaseSection section={section} ctx={ctx} />;
    case 'logoStrip':
      return <LogoStripSection section={section} />;
    case 'quoteForm':
      return <QuoteFormSection section={section} ctx={ctx} />;
    case 'contactQuote':
      return <ContactQuoteSection section={section} ctx={ctx} first={first} />;
    case 'galleryGrid':
      return <GalleryGridSection section={section} ctx={ctx} />;
    case 'areaTiles':
      return <AreaTilesSection section={section} ctx={ctx} />;
    case 'postGrid':
      return <PostGridSection section={section} ctx={ctx} />;
    case 'secondaryFooter':
      return (
        <div data-section-id={section.id}>
          <SiteFooter ctx={ctx} compact />
        </div>
      );
    default:
      // Modern-theme sections render through the modern components (see modern/resolved.tsx).
      return isModernSection(section) ? renderModernSection(section, ctx, first) : null;
  }
}

/** Renders a page's visible sections in order. The first section renders the page's single <h1>. */
export function PageRenderer({ sections, ctx }: { sections: Section[]; ctx: RenderCtx }) {
  const visible = sections.filter((s) => !s.hidden);
  return (
    <>
      {visible.map((s, i) => (
        <div key={s.id} style={{ display: 'contents' }}>
          {renderSection(s, ctx, i === 0)}
        </div>
      ))}
    </>
  );
}
