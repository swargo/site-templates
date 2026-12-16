export interface Author {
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
  /** The body as HTML. Adapters convert the CMS's rich text (blocks, Markdown, Portable Text…) to HTML. */
  html: string;
}

/**
 * The only thing the pages know about the CMS. Implement it for the client's CMS in
 * src/lib/cms/<name>.ts and select it in src/lib/cms/index.ts.
 */
export interface CmsAdapter {
  listPosts(options: { page: number; perPage: number; category?: string }): Promise<{ posts: PostSummary[]; total: number }>;
  getPost(slug: string): Promise<Post | undefined>;
  listCategories(): Promise<Category[]>;
}
