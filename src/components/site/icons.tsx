/** Small inline icons (no icon-font dependency). */
type P = { className?: string };

export function PhoneIcon({ className }: P) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
      <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2Z" />
      <path d="M15 3.5a6 6 0 0 1 5.5 5.5M15 6.5a3 3 0 0 1 2.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ChevronDown({ className }: P) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function ChevronSide({ dir, className }: P & { dir: 'left' | 'right' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dir === 'left' ? <path d="m14 6-6 6 6 6" /> : <path d="m10 6 6 6-6 6" />}
    </svg>
  );
}

export function FacebookIcon({ className }: P) {
  return (
    <svg className={className} viewBox="0 0 22 22" aria-hidden="true">
      <path fill="#475467" d="M22 11C22 4.925 17.075 0 11 0S0 4.925 0 11c0 5.49 4.023 10.041 9.281 10.866v-7.687H6.488V11h2.793V8.577c0-2.757 1.642-4.28 4.155-4.28 1.203 0 2.462.215 2.462.215v2.707h-1.387c-1.366 0-1.792.848-1.792 1.719V11h3.05l-.487 3.18h-2.563v7.686C17.977 21.041 22 16.49 22 11Z" />
    </svg>
  );
}

export function InstagramIcon({ className }: P) {
  return (
    <svg className={className} viewBox="0 0 22 22" aria-hidden="true" fill="#475467">
      <path d="M11 1.98c2.94 0 3.29.01 4.44.07 1.08.04 1.66.22 2.04.37.51.2.88.44 1.26.82.39.39.63.75.82 1.27.15.38.33.97.38 2.04.05 1.16.06 1.5.06 4.44 0 2.94-.01 3.29-.06 4.44-.05 1.08-.23 1.66-.38 2.04-.2.51-.44.88-.82 1.26-.39.39-.75.63-1.26.82-.39.15-.97.33-2.04.38-1.16.05-1.5.06-4.44.06-2.94 0-3.29-.01-4.44-.06-1.08-.05-1.66-.23-2.04-.38-.51-.2-.88-.44-1.27-.82a3.4 3.4 0 0 1-.82-1.26c-.15-.39-.33-.97-.37-2.04C1.99 14.28 1.98 13.93 1.98 11c0-2.94.01-3.29.07-4.44.04-1.08.22-1.66.37-2.04.2-.51.44-.88.82-1.27.39-.38.75-.62 1.27-.82.38-.15.97-.33 2.04-.37C7.71 1.99 8.06 1.98 11 1.98ZM11 0C8.01 0 7.64.01 6.47.06 5.3.12 4.49.31 3.8.58c-.73.28-1.34.66-1.95 1.27C1.23 2.46.86 3.07.58 3.79.31 4.49.12 5.29.06 6.46.01 7.64 0 8.01 0 11c0 2.99.01 3.36.06 4.53.06 1.17.25 1.98.52 2.67.28.73.66 1.34 1.27 1.95.61.61 1.22.99 1.95 1.27.7.27 1.5.46 2.67.51 1.17.05 1.55.07 4.53.07 2.99 0 3.36-.01 4.53-.07 1.17-.05 1.98-.24 2.67-.51.72-.28 1.34-.66 1.95-1.27.61-.61.99-1.22 1.27-1.95.27-.7.46-1.5.51-2.67.05-1.17.07-1.54.07-4.53s-.01-3.36-.07-4.53c-.05-1.17-.24-1.97-.51-2.67-.27-.73-.65-1.34-1.26-1.95A5.37 5.37 0 0 0 18.2.58c-.7-.27-1.5-.46-2.67-.51C14.36.01 13.99 0 11 0Z" />
      <path d="M11 5.35a5.65 5.65 0 1 0 0 11.3 5.65 5.65 0 0 0 0-11.3Zm0 9.32a3.67 3.67 0 1 1 0-7.33 3.67 3.67 0 0 1 0 7.33ZM18.19 5.13a1.32 1.32 0 1 1-2.64 0 1.32 1.32 0 0 1 2.64 0Z" />
    </svg>
  );
}

