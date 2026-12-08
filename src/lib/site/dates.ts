const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2025-04-02" -> "April 02, 2025" (the original site's format; dates are calendar dates, no timezone shift). */
export function formatPostDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${MONTHS[Number(m) - 1]} ${d}, ${y}`;
}

/** "2025-04-02" -> "02/04/2025" (the blog listing's "Published on" format). */
export function formatPublishedOn(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
