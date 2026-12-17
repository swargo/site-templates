import Link from 'next/link';
import type { ReactNode } from 'react';
import styles from './links.module.css';

interface BaseLinkProps {
  href: string;
  children: ReactNode;
  /**
   * Render a plain <a> (full page load) instead of Next's Link. Use it for links into
   * another app (e.g. from the landing page to /shop), mailto: and external URLs.
   */
  native?: boolean;
  className?: string;
}

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

function Anchor({ href, native, className, children }: BaseLinkProps) {
  return native ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

/** An inline link in the brand's link color. */
export function TextLink({ className, ...props }: BaseLinkProps) {
  return <Anchor {...props} className={cx(styles.text, className)} />;
}

/** A link that looks like a design-system Button, for calls to action that navigate. */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: BaseLinkProps & { variant?: 'primary' | 'secondary'; size?: 'md' | 'lg' }) {
  return <Anchor {...props} className={cx(styles.button, styles[variant], styles[size], className)} />;
}
