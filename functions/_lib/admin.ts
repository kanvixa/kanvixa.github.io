// Small helpers shared by the admin endpoints.
export const limitOf = (url: URL, max = 500, fallback = 100): number => {
  const n = Number.parseInt(url.searchParams.get('limit') ?? '', 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
};

/** LIKE pattern for a search box, with % and _ taken literally (ESCAPE '\'). */
export const likeOf = (q: string): string => `%${q.replace(/[\\%_]/g, c => `\\${c}`)}%`;
