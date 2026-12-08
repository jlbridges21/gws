import type { Collections, GalleryItem, Post, ServiceArea, Testimonial } from '../schema';
import { img } from './media';
import galleryJson from './gallery.json';
import postsJson from './posts.json';
import areasJson from './service-areas.json';

/** Services listed in the footer ("Our Services"). */
export const services: Collections['services'] = [
  { id: 'pressure-washing', name: 'Pressure Washing' },
  { id: 'power-washing', name: 'Power Washing' },
  { id: 'house-washing', name: 'House Washing', href: '/residential' },
  { id: 'roof-washing', name: 'Roof Washing' },
  { id: 'concrete-cleaning', name: 'Concrete Cleaning' },
  { id: 'deck-washing', name: 'Deck Washing' },
  { id: 'fence-washing', name: 'Fence Washing' },
  { id: 'gutter-cleaning', name: 'Gutter Cleaning' },
  { id: 'soft-washing', name: 'Soft Washing' },
];

/** Every testimonial card found on the original site (verbatim). */
export const testimonials: Testimonial[] = [
  { id: 'tj-long', author: 'T. J. Long', rating: 5, large: false, quote: 'The team from Garrett Webb Solutions did a great job pressure washing my house and porch. Everything looks fresh and clean, and they were easy to work with from start to finish. Showed up on time, did what they said they would, and the price was fair. I’d definitely recommend them to anyone needing the services they offer.' },
  { id: 'kyle-cofer', author: 'Kyle Cofer', rating: 5, large: false, quote: 'I can’t say enough good things about Will and his team. I called last minute before a family function at my house and Will stayed late that night to finish the job so everything would be complete for the party. If you’re in Tupelo or the surrounding area, Garrett-Webb Solutions, should be your only choice for pressure washing needs.' },
  { id: 'william-jones', author: 'William Jones', rating: 5, large: true, quote: 'I just built a white brick house, not painted, white brick. And I got the dreaded red mud up the side even after keeping straw spread around the house. Holt told me not stress it but I didn\'t believe he confidence to be honest. They cleaned my house this week as we are preparing to move in and Holt was right, the guys did an amazing job and it looks perfect. If everyone with red bottoms on their house knew how simple this was, there would be no red bottomed houses. As a contractor, I have a piece of mind now knowing when the mud gets on the house, its truly nothing to stress. For the relief I feel today, id leave 10 stars if I could! Holt, and you team... thank you! ' },
  { id: 'brad-hollinger', author: 'Brad Hollinger', rating: 5, large: false, quote: 'We had a fantastic experience with Will and his exterior washing services. He was able to coordinate his schedule to scope out our job the same day I called him, provided a quote in less than 8 business hours, and confirmed he could get our job done within a few days. On top of providing great service and showing up when he said he would, his work was exceptional quality. I highly recommend for any washing services you may have.' },
  { id: 'foster-golden', author: 'Foster Golden', rating: 5, large: false, quote: 'Webb Solutions washed one of our fleet vehicles and did a spectacular job. Great service, very responsive, and extremely professional. We will definitely be using them from now on!' },
  { id: 'jessi-stevenson', author: 'Jessi Stevenson', rating: 5, large: false, quote: 'Will and his team are top notch! I cannot express how happy we are with the results of a day of their pressure washing services! We live on the water on a heavily wooded lot so we have lots of sap and just moisture from the tree cover causing grime on grime on grime! It was no match for Will and his team! When they finished with one of five outdoor spaces I was blown away...I never knew that deck was actually stained red until Will cleaned it and we\'ve lived here for almost 4 years! I would also like to say that these young men NEVER stopped! This is hard work and I never saw them sit to take a break...they worked constantly to get the job done. Last rave review is on Will\'s prices! He does great work at a VERY fair price! Whatever he charges, I guarantee you that you will be getting your money\'s worth! Since he has worked for us we haven\'t left our outdoor spaces!' },
  { id: 'rob-caldwell', author: 'Rob Caldwell', rating: 5, large: false, quote: 'We recently had Garrett-Webb soft clean the roof and pressure wash the outside of our house. They did an amazing job at a great price and we could not be happier. Great people to work with, outstanding customer service and the results were amazing!! If you need any pressure washing these are the people you need to use.' },
  { id: 'ronald-oswalt', author: 'Ronald Oswalt', rating: 5, large: false, quote: 'Amazing services with great pricing and they serve our community !!!' },
  { id: 'jermaine-becky-jones', author: 'Jermaine & Becky Jones', rating: 5, large: false, quote: 'We highly recommend using Holt for all your pressure washing needs! He definitely does a good job!' },
  { id: 'diane-thomas', author: 'Diane Thomas', rating: 5, large: false, quote: 'We are very pleased ...our sidewalk & driveway looks new!!' },
  { id: 'david-bibeau', author: 'Fr. David Bibeau', rating: 5, large: false, quote: 'Webb Solutions did a wonderful job cleaning our church campus. I strongly recommend this company for all your pressure washing needs.' },
];

export const gallery = galleryJson.map((g) => ({ ...g, caption: 'Garrett-Webb Solutions' })) as GalleryItem[];

export const posts = postsJson as Post[];

export const serviceAreas = areasJson as ServiceArea[];

const BLOG_DESCRIPTION = 'Expert tips on pressure washing, exterior cleaning, and property care for Tupelo, Oxford, and Northeast Mississippi.';
const BLOG_KEYWORDS = 'pressure washing tips, commercial property maintenance, Tupelo pressure washing, Oxford MS cleaning, exterior cleaning blog, Mississippi power washing';

export const categories: Collections['categories'] = [
  { id: 'commercial', slug: 'commercial', name: 'Commercial Property Maintenance', seo: { title: 'Commercial Property Maintenance', description: BLOG_DESCRIPTION, keywords: BLOG_KEYWORDS, noindex: false } },
];

export const authors: Collections['authors'] = [
  {
    id: '67ed3e687cf6cc5057ac01f2',
    name: 'Garrett Webb solutions',
    avatar: img('/site-assets/seo/og-default.png', 'Garrett Webb solutions'),
    seo: { title: 'Garrett Webb solutions', description: BLOG_DESCRIPTION, keywords: BLOG_KEYWORDS, noindex: false },
  },
];

export const BLOG_SEO = { description: BLOG_DESCRIPTION, keywords: BLOG_KEYWORDS };
