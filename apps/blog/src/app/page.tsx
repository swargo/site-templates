import { PostList } from '@/components/PostList';
import { site } from '@/site.config';

export const revalidate = 300;

export default function HomePage() {
  return <PostList title={site.name} description={site.description} page={1} getHref={(n) => (n === 1 ? '/' : `/page/${n}`)} />;
}
