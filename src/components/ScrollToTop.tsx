import { useEffect } from "react";
import { useLocation } from "react-router";

// Declarative BrowserRouter does not include data-router ScrollRestoration, so
// reset the window scroll on real page navigations. Search-only changes (for
// example opening an inline review panel) intentionally keep the current scroll.
export function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname, hash]);

  return null;
}
