// Reads every page of a list endpoint.
//
// QA 2026-12-12 (item 4): lists stopped after page 1 whenever the page count was not at `meta.last_page`
// (an attribute created with status 201 never showed up because it landed on page 2). The page count is now
// looked for wherever Laravel and the Tijara API put it; when no page count is sent at all, pages are read
// while they come back full, and a page that repeats the previous one (an API that ignores `page`) stops it.
import { listFromResponse } from '../domain/catalog/adminCatalog.js';

export const MAX_PAGES = 50;

const positive = (value) => {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && number >= 1 ? number : null;
};

const first = (...values) => values.map(positive).find((value) => value !== null) ?? null;

/** The number of pages a list response reports, or null when it says nothing. */
export const lastPageOf = (body) => first(
  body?.meta?.last_page,
  body?.meta?.pagination?.last_page,
  body?.meta?.pagination?.total_pages,
  body?.pagination?.last_page,
  body?.pagination?.total_pages,
  body?.last_page,
  body?.data?.meta?.last_page,
  body?.data?.pagination?.last_page,
  body?.data?.last_page,
);

/** The page size a list response reports, or null. */
export const perPageOf = (body) => first(
  body?.meta?.per_page,
  body?.meta?.pagination?.per_page,
  body?.pagination?.per_page,
  body?.per_page,
  body?.data?.meta?.per_page,
  body?.data?.per_page,
);

const signature = (rows) => JSON.stringify(rows.map((row) => row?.id ?? row));

/**
 * Calls `request({ ...params, page })` for every page and returns all the rows, in order.
 * `listFrom` turns one response body into its rows.
 */
export const readAllPages = async (request, params = {}, { listFrom = listFromResponse, maxPages = MAX_PAGES } = {}) => {
  const firstResponse = await request({ ...params, page: 1 });
  const firstRows = listFrom(firstResponse?.data);
  const rows = [...firstRows];
  const lastPage = lastPageOf(firstResponse?.data);

  if (lastPage !== null) {
    for (let page = 2; page <= Math.min(lastPage, maxPages); page += 1) {
      const next = await request({ ...params, page });
      rows.push(...listFrom(next?.data));
    }
    return rows;
  }

  // No page count: keep going while pages come back full.
  const pageSize = perPageOf(firstResponse?.data) || firstRows.length;
  if (!firstRows.length || firstRows.length < pageSize) return rows;
  let previous = signature(firstRows);
  for (let page = 2; page <= maxPages; page += 1) {
    const next = await request({ ...params, page });
    const nextRows = listFrom(next?.data);
    const current = signature(nextRows);
    if (!nextRows.length || current === previous) break;
    rows.push(...nextRows);
    if (nextRows.length < pageSize) break;
    previous = current;
  }
  return rows;
};
