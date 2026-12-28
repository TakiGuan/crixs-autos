import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { Script } from 'node:vm';

const demo = process.argv[2] === '--demo';
const mode = demo ? undefined : process.argv[2];
const hosts = { preview: 'preview.crixs.autos', production: 'crixs.autos' };
if (mode) assert.ok(Object.hasOwn(hosts, mode));
const root = new URL(demo ? '../demo-dist/' : '../dist/', import.meta.url);
const files = readdirSync(root, { recursive: true }).map(path => path.replaceAll('\\', '/'))
  .filter(path => path !== '_headers' && statSync(new URL(path, root)).isFile());
const pages = files.filter(path => path.endsWith('.html'));
for (const required of ['index.html', 'experience/index.html', 'about/index.html']) assert.ok(pages.includes(required));
const read = path => readFileSync(new URL(path, root), 'utf8');
for (const page of pages) {
  const html = read(page);
  const base = new URL(page.replace(/index\.html$/, ''), 'https://site.invalid/');
  let scripts = '';
  for (const [, src, inline] of html.matchAll(/<script(?: defer)?(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
    scripts += (src ? read(new URL(src, base).pathname.slice(1)) : inline) + '\n';
  }
  new Script(scripts, { filename: page });
  assert.match(scripts, /function setupLanguage\(/);
  assert.match(scripts, /setupLanguage\(\{[\s\S]*?\p{Script=Han}/u);
  for (const [, link] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    const url = new URL(link, base);
    if (url.origin !== base.origin) continue;
    const path = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
    assert.ok(files.includes(decodeURIComponent(path)), `Missing target in ${page}: ${link}`);
    assert.ok(readFileSync(new URL(path, root)).length, `${page}: ${link}`);
  }
}
const topics = read('experience/experience.js');
const counts = topics.split('const chineseTopics =').map(s => (s.match(/\bquestion:/g) || []).length);
assert.deepEqual(counts, [6, 6], 'Expected six topics per language');
console.log('Checked page scripts, local links and bilingual content markers.');

const stripBeacon = text => text.replace(/<script\b[^>]*\bsrc="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js[^"]*"[^>]*><\/script>/g, '').trimEnd();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

if (mode) {
  for (const path of files) {
    const url = `https://${hosts[mode]}/${path.replace(/index\.html$/, '')}`;
    const expected = readFileSync(new URL(path, root));
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000) });
        assert.equal(response.status, 200, url);
        assert.equal(response.headers.get('x-robots-tag'), mode === 'preview' ? 'noindex, nofollow' : null, url);
        const actual = Buffer.from(await response.arrayBuffer());
        const matches = path.endsWith('.html')
          ? stripBeacon(actual.toString('utf8')) === expected.toString('utf8').trimEnd()
          : actual.equals(expected);
        assert.ok(matches, `Unexpected content at ${url}`);
        break;
      } catch (error) {
        if (attempt >= 4) throw error;
        await sleep(2500);
      }
    }
  }
  console.log(`Verified ${files.length} deployed files on ${hosts[mode]}.`);
}
