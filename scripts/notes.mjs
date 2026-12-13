import MarkdownIt from 'markdown-it';
const escape = new MarkdownIt().utils.escapeHtml;
const categories = { Manufacturing: '制造', Engineering: '工程', Personal: '随想' };
const bilingual = (en, zh) => `<span class="en">${en}</span><span class="zh">${zh}</span>`;
const language = v => v.lang === 'zh' ? '中文' : 'EN';

export function layout({ path, title, content, head, demo, origin }) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} — Crixs</title>
<link rel="canonical" href="${origin}${path}">
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/experience/experience.css"><link rel="stylesheet" href="/notes.css">
<link rel="alternate" type="application/rss+xml" title="Crixs Notes" href="/notes/feed.xml">
${head}
<script defer src="/language.js"></script><script defer src="/notes.js"></script>
</head><body>
<header><a class="logo" href="/">Crixs.</a><nav><a href="/">Home</a><a href="/experience/">Experience</a><a href="/notes/" aria-current="page">Notes</a><a href="/about/">About</a></nav></header>
<main>${demo ? `<small class="sample">${bilingual('Sample content', '示例内容')}</small>` : ''}${content}</main>
<footer><span>Start with evidence. Trace the path. Verify the outcome.</span><a href="/notes/feed.xml">RSS ↗</a></footer>
</body></html>`;
}

function meta({ date, category }, v) {
  return `<div class="meta"><time>${date}</time> · ${bilingual(category, categories[category])} · ${bilingual(`${v.minutes} min read`, `${v.minutes} 分钟`)} · ${language(v)}</div>`;
}
function tags(note) {
  return `<div class="tags">${note.tags.map(t => `<a href="/notes/?tag=${encodeURIComponent(t)}">#${escape(t)}</a>`).join(' ')}</div>`;
}
function versions(note, render) {
  if (note.versions.length === 1) return render(note.versions[0]);
  return note.versions.map(v => `<div class="${v.lang}">${render(v)}</div>`).join('');
}
export function listing(notes) {
  const filters = [...new Set(notes.map(n => n.category))];
  return `<h1>${bilingual('Notes<em>.</em>', '随笔<em>。</em>')}</h1>
  <p class="intro">${bilingual('On factories, software, and everything in between.', '写写工厂、软件，还有工作之外的事。')}</p>
  <div class="filters" role="group" aria-label="Topics"><button data-category="" aria-pressed="true">${bilingual('All', '全部')}</button>
  ${filters.map(c => `<button data-category="${c}" aria-pressed="false">${bilingual(c, categories[c])}</button>`).join('')}<button id="tag" hidden></button></div>
  ${notes.map(note => `<article class="entry" data-category="${note.category}">${versions(note, v => `${meta(note, v)}<h2 lang="${v.lang}"><a href="${v.path}">${escape(v.title)}</a></h2><p lang="${v.lang}">${escape(v.summary)}</p>`)}${tags(note)}</article>`).join('')}`;
}
export function article(v, note, body, older, newer) {
  const other = note.versions.find(item => item !== v);
  const adjacent = n => n ? versions(n, item => `<a lang="${item.lang}" href="${item.path}">${escape(item.title)}</a>`) : '';
  return `<article class="post"><div class="back"><a href="/notes/">← ${bilingual('All notes', '全部随笔')}</a>
    ${other ? `<a id="translation" lang="${other.lang}" href="${other.path}">${language(other)} ↗</a>` : ''}</div>
    <h1 lang="${v.lang}">${escape(v.title)}</h1>${meta(note, v)}${tags(note)}
    <div class="prose" lang="${v.lang}">${body}</div>
    <div class="adjacent"><div>${older ? bilingual('← Older', '← 上一篇') : ''}${adjacent(older)}</div>
    <div>${newer ? bilingual('Newer →', '下一篇 →') : ''}${adjacent(newer)}</div></div></article>`;
}
