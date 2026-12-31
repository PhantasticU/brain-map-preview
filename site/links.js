// One policy for external links from publications, datasets and reviews.
// Return null on invalid records so callers can keep the source label visible.
import { esc } from "./labels.js";

export function safeUrl(raw) {
  if (typeof raw !== "string" || !/^https?:\/\/[^/\s]/i.test(raw) || /[\s\\\x00-\x1f\x7f]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    return url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function doiUrl(doi) {
  if (typeof doi !== "string" || !/^10\.\d{4,9}\/[^\s\x00-\x1f\x7f]+$/.test(doi)) return null;
  const parts = doi.split("/");
  if (parts.some(part => part === "." || part === "..")) return null;
  // Preserve separator slashes while escaping literal suffix characters.
  try {
    return "https://doi.org/" + parts.map(encodeURIComponent).join("/");
  } catch {
    return null;
  }
}

export function pubmedUrl(pmid) {
  return /^[1-9]\d*$/.test(String(pmid)) ? "https://pubmed.ncbi.nlm.nih.gov/" + pmid + "/" : null;
}

export function externalLink(raw, label, className = "") {
  const href = safeUrl(raw);
  if (!href) return esc(label);
  const style = className ? ' class="' + esc(className) + '"' : "";
  return '<a' + style + ' href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';
}
