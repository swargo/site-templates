export interface Author {
  /** Used in the author page URL: /authors/<slug>. */
  slug: string;
  name: string;
  avatar?: string;
  role?: string;
  bio?: string;
}

export interface Category {
  slug: string;
  name: string;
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
  readingTime?: number;
}

export interface Post extends PostSummary {
  /** The body as HTML. */
  html: string;
}

/** The only thing the pages know about where posts come from (selected in index.ts). */
export interface CmsAdapter {
  listPosts(options: { page: number; perPage: number; category?: string; author?: string }): Promise<{ posts: PostSummary[]; total: number }>;
  getPost(slug: string): Promise<Post | undefined>;
  listCategories(): Promise<Category[]>;
  listAuthors(): Promise<Author[]>;
  getAuthor(slug: string): Promise<Author | undefined>;
}
