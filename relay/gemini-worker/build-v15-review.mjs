// Build ONLY the public client of the isolated, password-protected V15 reviewer.
// Never copy the repository root, local configuration, tests, relay or staff data.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, lstatSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const output = join(here, 'review-dist');
const reviewHost = 'https://elka-gemini-v15.talia-kasissieh.workers.dev';
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.svg']);
const include = (dir, filename) => {
  const ext = extname(filename).toLowerCase();
  if (dir === 'js') return ext === '.js';
  if (dir === 'css') return ext === '.css';
  if (dir === 'tex') return imageExtensions.has(ext) || filename === 'maps.json';
  return false;
};
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
function copyTree(base, relative = '') {
  const src = join(root, base, relative);
  for (const item of readdirSync(src, { withFileTypes: true })) {
    if (item.name.startsWith('.') || item.isSymbolicLink()) continue;
    const child = join(relative, item.name);
    const dest = join(output, base, child);
    if (item.isDirectory()) copyTree(base, child);
    else if (item.isFile() && include(base, item.name)) {
      mkdirSync(dirname(dest), { recursive: true });
      cpSync(join(src, item.name), dest);
    }
  }
}
for (const dir of ['js', 'css', 'tex']) copyTree(dir);
for (const item of readdirSync(root, { withFileTypes: true })) {
  if (item.isFile() && !item.name.startsWith('.') && (item.name === 'index.html' || imageExtensions.has(extname(item.name).toLowerCase()))) cpSync(join(root, item.name), join(output, item.name));
}
// The shipped script contains only a public origin, not a token or secret.
writeFileSync(join(output,'js/ai-config.js'), `(() => {
  window.ELKA = window.ELKA || {};
  const origin = ${JSON.stringify(reviewHost)};
  window.ELKA.AI_CONFIG = Object.freeze({relay: window.location.origin === origin ? origin : '', provider:'workers-ai', publicSessions:true, isolated:true, sameOriginReview:true});
})();\n`);
const html = readFileSync(join(output, 'index.html'), 'utf8').replace('<body>','<body><form method="post" action="/review/logout" style="position:fixed;right:.5rem;top:.5rem;z-index:2147483647;padding:.25rem;text-align:right;background:white;border:1px solid #aaa;border-radius:.25rem"><button type="submit">Sign out of private review / تسجيل الخروج</button></form>');
writeFileSync(join(output,'index.html'),html);
for (const [, path] of html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) {
  if (!lstatSync(join(output,path)).isFile()) throw new Error('Missing review asset: ' + path);
}
writeFileSync(join(output,'_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n  Referrer-Policy: same-origin\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n/js/ai-config.js\n  Cache-Control: no-store\n');
console.log('V15 review assets built. Deploy only after isolated Worker password gate is verified.');
