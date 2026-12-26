/* Small page helpers: safe text, icons, pop-ups, files, loading libraries. */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const D = {
    find: '<path d="M3 12h18M5 12a7 7 0 0 0 14 0M12 3v3M8 4v2M16 4v2"/>', dish: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', map: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>', bill: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    walk: '<circle cx="13" cy="4" r="1.8"/><path d="M12 8 9.5 13l3 2.5L14 21M9.5 13 7 20M12 8l3.5 3.5L18 12M12 8l-4 2-1 3"/>', bus: '<rect x="4" y="4" width="16" height="13" rx="2"/><path d="M4 11h16M8 17v2.5M16 17v2.5M7.5 14h1M15.5 14h1"/>', own: '<circle cx="6" cy="16.5" r="3.2"/><circle cx="18" cy="16.5" r="3.2"/><path d="M9.2 16.5h5.6c0-3 1-4.5 3.2-4.5L15.5 6H13M5 11h5l2 3"/>', taxi: '<path d="M4 16v-4l2-5h12l2 5v4ZM4 12h16M9.5 7V4.5h5V7"/><path d="M6.5 16v2.5M17.5 16v2.5"/>',
    tick: '<path d="m5 12.5 4.5 4.5L19 7.5" stroke-width="3"/>', near: '<path d="M5 9.5c3-3 5 2 7.5 0 2-1.7 4-1.5 6.5.500M5 15.5c3-3 5 2 7.5 0 2-1.7 4-1.5 6.5.500" stroke-width="2.6"/>', cross: '<path d="m6.5 6.5 11 11m0-11-11 11" stroke-width="3"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', back: '<path d="m14.5 5-7 7 7 7" stroke-width="2.5"/>', bulb: '<path d="M9 17h6M10 20.5h4M8.5 14.5a6 6 0 1 1 7 0L15 17H9Z"/>',
    plan: '<circle cx="5.5" cy="6" r="2"/><circle cx="18.5" cy="12" r="2"/><circle cx="5.5" cy="18" r="2"/><path d="M7.5 6.5 16.5 11M16.5 13l-9 4.5"/>', group: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M15.5 5a3 3 0 0 1 0 6M17 14.2c2.5.500 4 2.5 4 5.3"/>', wallet: '<path d="M4 7.5h14.5A1.5 1.5 0 0 1 20 9v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18ZM4 7.5 15 4v3.5M15.5 13.5h1.5"/>', report: '<path d="M5 20V11M12 20V4M19 20v-6"/>', add: '<path d="M12 5v14M5 12h14"/>', user: '<circle cx="12" cy="8" r="3.8"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>', shield: '<path d="M12 3.5 5 6v5.5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6Z"/>', info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.5v.500"/>', trash: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13"/>', camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4Z"/><circle cx="12" cy="13" r="3.2"/>', share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M5 13v7h14v-7"/>'
  };
  const icon = (n, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[n] || ''}</svg>`;

  let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3800); };
  const sheet = {
    open(html, on) { const d = $('#sheet'); d.innerHTML = '<div class="in stack">' + html + '</div>'; if (!d.open) d.showModal(); d.scrollTop = 0; if (on) on(d); return d; },
    close() { const d = $('#sheet'); if (d.open) d.close(); d.innerHTML = ''; }
  };
  const ask = (title, text, yes, danger) => new Promise(res => { const d = sheet.open(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btns"><button class="btn ${danger ? 'danger' : ''}" data-y>${esc(yes)}</button><button class="btn plain" data-n>Cancel</button></div>`); const end = v => { sheet.close(); res(v); }; $('[data-y]', d).onclick = () => end(true); $('[data-n]', d).onclick = () => end(false); d.oncancel = () => res(false); });

  const loaded = {};
  const lib = L => loaded[L.js] || (loaded[L.js] = new Promise((ok, no) => {
    if (L.css) { const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = L.css; c.integrity = L.cssHash; c.crossOrigin = 'anonymous'; document.head.append(c); }
    const s = document.createElement('script'); s.src = L.js; s.integrity = L.jsHash; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { delete loaded[L.js]; no(Error('Could not load. Check your internet.')); }; document.head.append(s);
  }));

  /* Shrinks a photo. Redrawing it also removes hidden details such as where it was taken. */
  const photo = (file, max = 1600, q = 0.82) => new Promise((ok, no) => {
    if (!/^image\//.test(file.type)) return no(Error('Choose a photo (JPG or PNG).')); if (file.size > 15e6) return no(Error('That photo is over 15 MB. Choose a smaller one.'));
    const u = URL.createObjectURL(file), i = new Image();
    i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', q)); };
    i.onerror = () => { URL.revokeObjectURL(u); no(Error('This photo could not be opened. Try a JPG or a screenshot.')); }; i.src = u;
  });
  const dataBlob = d => { const [h, b] = d.split(','), s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: h.match(/:(.*?);/)[1] }); };

  /* Reads text from a photo on this device. The photo is not uploaded. */
  async function read(dataUrl, say) {
    say('Getting the text reader (about 5 MB, first time only)…'); await lib(JSR.libs.ocr);
    const w = await Tesseract.createWorker('eng', 1, { logger: m => { if (m.status === 'recognizing text') say('Reading the photo: ' + Math.round(m.progress * 100) + '%'); } });
    try { await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); return (await w.recognize(dataUrl)).data.text; } finally { w.terminate(); }
  }

  async function saveFile(name, blob, share) {
    const f = new File([blob], name, { type: blob.type });
    if (share && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: share }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    if (window.claude && window.claude.use) { const d = await window.claude.use('downloads'); if (d) { try { await d.save({ filename: name, data: blob }); toast('Saved'); } catch { toast('Not saved'); } return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Saved to your downloads');
  }
  const safeUrl = u => /^https:\/\//.test(u) ? u : '#find';
  window.UI = { $, $$, esc, icon, toast, sheet, ask, lib, photo, dataBlob, read, saveFile, safeUrl };
})();
