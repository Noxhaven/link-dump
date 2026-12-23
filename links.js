(function (root) {
  const STORAGE_KEY = "linkDump_v1";
  const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function domainOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  }

  function normalizeUrl(raw) {
    if (typeof raw !== "string") return "";
    let u = raw.trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    try {
      const parsed = new URL(u);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
      return parsed.href;
    } catch {
      return "";
    }
  }

  function sanitizeId(id) {
    return typeof id === "string" && SAFE_ID.test(id) ? id : newId();
  }

  function sanitizeTitle(title, url) {
    if (typeof title === "string" && title.trim()) return title.trim();
    return domainOf(url) || url;
  }

  function sanitizeCreated(created) {
    const n = typeof created === "number" ? created : Number(created);
    return Number.isFinite(n) && n > 0 ? n : Date.now();
  }

  function sanitizeLink(item) {
    if (!item || typeof item !== "object") return null;
    const url = normalizeUrl(item.url);
    if (!url) return null;
    return {
      id: sanitizeId(item.id),
      url,
      title: sanitizeTitle(item.title, url),
      created: sanitizeCreated(item.created)
    };
  }

  function uniqueByUrl(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      const link = sanitizeLink(item);
      if (!link || seen.has(link.url)) continue;
      seen.add(link.url);
      out.push(link);
    }
    return out;
  }

  function parseStoredLinks(raw) {
    try {
      const data = JSON.parse(raw || "[]");
      if (!Array.isArray(data)) return [];
      return uniqueByUrl(data);
    } catch {
      return [];
    }
  }

  function parseImportPayload(data) {
    let incoming = [];
    if (Array.isArray(data)) incoming = data;
    else if (data && Array.isArray(data.links)) incoming = data.links;
    else throw new Error("Invalid file");
    return uniqueByUrl(incoming);
  }

  const api = {
    STORAGE_KEY,
    newId,
    domainOf,
    normalizeUrl,
    sanitizeLink,
    parseStoredLinks,
    parseImportPayload
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  root.LinkDump = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
