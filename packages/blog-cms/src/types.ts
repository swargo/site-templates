/** What the blog's pages show: posts as the public sees them. */

export interface Author {
  /** In the author page URL: /authors/<slug>. */
  slug: string;
  name: string;
  avatar?: string;
  role?: string;
  bio?: string;
}

export interface Category {
  slug: string;
  name: string;
  description?: string;
}

export interface PostSummary {
  slug: string;
  title: string;
  excerpt?: string;
  /** ISO date. */
  publishedAt: string;
  cover?: { src: string; alt: string };
  category?: Category;
  author?: Author;
  /** Minutes. */
  readingTime: number;
}

export interface Post extends PostSummary {
  /** The body as HTML (already cleaned when it was saved). */
  html: string;
  seoTitle?: string;
  seoDescription?: string;
}
