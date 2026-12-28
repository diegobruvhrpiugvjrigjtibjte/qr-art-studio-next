// Static checks: every file the pages load exists, nothing is loaded from other sites, no private data in the site.
import { readFile, access, readdir } from "node:fs/promises";

const pages = ["index.html", "create/index.html", "protect/index.html", "open/index.html", "board/index.html", "guide/index.html", "privacy/index.html"];
let refs = 0;
for (const page of pages) {
  const html = await readFile(`public/${page}`, "utf8");
  for (const [, url] of html.matchAll(/<(?:script|img)\b[^>]*\bsrc="([^"]+)"/g)) await check(page, url);
  for (const [tag, url] of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"[^>]*>/g)) if (/rel="(stylesheet|icon)"/.test(tag)) await check(page, url);
}
async function check(page, url) {
  if (url.startsWith("data:")) return;
  if (/^(https?:)?\/\//.test(url)) throw new Error(`${page} loads a file from another site: ${url}`);
  const path = new URL(url, `http://x/${page}`).pathname;
  await access(`public${path}`).catch(() => { throw new Error(`${page} loads a missing file: ${path}`); });
  refs++;
}
for (const file of ["_headers", "robots.txt", "sitemap.xml", "og.png", "create/check-worker.js", "vault-worker.js"]) await access(`public/${file}`);

const own = (await readdir("public", { recursive: true })).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.(html|js|css)$/.test(f) && !f.startsWith("vendor/"));
const text = (await Promise.all(own.map((file) => readFile(`public/${file}`, "utf8")))).join("\n").toLowerCase();
const forbidden = ["gmail.com", "lacarbonara", "localhost:", "127.0.0.1"];
const found = forbidden.filter((term) => text.includes(term));
if (found.length) throw new Error(`Content that must not be published: ${found.join(", ")}`);

console.log(`Checks passed: ${pages.length} pages, ${refs} references, ${own.length} own files, no private data.`);
