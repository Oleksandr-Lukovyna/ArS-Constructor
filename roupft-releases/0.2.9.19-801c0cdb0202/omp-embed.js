/**
 * ArS: mount the bibliographic atlas only on OMP category path regtrp.
 * Include from OMP Custom Header Plugin:
 * <script defer src="/public/roupft/omp-embed.js"></script>
 * The iframe loads the standalone app; this file does not modify OMP core.
 */
(() => {
  const appURL = new URL('./index.html', document.currentScript.src).href;
  const path = window.location.pathname.replace(/\/+$/, '');
  if (!/\/catalog\/category\/regtrp$/.test(path)) return;

  const mount = () => {
    if (document.getElementById('ars-roupft-atlas')) return;
    const target =
      document.querySelector('.page_catalog_category .description') ||
      document.querySelector('.page_catalog_category');
    if (!target) {
      console.error('ArS Atlas: OMP category container not found');
      return;
    }

    const frame = document.createElement('iframe');
    frame.id = 'ars-roupft-atlas';
    frame.src = appURL;
    frame.allowFullscreen = true;
    frame.setAttribute('allow', 'fullscreen');
    frame.title = 'Інтерактивний бібліографічний граф — Archivum Sententiarum';
    frame.loading = 'lazy';
    frame.style.cssText = 'display:block;width:100%;height:clamp(480px,85vh,900px);border:0;max-width:100%;';
    const link = document.createElement('a');
    link.href = appURL; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.textContent = 'Відкрити конструктор в окремій вкладці';
    target.append(link,frame);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
