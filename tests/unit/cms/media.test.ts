import { describe, expect, it } from 'vitest';
import { isSafeSvg, sniffMedia, slugifyFilename } from '@/lib/cms/media';

describe('media safety', () => {
  it('sniffs by content', () => {
    expect(sniffMedia(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))?.kind).toBe('svg');
    expect(sniffMedia(new TextEncoder().encode('<html></html>'))).toBeNull();
    expect(sniffMedia(new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]))?.mime).toBe('video/mp4');
  });
  it('rejects dangerous SVGs', () => {
    expect(isSafeSvg('<svg><path d="M0 0"/></svg>')).toBe(true);
    expect(isSafeSvg('<svg><script>alert(1)</script></svg>')).toBe(false);
    expect(isSafeSvg('<svg onload="alert(1)"></svg>')).toBe(false);
    expect(isSafeSvg('<svg><a href="javascript:alert(1)"></a></svg>')).toBe(false);
    expect(isSafeSvg('<svg><image href="https://tracker.example/x.png"/></svg>')).toBe(false);
    expect(isSafeSvg('<svg><foreignObject></foreignObject></svg>')).toBe(false);
    expect(isSafeSvg('<svg><use href="#icon"/></svg>')).toBe(true);
  });
  it('slugifies filenames', () => {
    expect(slugifyFilename('My Photo (1).JPG')).toBe('my-photo-1');
    expect(slugifyFilename('???.png')).toBe('file');
  });
});
