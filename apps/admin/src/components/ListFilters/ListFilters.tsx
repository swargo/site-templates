import { Button, Chip, Input, Stack } from '@swargo/design-system';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { listHref } from '@/lib/list-href';
import list from './ListFilters.module.css';

interface Props<F extends string> {
  /** The list's address, like /blog/posts. */
  path: string;
  q: string;
  filters: { value: F; label: string }[];
  filter: F;
  /** The filter shown when the address has none: its link leaves `filter` out. */
  defaultFilter: F;
  placeholder: string;
  /** The search box's name for screen readers, like "Search posts". */
  searchLabel: string;
}

/** A list's search box, and its filters as chips (the current one highlighted). */
export function ListFilters<F extends string>({ path, q, filters, filter, defaultFilter, placeholder, searchLabel }: Props<F>) {
  return (
    <>
      <form method="get">
        {filter !== defaultFilter && <input type="hidden" name="filter" value={filter} />}
        <SearchRow>
          <Input name="q" type="search" defaultValue={q} placeholder={placeholder} aria-label={searchLabel} />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </SearchRow>
      </form>
      <Stack as="ul" direction="row" gap={2} wrap aria-label="Show">
        {filters.map((f) => (
          <li key={f.value}>
            <Chip href={listHref(path, { q, filter: f.value === defaultFilter ? undefined : f.value })} linkAs={Link} current={f.value === filter}>
              {f.label}
            </Chip>
          </li>
        ))}
      </Stack>
    </>
  );
}

/** A list page's search row: the search box, then any filter, then its Search button. */
export function SearchRow({ children }: { children: ReactNode }) {
  return <div className={list.filters}>{children}</div>;
}