export function PersonIcon() {
  return (
    <svg viewBox="0 0 8 8" fill="#2d3748" height="20" width="20" aria-hidden="true">
      <path d="M4 0c-1.1 0-2 1.12-2 2.5s.9 2.5 2 2.5 2-1.12 2-2.5-.9-2.5-2-2.5zm-2.09 5c-1.06.05-1.91.92-1.91 2v1h8v-1c0-1.08-.84-1.95-1.91-2-.54.61-1.28 1-2.09 1-.81 0-1.55-.39-2.09-1z" />
    </svg>
  );
}

/** Solid feature glyphs (approximations of the Font Awesome icons used on the original site). */
export function FeatureGlyph({ name }: { name: 'hand-sparkles' | 'map-marker' | 'globe' | 'truck-fast' }) {
  switch (name) {
    case 'map-marker':
      return (
        <svg viewBox="0 0 384 512" fill="currentColor" aria-hidden="true" style={{ width: 26, height: 34 }}>
          <path d="M172.3 501.7C27 291 0 269.4 0 192 0 86 86 0 192 0s192 86 192 192c0 77.4-27 99-172.3 309.7a24 24 0 0 1-39.4 0ZM192 272a80 80 0 1 0 0-160 80 80 0 0 0 0 160Z" />
        </svg>
      );
    case 'globe':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ width: 34, height: 34 }}>
          <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1 17.9A8 8 0 0 1 4.1 10.6L6 12.5v1a2 2 0 0 0 2 2v1.4c0 .6.4 1 1 1 .6 0 1 .4 1 1v1Zm6.9-2.5a2 2 0 0 0-1.9-1.4h-1v-3c0-.6-.4-1-1-1H8V10h2c.6 0 1-.4 1-1V7h2a2 2 0 0 0 2-2v-.4a8 8 0 0 1 2.9 12.8Z" />
        </svg>
      );
    case 'truck-fast':
      return (
        <svg viewBox="0 0 640 512" fill="currentColor" aria-hidden="true" style={{ width: 42, height: 34 }}>
          <path d="M112 0C85.5 0 64 21.5 64 48v48H16c-8.8 0-16 7.2-16 16s7.2 16 16 16h256c8.8 0 16 7.2 16 16s-7.2 16-16 16H48c-8.8 0-16 7.2-16 16s7.2 16 16 16h208c8.8 0 16 7.2 16 16s-7.2 16-16 16H16c-8.8 0-16 7.2-16 16s7.2 16 16 16h208c8.8 0 16 7.2 16 16s-7.2 16-16 16H64v128a80 80 0 0 0 160 0h128a80 80 0 0 0 160 0h32c17.7 0 32-14.3 32-32s-14.3-32-32-32V237.3c0-17-6.7-33.3-18.7-45.3L512 114.7c-12-12-28.3-18.7-45.3-18.7H416V48c0-26.5-21.5-48-48-48H112Zm464 237.3V256H416V160h50.7L576 237.3ZM144 432a32 32 0 1 1 0 0Zm288-48a48 48 0 1 1 0 96 48 48 0 0 1 0-96Z" />
        </svg>
      );
    case 'hand-sparkles':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ width: 42, height: 38 }}>
          <path d="M10 2a1.5 1.5 0 0 1 1.5 1.5V10h.5V2.5a1.5 1.5 0 0 1 3 0V10h.5V4.5a1.5 1.5 0 0 1 3 0V14c0 4-3 7-7 7h-.6a6 6 0 0 1-4.9-2.6l-2.7-4a1.5 1.5 0 0 1 2.4-1.8L7 14V3.5A1.5 1.5 0 0 1 8.5 2H10Z" />
          <path d="M3 4l.6 1.4L5 6l-1.4.6L3 8l-.6-1.4L1 6l1.4-.6L3 4Zm18 13 .6 1.4 1.4.6-1.4.6L21 21l-.6-1.4L19 19l1.4-.6L21 17Z" />
        </svg>
      );
  }
}
