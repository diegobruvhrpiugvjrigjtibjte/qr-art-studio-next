// Static checks: every file the pages load exists, and no private data ended up in the site.
import { readFile, access } from "node:fs/promises";

const required = [
  "public/index.html",
  "public/app.js",
  "public/qr.css",
  "public/vs-kit.css",
  "public/vs-kit.js",
  "public/vault-qr.js",
  "public/vendor/argon2.umd.min.js",
  "public/open/index.html",
  "public/open/open.js",
  "public/logo.svg",
  "public/og.png",
  "public/robots.txt",
  "public/sitemap.xml",
];
await Promise.all(required.map((file) => access(file)));

const pages = {
  "public/index.html": ["vs-kit.css", "qr.css", "vs-kit.js", "/vendor/argon2.umd.min.js", "vault-qr.js", "app.js"],
  "public/open/index.html": ["/vs-kit.css", "/qr.css", "/vendor/argon2.umd.min.js", "/vault-qr.js", "open.js"],
};
for (const [page, refs] of Object.entries(pages)) {
  const html = await readFile(page, "utf8");
  const missing = refs.filter((ref) => !html.includes(ref));
  if (missing.length) throw new Error(`${page} does not load: ${missing.join(", ")}`);
}

const own = ["public/index.html", "public/app.js", "public/open/index.html", "public/open/open.js", "public/vault-qr.js"];
const text = (await Promise.all(own.map((file) => readFile(file, "utf8")))).join("\n").toLowerCase();
const forbidden = ["gmail.com", "lacarbonara", "localhost:", "127.0.0.1"];
const found = forbidden.filter((term) => text.includes(term));
if (found.length) throw new Error(`Content that must not be published: ${found.join(", ")}`);

console.log(`Checks passed: ${required.length} files, page references, no private data.`);
