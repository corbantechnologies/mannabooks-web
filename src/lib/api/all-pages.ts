/** Every row of a list the API gives 200 at a time, for pickers: a choice cut off at the first page looks like it doesn't exist. */
export async function allPages<T>(get: (page: number) => Promise<{ count: number; results: T[] }>): Promise<{ count: number; results: T[] }> {
  const first = await get(1);
  const results = [...first.results];
  const pages = first.results.length ? Math.min(Math.ceil(first.count / first.results.length), 100) : 1;
  for (let at = 2; at <= pages; at += 4) {
    const some = await Promise.all(Array.from({ length: Math.min(4, pages - at + 1) }, (_, i) => get(at + i)));
    for (const p of some) results.push(...p.results);
  }
  return { count: first.count, results };
}
