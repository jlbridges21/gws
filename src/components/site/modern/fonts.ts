import { Bricolage_Grotesque } from 'next/font/google';

/** Display face for the modern theme (headlines). Body copy stays Montserrat for brand continuity. */
export const bricolage = Bricolage_Grotesque({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-bricolage', display: 'swap' });
