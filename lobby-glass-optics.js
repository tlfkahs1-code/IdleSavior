/* Optional desktop lobby refraction. Owns presentation nodes only; all game
   state, canvas rendering, navigation and background playback stay unchanged. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  function mount() {
    const frame = document.querySelector('.game-window.illustration-shell');
    if (!frame || frame.hasAttribute('data-glass-optics')) return;
    const quality = document.getElementById('lobby-background-quality');
    const surfaces = [
      frame.querySelector('.lobby-battle-card'),
      frame.querySelector('.lobby-reward-card'),
      frame.querySelector('.lobby-mission-card'),
      frame.querySelector('nav.bottom-navigation')
    ].filter(Boolean);
    const desktopChromium = /(?:Chrome|Chromium|Edg)\//.test(navigator.userAgent) &&
      !/(?:Android|Mobile|iPhone|iPad|iPod)/i.test(navigator.userAgent);
    const capable = desktopChromium && surfaces.length === 4 &&
      typeof ResizeObserver === 'function' &&
      typeof CSS !== 'undefined' && CSS.supports('backdrop-filter', 'url(#lobby-optic-probe)');
    frame.dataset.glassOptics = 'fallback';
    if (!capable) return;

    const contrast = matchMedia('(prefers-contrast: more)');
    const transparency = matchMedia('(prefers-reduced-transparency: reduce)');
    const ns = 'http://www.w3.org/2000/svg';
    const documentUrl = new URL(location.href);
    documentUrl.hash = '';
    const defsHost = document.createElementNS(ns, 'svg');
    defsHost.setAttribute('aria-hidden', 'true');
    defsHost.setAttribute('focusable', 'false');
    defsHost.setAttribute('width', '0');
    defsHost.setAttribute('height', '0');
    // Keep definitions outside the game frame and its backdrop/compositing
    // boundaries. display:none can prevent reference filters from resolving.
    defsHost.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    const defs = document.createElementNS(ns, 'defs');
    defsHost.append(defs);
    document.body.append(defsHost);

    function svg(tag, attributes) {
      const node = document.createElementNS(ns, tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
      return node;
    }
    const items = surfaces.map((node, index) => {
      const id = 'lobby-optical-rim-' + index;
      const filter = svg('filter', {
        id, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse',
        x: 0, y: 0, 'color-interpolation-filters': 'sRGB'
      });
      const image = svg('feImage', { x: 0, y: 0, result: 'rimNormal', preserveAspectRatio: 'none' });
      filter.append(image, svg('feDisplacementMap', {
        in: 'SourceGraphic', in2: 'rimNormal', scale: 14,
        xChannelSelector: 'R', yChannelSelector: 'G', result: 'refracted'
      }), svg('feGaussianBlur', { in: 'refracted', stdDeviation: 4.5 }));
      defs.append(filter);
      return { node, id, filter, image, key: '' };
    });
    let queued = false;
    let suspended = false;
    let failed = false;

    function eligible() {
      return !failed && !suspended && !document.hidden &&
        frame.dataset.screen === 'lobby' && quality?.value === 'high' &&
        innerWidth >= 1000 && innerHeight >= 600 &&
        !contrast.matches && !transparency.matches;
    }
    function fallback() {
      for (const item of items) {
        item.node.classList.remove('lobby-glass-lens');
        item.node.style.removeProperty('--lobby-lens-filter');
      }
      if (frame.dataset.glassOptics !== 'fallback') frame.dataset.glassOptics = 'fallback';
    }
    function distance(x, y, width, height, radius) {
      const dx = Math.abs(x - width / 2) - (width / 2 - radius);
      const dy = Math.abs(y - height / 2) - (height / 2 - radius);
      return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
    }
    function updateMap(item) {
      const box = item.node.getBoundingClientRect();
      const width = Math.round(box.width), height = Math.round(box.height);
      if (width < 2 || height < 2) return false;
      const radius = Math.min(parseFloat(getComputedStyle(item.node).borderTopLeftRadius) || 20, width / 2, height / 2);
      const key = width + '/' + height + '/' + radius;
      if (key === item.key) return true;
      const ratio = Math.min(1, 768 / width, 384 / height);
      const cw = Math.max(1, Math.ceil(width * ratio)), ch = Math.max(1, Math.ceil(height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = ch;
      const context = canvas.getContext('2d');
      if (!context) return false;
      const pixels = context.createImageData(cw, ch), rim = Math.min(14, radius);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const px = (x + .5) / ratio, py = (y + .5) / ratio;
        const depth = -distance(px, py, width, height, radius);
        const t = Math.max(0, Math.min(1, depth / rim));
        const strength = depth > 0 && depth < rim ? Math.sin(Math.PI * t) * Math.sqrt(1 - t) : 0;
        const nx = distance(px + .5, py, width, height, radius) - distance(px - .5, py, width, height, radius);
        const ny = distance(px, py + .5, width, height, radius) - distance(px, py - .5, width, height, radius);
        const length = Math.hypot(nx, ny) || 1, offset = (y * cw + x) * 4;
        pixels.data[offset] = Math.round(127.5 + 127.5 * nx / length * strength);
        pixels.data[offset + 1] = Math.round(127.5 + 127.5 * ny / length * strength);
        pixels.data[offset + 2] = 128; pixels.data[offset + 3] = 255;
      }
      context.putImageData(pixels, 0, 0);
      item.image.setAttribute('href', canvas.toDataURL('image/png'));
      item.image.setAttribute('width', width); item.image.setAttribute('height', height);
      item.filter.setAttribute('width', width); item.filter.setAttribute('height', height);
      // Keep exactly one map per surface. Re-entry at the same size reuses it.
      item.key = key;
      return true;
    }
    function refresh() {
      queued = false;
      if (!eligible()) return fallback();
      try {
        if (!items.every(updateMap)) return fallback();
        for (const item of items) {
          const filterUrl = new URL(documentUrl.href);
          filterUrl.hash = item.id;
          item.node.style.setProperty('--lobby-lens-filter', 'url(' + JSON.stringify(filterUrl.href) + ')');
          item.node.classList.add('lobby-glass-lens');
        }
        if (frame.dataset.glassOptics !== 'active') frame.dataset.glassOptics = 'active';
      } catch (_) {
        // Presentation failure must preserve the existing readable CSS glass.
        failed = true;
        fallback();
      }
    }
    function schedule() {
      if (!eligible()) { fallback(); return; }
      if (queued) return;
      queued = true;
      requestAnimationFrame(refresh);
    }
    const resize = new ResizeObserver(schedule);
    for (const item of items) resize.observe(item.node);
    const navigation = new MutationObserver(schedule);
    navigation.observe(frame, { attributes: true, attributeFilter: ['data-screen'] });
    quality?.addEventListener('change', schedule);
    document.addEventListener('visibilitychange', schedule);
    addEventListener('resize', schedule, { passive: true });
    addEventListener('pagehide', () => { suspended = true; fallback(); });
    addEventListener('pageshow', () => { suspended = false; schedule(); });
    for (const query of [contrast, transparency]) {
      if (typeof query.addEventListener === 'function') query.addEventListener('change', schedule);
      else query.addListener(schedule);
    }
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
