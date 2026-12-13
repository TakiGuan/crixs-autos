function setupLanguage(labels, render) {
  const root = document.documentElement;
  const toggle = document.createElement('button');
  toggle.id = 'language';
  document.querySelector('nav').append(toggle);
  const translations = [];
  for (const [selector, chinese] of Object.entries({
    'nav a[href="/"]': '首页', 'nav a[href="/experience/"]': '我的工作', 'nav a[href="/notes/"]': '随笔', 'nav a[href="/about/"]': '关于我',
    'footer > span': '从事实出发，追踪过程，验证结果。', ...labels
  })) {
    const element = document.querySelector(selector);
    if (!element) continue;
    const node = element.getAttributeNode('aria-label') || element.firstChild;
    translations.push([node, node.nodeValue, chinese]);
  }
  function apply(zh) {
    root.lang = zh ? 'zh-CN' : 'en';
    toggle.lang = zh ? 'en' : 'zh-CN';
    toggle.textContent = zh ? 'EN' : '中文';
    toggle.setAttribute('aria-label', zh ? 'Switch to English' : '切换到中文');
    for (const [node, english, chinese] of translations) node.nodeValue = zh ? chinese : english;
    render(zh);
  }
  function restore() {
    let lang;
    try { lang = localStorage.getItem('language'); } catch { /* Storage may be disabled. */ }
    apply((lang || root.lang) === 'zh-CN');
  }
  toggle.onclick = () => {
    apply(root.lang === 'en');
    try { localStorage.setItem('language', root.lang); } catch { /* Keep this page interactive. */ }
  };
  restore();
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
}
