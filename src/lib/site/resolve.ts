import type { Author, Category, LocalService, Page, PageKey, Post, ServiceArea, SiteContent } from '@/content/schema';
import { pageEntries } from '@/content/schema';
import { allTags, normalizePath, publishedPosts, SERVICE_AREA_PATH_RE } from '@/content/paths';

export type Resolved =
  | { kind: 'page'; key: PageKey; page: Page; path: string }
  | { kind: 'serviceArea'; area: ServiceArea; path: string }
  | { kind: 'localService'; local: LocalService; area: ServiceArea; page: Page; path: string }
  | { kind: 'post'; post: Post; path: string }
  | { kind: 'blogIndex'; posts: Post[]; path: string }
  | { kind: 'category'; category: Category; posts: Post[]; path: string }
  | { kind: 'tag'; tag: string; posts: Post[]; path: string }
  | { kind: 'author'; author: Author; posts: Post[]; path: string }
  | { kind: 'redirect'; to: string };

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** Map a public path (e.g. "/pressure-washing-tupelo-ms") to the content that renders it. Pure function. */
export function resolvePath(content: SiteContent, rawPath: string): Resolved | null {
  const path = normalizePath(rawPath);
  if (path === '/home') return { kind: 'redirect', to: '/' };

  for (const [key, page] of pageEntries(content)) {
    if (normalizePath(page.path) === path) return { kind: 'page', key, page, path };
  }

  const segs = path.split('/').filter(Boolean).map(decode);
  const posts = publishedPosts(content);

  if (segs.length === 1) {
    const m = SERVICE_AREA_PATH_RE.exec(segs[0]);
    if (m) {
      const area = content.collections.serviceAreas.find((a) => a.slug === m[1] && a.published);
      if (area) return { kind: 'serviceArea', area, path };
    }
    const local = content.collections.localServices.find((l) => l.slug === segs[0] && l.published);
    if (local) {
      const area = content.collections.serviceAreas.find((a) => a.id === local.areaId);
      const page = content.pages[local.serviceKey];
      if (area && page) return { kind: 'localService', local, area, page, path };
    }
  }
  if (segs.length === 2 && segs[0] === 'post') {
    const post = posts.find((p) => p.slug === segs[1]);
    if (post) return { kind: 'post', post, path };
  }
  if (path === normalizePath(content.blog.indexPath)) return { kind: 'blogIndex', posts, path };
  if (segs.length === 3 && segs[0] === 'blog') {
    if (segs[1] === 'category') {
      const category = content.collections.categories.find((c) => c.slug === segs[2]);
      if (category) {
        const list = posts.filter((p) => p.categoryId === category.id);
        if (list.length) return { kind: 'category', category, posts: list, path };
      }
    }
    if (segs[1] === 'tag') {
      const wanted = segs[2].toLowerCase();
      const tag = allTags(content).find((t) => t.toLowerCase() === wanted);
      if (tag) return { kind: 'tag', tag, posts: posts.filter((p) => p.tags.some((t) => t.toLowerCase() === wanted)), path };
    }
    if (segs[1] === 'author') {
      const author = content.collections.authors.find((a) => a.id === segs[2]);
      if (author) {
        const list = posts.filter((p) => p.authorId === author.id);
        if (list.length) return { kind: 'author', author, posts: list, path };
      }
    }
  }
  return null;
}

/** Stable key used by the CMS preview bridge to identify what is being edited. */
export function previewPageKey(r: Resolved): string {
  switch (r.kind) {
    case 'page':
      return r.key;
    case 'serviceArea':
      return `serviceArea:${r.area.id}`;
    case 'localService':
      return `localService:${r.local.id}`;
    case 'post':
      return `post:${r.post.id}`;
    case 'category':
      return `category:${r.category.id}`;
    case 'tag':
      return `tag:${r.tag}`;
    case 'author':
      return `author:${r.author.id}`;
    case 'blogIndex':
      return 'blog';
    default:
      return 'redirect';
  }
}
