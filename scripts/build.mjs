import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';
import MarkdownIt from 'markdown-it';
import { createHighlighter } from 'shiki';
import { layout, listing, article } from './notes.mjs';

import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const preview = process.argv[2] === '--preview';
const localDemo = process.argv[2] === '--demo';
const demo = localDemo || (preview && !existsSync('content/notes'));
const source = demo ? 'tests/notes' : 'content/notes';
const output = localDemo ? 'demo-dist' : 'dist';
const origin = preview ? 'https://preview.crixs.autos' : 'https://crixs.autos';
const notes = [];
const text = value => typeof value === 'string' && value.trim().length > 0;
const read = path => readFileSync(path, 'utf8');
function write(path, content) {
  mkdirSync(`${output}${path.slice(0, path.lastIndexOf('/') + 1)}`, { recursive: true });
  writeFileSync(output + path, content);
}

function load(file) {
  const match = read(file).replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  assert.ok(match, `Missing front matter: ${file}`);
  const data = parse(match[1], { maxAliasCount: 0 });
  if (data?.draft === true) return null;
  assert.ok(data?.draft === false, `Set draft explicitly in ${file}`);
  assert.ok([data.title, data.summary, match[2]].every(text) && ['zh','en'].includes(data.lang), file);
  const units = match[2].match(/\p{Script=Han}|[\p{Script=Latin}\d]+/gu) || [];
  return { ...data, body: match[2], minutes: Math.max(1, Math.ceil(units.length / (data.lang === 'zh' ? 350 : 220))) };
}

for (const dir of existsSync(source) ? readdirSync(source, { withFileTypes: true }) : []) {
  if (!dir.isDirectory()) continue;
  const slug = dir.name;
  assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  const folder = `${source}/${slug}`;
  const original = load(`${folder}/index.md`);
  if (!original) continue;
  const { date, tags, category, lang } = original;
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(new Date(date).toISOString().slice(0, 10), date);
  assert.ok(Array.isArray(tags) && tags.every(text), `Invalid tags: ${slug}`);
  assert.ok(['Manufacturing','Engineering','Personal'].includes(category), slug);
  const path = `/notes/${slug}/`;
  const versions = [{ ...original, path }];
  const other = lang === 'en' ? 'zh' : 'en';
  const translation = `${folder}/${other}.md`;
  if (existsSync(translation)) {
    const translated = load(translation);
    if (translated) {
      assert.equal(translated.lang, other);
      versions.push({ ...translated, path: `${path}${other}/` });
    }
  }
  notes.push({ folder, date, category, tags, versions });
}
notes.sort((a, b) => b.date.localeCompare(a.date));

// Both output directories are disposable; never copy the Markdown tree into them.
rmSync(output, { recursive: true, force: true });
cpSync('site', output, { recursive: true });
const pages = ['/', '/experience/', '/about/'];
if (preview) {
  for (const path of pages) {
    const file = path + 'index.html';
    write(file, read(output + file).replaceAll('https://crixs.autos/', origin + '/'));
  }
}
if (notes.length) {
  const theme = 'github-dark';
  const highlighter = await createHighlighter({ themes: [theme], langs: ['javascript','typescript','python','json','bash','sql','yaml'] });
  const md = new MarkdownIt({ html: false, highlight(code, lang) {
    return highlighter.getLoadedLanguages().includes(lang) ? highlighter.codeToHtml(code, { lang, theme }) : '';
  }});
  const escape = md.utils.escapeHtml;
  for (const path of pages) {
    const html = read(`${output}${path}index.html`);
    const about = /<a [^>]*href="\/about\/"/;
    assert.match(html, about);
    write(path + 'index.html', html.replace(about, '<a href="/notes/">Notes</a>$&'));
  }
  cpSync('templates/notes.css', `${output}/notes.css`);
  cpSync('templates/notes.js', `${output}/notes.js`);
  function page(path, title, content, head = '') {
    pages.push(path);
    write(path + 'index.html', layout({ path, title, content, head, demo, origin }));
  }
  page('/notes/', 'Notes', listing(notes));
  for (const [i, note] of notes.entries()) {
    const alternates = note.versions.map(v => `<link rel="alternate" hreflang="${v.lang}" href="${origin}${v.path}">`).join('\n');
    for (const version of note.versions) {
      // Only copy raster images explicitly referenced by this published version.
      md.renderer.rules.image = (tokens, index, options, env, renderer) => {
        const token = tokens[index];
        const src = token.attrGet('src');
        assert.match(src, /^images\/[\w-]+\.(png|webp|jpe?g|avif)$/i);
        const target = note.versions[0].path + src;
        cpSync(`${note.folder}/${src}`, output + target);
        token.attrSet('src', target);
        token.attrSet('alt', token.content);
        return renderer.renderToken(tokens, index, options);
      };
      const body = article(version, note, md.render(version.body), notes[i+1], notes[i-1]);
      page(version.path, version.title, body, `${alternates}\n<meta name="description" content="${escape(version.summary)}">`);
    }
  }
  highlighter.dispose();
  const items = notes.map(({ date, versions: [v] }) => {
    const link = origin + v.path;
    return `<item><title>${escape(v.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${new Date(date).toUTCString()}</pubDate><description>${escape(v.summary)}</description></item>`;
  });
  write('/notes/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Crixs Notes</title><link>${origin}/notes/</link><description>Notes by Crixs</description>${items.join('\n')}</channel></rss>`);
}
write('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(path => `<url><loc>${origin}${path}</loc></url>`).join('\n')}</urlset>`);
console.log(`${output}: ${notes.length} notes, ${pages.length} pages`);
