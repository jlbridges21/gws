import { Lato } from 'next/font/google';

/** Lato is used for body copy on the original site (Montserrat and Inter are loaded by the root layout). */
export const lato = Lato({ subsets: ['latin'], weight: ['300', '400', '700'], variable: '--font-lato', display: 'swap' });
