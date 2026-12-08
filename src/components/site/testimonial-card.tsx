import type { Testimonial } from '@/content/schema';
import { PersonIcon } from './icons';

export function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <figure className={t.large ? 'gws-tcard gws-tcard-large' : 'gws-tcard'}>
      <div className="gws-tcard-stars" aria-label={`${t.rating} out of 5 stars`}>
        {'★'.repeat(t.rating)}
      </div>
      <blockquote className="gws-tcard-quote" style={{ margin: '0 0 20px' }}>
        “{t.quote}”
      </blockquote>
      <figcaption className="gws-tcard-author">
        <span className="gws-tcard-avatar">
          <PersonIcon />
        </span>
        {t.author}
      </figcaption>
    </figure>
  );
}
