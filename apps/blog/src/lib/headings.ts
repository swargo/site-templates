import type { TableOfContentsItem } from '@swargo/design-system';

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Gives every h2/h3 in a post body an id, and returns them for TableOfContents. */
export function withHeadingIds(html: string) {
  const toc: TableOfContentsItem[] = [];
  const used = new Set<string>();
  const out = html.replace(/<h([23])(\s[^>]*)?>([\s\S]*?)<\/h\1>/g, (match, level: string, attrs = '', inner: string) => {
    const existing = /\sid="([^"]+)"/.exec(attrs)?.[1];
    let id = existing ?? (slugify(inner) || 'section');
    if (!existing) {
      for (let n = 2; used.has(id); n++) id = `${slugify(inner)}-${n}`;
    }
    used.add(id);
    toc.push({ id, label: inner.replace(/<[^>]+>/g, ''), level: Number(level) as 2 | 3 });
    return existing ? match : `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, toc };
}
