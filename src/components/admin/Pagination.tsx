import Link from "next/link";

/** Server-rendered prev/next links that keep the other query params. */
export function Pagination({
  basePath,
  page,
  pageCount,
  params,
}: {
  basePath: string;
  page: number;
  pageCount: number;
  params: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };
  const linkClass = "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-100";
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between">
      {page > 1 ? <Link className={linkClass} href={href(page - 1)}>Previous</Link> : <span />}
      <span className="text-sm text-gray-700">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? <Link className={linkClass} href={href(page + 1)}>Next</Link> : <span />}
    </nav>
  );
}
