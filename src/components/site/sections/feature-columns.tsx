import type { SectionOf } from '@/content/schema';
import { FeatureGlyph } from '../icons';
import { SiteImage } from '../site-image';

export function FeatureColumnsSection({ section }: { section: SectionOf<'featureColumns'> }) {
  const d = section.data;
  return (
    <section className={`gws-section gws-tone-${d.tone} gws-features-${d.size} ${d.tone === 'navy' ? 'gws-features-navy' : ''}`} data-section-id={section.id}>
      <div className="gws-inner">
        <div className="gws-col" style={{ paddingTop: d.size === 'sm' ? 25 : 25 }}>
          <h2 className="gws-h-title gws-center" style={d.size === 'sm' ? { fontSize: 30, lineHeight: '39px' } : undefined}>
            {d.heading}
          </h2>
          {d.subheading && <p className="gws-sub gws-center">{d.subheading}</p>}
        </div>
        <div className="gws-features-grid" style={{ paddingTop: d.size === 'sm' ? 5 : d.size === 'md' ? 30 : 50, paddingBottom: 15 }}>
          {d.items.map((item, i) => (
            <div key={i}>
              {(item.icon || item.iconName) && (
                <div className="gws-feature-icon">
                  {item.icon ? <SiteImage image={item.icon} sizes="100px" alt="" /> : item.iconName ? <FeatureGlyph name={item.iconName} /> : null}
                </div>
              )}
              <h3 className="gws-feature-title">{item.title}</h3>
              <p className="gws-feature-text">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
