import sanitizeHtml from 'sanitize-html';

/**
 * A post body as it's saved: only the HTML the admin's editor makes. Anything else
 * (scripts, styles, event handlers, iframes, pasted markup) is removed, so a body can be
 * shown on the blog as-is.
 */
export function cleanBody(html: string) {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'strong', 'em', 's', 'u', 'code', 'pre', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'hr'],
    allowedAttributes: {
      a: ['href'],
      img: ['src', 'alt', 'width', 'height'],
      ol: ['start'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    // The page title is the post's only h1.
    transformTags: { h1: 'h2' },
    // Empty paragraphs from extra Enter presses.
    exclusiveFilter: (frame) => frame.tag === 'p' && !frame.text.trim() && !frame.mediaChildren.length,
  });
}

/** Minutes to read a cleaned body, at 230 words a minute: at least 1. */
export function readingTime(cleanHtml: string) {
  // Already cleaned, so tags are plain <…> with no surprises: drop them and count words.
  const words = cleanHtml.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}
