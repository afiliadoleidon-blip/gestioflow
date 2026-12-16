import { useEffect } from "react";

const SITE = "https://gestioflow.app";

function setMeta(selector: string, attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/** Per-page title, description and canonical (Spanish SEO). `path` marks the page as public/indexable. */
export function usePageMeta(title: string, description?: string, path?: string) {
  useEffect(() => {
    document.title = title;
    if (description) {
      setMeta('meta[name="description"]', "name", "description", description);
      setMeta('meta[property="og:description"]', "property", "og:description", description);
    }
    setMeta('meta[property="og:title"]', "property", "og:title", title);
    setMeta('meta[name="robots"]', "name", "robots", path ? "index, follow" : "noindex, nofollow");
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (path) {
      if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
      }
      link.href = `${SITE}${path}`;
      setMeta('meta[property="og:url"]', "property", "og:url", `${SITE}${path}`);
    } else if (link) {
      link.remove();
    }
  }, [title, description, path]);
}
