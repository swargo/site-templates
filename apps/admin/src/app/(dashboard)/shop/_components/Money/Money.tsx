import { shopConfig } from '@site-templates/shop/config';
import { fromCents } from '@site-templates/shop/money';
import { Price } from '@swargo/design-system';

/** An amount stored in cents, for the shop's admin tables. */
export function Money({ cents, currency = shopConfig.currency, prefix }: { cents: number; currency?: string; prefix?: string }) {
  return <Price amount={fromCents(cents)} currency={currency} prefix={prefix} size="sm" />;
}
