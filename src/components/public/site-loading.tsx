/**
 * Between two pages of a wedding: the design's own paper and one line being
 * drawn. The colours are left behind by the page before (site-ground.tsx); on
 * the very first visit there is none, and it is ivory.
 */
export function SiteLoading() {
  return (
    <div className="ws-loading">
      <span aria-hidden="true" />
      <p role="status" className="sr-only">
        Opening the wedding site
      </p>
    </div>
  );
}
