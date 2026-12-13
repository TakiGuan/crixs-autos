const translation = document.querySelector('#translation');
setupLanguage({ '.filters': '分类' }, () => {});
if (translation) {
  document.querySelector('#language').addEventListener('click', () => {
    if (document.documentElement.lang.startsWith(translation.lang)) location.assign(translation.href);
  });
}
const filters = document.querySelectorAll('button[data-category]');
if (filters.length) {
  const tag = document.querySelector('#tag');
  const entries = [...document.querySelectorAll('.entry')];
  const query = new URLSearchParams(location.search).get('tag');
  const matches = entries.filter(entry => [...entry.querySelectorAll('.tags a')].some(a => a.textContent === '#' + query));
  for (const button of filters) button.onclick = () => {
    tag.hidden = true;
    history.replaceState(null, '', location.pathname);
    for (const item of filters) item.setAttribute('aria-pressed', item === button);
    const category = button.dataset.category;
    for (const entry of entries) entry.hidden = Boolean(category && entry.dataset.category !== category);
  };
  if (query && matches.length) {
    tag.hidden = false;
    tag.textContent = `#${query} ×`;
    tag.onclick = () => filters[0].click();
    filters[0].setAttribute('aria-pressed', 'false');
    for (const entry of entries) entry.hidden = !matches.includes(entry);
  }
}
