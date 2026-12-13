import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const read = path => readFileSync(`demo-dist/${path}`, 'utf8');
const page = path => read(`notes/${path}index.html`);
assert.match(read('index.html'), /href="\/notes\/"/);
assert.equal((page('').match(/<article /g) || []).length, 3);
assert.match(page('one-more-signal/'), /href="\/notes\/one-more-signal\/en\/"/);
assert.match(page('one-more-signal/en/'), /href="\/notes\/one-more-signal\/"/);
assert.match(page('one-more-signal/'), /<table>/);
assert.match(page('quiet-check/'), /class="shiki /);
assert.doesNotMatch(page('quiet-check/'), /id="translation"/);
assert.equal((read('notes/feed.xml').match(/<item>/g) || []).length, 3);
assert.match(read('sitemap.xml'), /one-more-signal\/en\//);
for (const file of ['notes/index.html', 'sitemap.xml', 'notes/feed.xml']) {
  assert.doesNotMatch(read(file), /hidden-draft|DRAFT_SENTINEL/);
}
assert.ok(!existsSync('demo-dist/notes/hidden-draft'));
for (const out of ['dist', 'demo-dist']) {
  assert.ok(!readdirSync(out, { recursive: true }).some(path => path.endsWith('.md')));
}
if (!existsSync('dist/notes/index.html')) {
  assert.doesNotMatch(readFileSync('dist/index.html', 'utf8'), /href="\/notes\/"/);
}
console.log('Verified original and translated routes, drafts, feed, highlighting and output isolation.');
