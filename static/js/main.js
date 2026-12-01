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

  // ---- "Show N more" reveals the grid right before it; without JS every tile is visible.
  // While collapsed, rows stretch to full width, so a short last row is held back too.
  document.querySelectorAll('[data-more-btn]').forEach((btn) => {
    const grid = btn.previousElementSibling;
    const tiles = [...grid.children];
    let width = -1;
    const fit = () => {
      if (grid.clientWidth === width) return; // only re-fit on width changes (tab shown, resize)
      width = grid.clientWidth;
      tiles.forEach((t) => t.classList.remove('cut'));
      const vis = tiles.filter((t) => t.offsetWidth); // CSS may hide more on phones
      if (!vis.length) return; // inside a hidden tab
      const top = vis[vis.length - 1].offsetTop;
      const last = vis.filter((t) => t.offsetTop === top);
      const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
      const used = last.reduce((s, t) => s + t.offsetWidth + gap, -gap);
      if (last.length < vis.length && used < 0.92 * width) last.forEach((t) => t.classList.add('cut'));
      btn.textContent = `Show ${tiles.filter((t) => !t.offsetWidth).length} more`;
    };
    const ro = new ResizeObserver(fit);
    grid.classList.add('collapsed');
    btn.hidden = false;
    ro.observe(grid);
    btn.addEventListener('click', () => {
      ro.disconnect();
      grid.classList.remove('collapsed');
      btn.hidden = true;
    });
  });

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
