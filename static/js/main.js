// Fuxi project page: gallery tabs, lightbox, table scroll hints, copy BibTeX. No dependencies.
(() => {
  'use strict';

  // ---- Tabs (WAI-ARIA tabs pattern; without JS all panels stay visible, stacked)
  document.querySelectorAll('[data-tabs]').forEach((root) => {
    const list = root.querySelector('[role="tablist"]');
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const select = (i, focus) => {
      tabs.forEach((t, j) => {
        const on = i === j;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panels[j].hidden = !on;
      });
      if (focus) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(i));
      t.addEventListener('keydown', (e) => {
        const n = tabs.length;
        const k = { ArrowRight: i + 1, ArrowLeft: i - 1 + n, Home: 0, End: n - 1 }[e.key];
        if (k === undefined) return;
        e.preventDefault();
        select(k % n, true);
      });
    });
    list.hidden = false;
    root.classList.add('tabs-on');
    select(0);
  });

  // ---- Justified gallery: every row, the last one included, is packed to the full width.
  // Row breaks minimise the squared log deviation of each row's height from the target --h (Knuth-Plass style DP).
  // Until "Show more", only whole rows up to ~data-keep tiles show. Without JS the CSS flex layout and all tiles remain.
  const phone = matchMedia('(max-width: 640px)');
  document.querySelectorAll('.jgrid').forEach((grid) => {
    const btn = grid.nextElementSibling?.matches('[data-more-btn]') ? grid.nextElementSibling : null;
    const tiles = [...grid.children];
    const r = tiles.map((t) => parseFloat(t.style.getPropertyValue('--r')));
    const keep = +grid.dataset.keep || tiles.length;
    let width = -1;
    const fit = () => {
      const W = grid.clientWidth - 1; // 1px slack so rounding never wraps a row
      if (W < 1 || W + 1 === width) return; // hidden tab, or no width change
      width = W + 1;
      const cs = getComputedStyle(grid);
      const gap = parseFloat(cs.columnGap) || 0;
      const H = parseFloat(cs.getPropertyValue('--h')) || 200;
      const ext = tiles.map((t) => { const s = getComputedStyle(t); return parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth); });
      let rows = [];
      if (phone.matches && grid.classList.contains('g-edit')) { // CSS stacks edit tiles one per row on phones
        tiles.forEach((t, i) => { t.style.flex = ''; t.style.maxWidth = ''; rows.push([i]); });
      } else {
        const n = tiles.length;
        const height = (i, j) => { let sr = 0, se = 0; for (let k = i; k < j; k++) { sr += r[k]; se += ext[k]; } return (W - gap * (j - i - 1) - se) / sr; };
        const best = [0], from = [0];
        for (let j = 1; j <= n; j++) {
          best[j] = Infinity;
          for (let i = j - 1; i >= 0; i--) {
            const h = height(i, j);
            if (h < H * 0.45) break; // more tiles only make the row shorter
            const c = best[i] + Math.log(h / H) ** 2 + (h > H * 1.8 ? 100 : 0);
            if (c < best[j]) { best[j] = c; from[j] = i; }
          }
        }
        for (let j = n; j > 0; j = from[j]) rows.unshift([...Array(j - from[j]).keys()].map((k) => from[j] + k));
        rows.forEach((row) => {
          const h = height(row[0], row[row.length - 1] + 1);
          row.forEach((i) => { tiles[i].style.flex = `0 0 ${Math.floor((r[i] * h + ext[i]) * 100) / 100}px`; tiles[i].style.maxWidth = 'none'; });
        });
      }
      let shown = 0;
      const cut = rows.findIndex((row) => (shown += row.length) >= keep) + 1;
      tiles.forEach((t) => t.classList.remove('cut'));
      if (cut > 0 && cut < rows.length) rows.slice(cut).flat().forEach((i) => tiles[i].classList.add('cut'));
      if (btn) btn.hidden = !grid.classList.contains('collapsed') || !(cut > 0 && cut < rows.length);
    };
    grid.classList.add('collapsed', 'packed');
    new ResizeObserver(fit).observe(grid);
    btn?.addEventListener('click', () => { grid.classList.remove('collapsed'); btn.hidden = true; });
  });

  // ---- Text-to-video clips play while on screen. Reduced motion or no JS: they keep native controls and never autoplay.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())), { threshold: 0.25 });
    document.querySelectorAll('.vgrid video').forEach((v) => { v.controls = false; io.observe(v); });
  }

  // ---- Lightbox: every <a data-lb="group"> opens its href; arrows move within the group
  const dlg = document.getElementById('lightbox');
  if (dlg && typeof dlg.showModal === 'function') {
    const img = dlg.querySelector('img');
    const cap = dlg.querySelector('figcaption');
    const count = dlg.querySelector('.lb-count');
    let group = [];
    let idx = 0;
    let opener = null;

    const show = (i) => {
      idx = (i + group.length) % group.length;
      const a = group[idx];
      const thumb = a.querySelector('img');
      img.removeAttribute('src');
      img.src = a.getAttribute('href');
      img.alt = thumb ? thumb.alt : '';
      cap.textContent = a.dataset.caption || img.alt;
      count.textContent = group.length > 1 ? `${idx + 1} / ${group.length}` : '';
      dlg.classList.toggle('single', group.length < 2);
    };

    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-lb]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      opener = a;
      group = [...document.querySelectorAll(`a[data-lb="${a.dataset.lb}"]`)];
      show(group.indexOf(a));
      dlg.showModal();
      dlg.querySelector('.lb-close').focus();
    });
    dlg.querySelector('.lb-close').addEventListener('click', () => dlg.close());
    dlg.querySelector('.lb-prev').addEventListener('click', () => show(idx - 1));
    dlg.querySelector('.lb-next').addEventListener('click', () => show(idx + 1));
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); }
    });
    // Clicks on the dark area (the dialog itself, not its content) close it.
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => {
      img.removeAttribute('src');
      if (opener) opener.focus();
    });
  }

  // ---- Table edge fade while more columns are hidden to the right
  document.querySelectorAll('.table-wrap').forEach((wrap) => {
    const sc = wrap.querySelector('.table-scroll');
    const update = () => wrap.classList.toggle('has-more', sc.scrollLeft + sc.clientWidth < sc.scrollWidth - 2);
    sc.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    wrap.closest('details')?.addEventListener('toggle', update);
    update();
  });

  // ---- Copy BibTeX (clipboard API; execCommand fallback for file:// and older browsers)
  const btn = document.querySelector('.copy-btn');
  if (btn) {
    const code = document.getElementById('bibtex-code');
    const status = document.getElementById('copy-status');
    let timer;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
      } catch {
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(code);
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('copy');
        sel.removeAllRanges();
      }
      btn.textContent = 'Copied';
      btn.classList.add('done');
      status.textContent = 'BibTeX copied to clipboard';
      clearTimeout(timer);
      timer = setTimeout(() => {
        btn.textContent = 'Copy';
        btn.classList.remove('done');
        status.textContent = '';
      }, 2000);
    });
  }
})();
