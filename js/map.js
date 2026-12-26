/* Map screen: a street map with price pins, and a distance view that works without any map service. */
(function () {
  const { $, esc, icon, toast } = UI, E = Engine, { S } = Store;
  let map = null, marks = [], res = [], view = /claude/.test(location.hostname) ? 'rings' : 'street', reach = 0, run = 0, openIds = '';
  const pick = () => App.picking;
  const nice = r => `${r.place.name}, from ${E.rupee(r.low)}, ${App.shutNow(r) ? 'closed now' : App.STAT[r.status][0].toLowerCase()}`;
  const kind = r => App.shutNow(r) ? 'shut' : r.status;
  const pinHtml = (g, free) => { const r = g.rs[0], ids = g.rs.map(x => x.place.id).join(' '); return `<button class="pin ${kind(r)}${free ? ' free' : ''}" data-a="pin" data-ids="${esc(ids)}" aria-expanded="${openIds === ids}"${free ? ` style="left:${g.x.toFixed(0)}px;top:${g.y.toFixed(0)}px"` : ''} aria-label="${esc(g.rs.length > 1 ? g.rs.length + ' places here, lowest: ' + nice(r) : nice(r))}">${icon(App.shutNow(r) ? 'clock' : App.STAT[r.status][1], 16)}<span class="num">${E.rupee(r.low)}${g.rs.length > 1 ? ' +' + (g.rs.length - 1) : ''}</span></button>`; };
  /* Pins that would overlap become one pin showing the lowest price */
  const group = pts => { const out = []; for (const p of pts) { const g = out.find(o => Math.abs(o.x - p.x) < 100 && Math.abs(o.y - p.y) < 40); if (g) g.rs.push(p.r); else out.push({ x: p.x, y: p.y, rs: [p.r] }); } return out; };

  const page = () => {
    const t = pick();
    return `<h1 class="vh">Map</h1><div class="mapbar">${t ? `<p class="hint" style="margin:0;align-items:center">${icon('map')}<span style="flex:1">Tap the map ${t === 'start' ? 'where you start from' : 'where the place is'}.</span><button class="link" style="min-height:44px" data-a="nopick">Cancel</button></p>` : `<p class="nowrap" style="overflow:hidden;text-overflow:ellipsis"><b>${E.rupee(App.st.budget)}</b> for ${App.plural(App.st.people, 'person', 'people')}, from ${esc(App.start().name)} <button class="link" data-a="trip">Change</button></p>`}
      <div class="seg" role="group" aria-label="Kind of map">${[['street', 'Street map'], ['rings', 'Distance view']].map(([v, n]) => `<label><input type="radio" name="mv" data-c="mapview" value="${v}"${view === v ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></div><div class="mapbox" id="mb"></div>`;
  };
  const say = (t, more = '') => { const o = $('.mapmsg'); if (o) o.remove(); if (t) $('#mb').insertAdjacentHTML('beforeend', `<p class="mapmsg" role="status">${esc(t)}${more}</p>`); };

  /* The view opens on what is affordable nearby; everything else is one tap away */
  const close = () => { const a = res.filter(r => r.km <= 6 && r.status !== 'over'); return a.length ? a : res.filter(r => r.km <= 6); };
  function rings() {
    const b = $('#mb'); if (!b) return; const w = b.clientWidth, h = b.clientHeight, s = App.start(), at = r => { const a = Math.atan2((r.place.lng - s.lng) * Math.cos(s.lat * Math.PI / 180), r.place.lat - s.lat); return { u: Math.sin(a) * r.km, v: -Math.cos(a) * r.km, r }; };
    /* Fit the starting point and the chosen places on the screen; the rings stay centred on the start */
    const all = res.map(at), show = all.filter(q => reach || close().includes(q.r)), us = [0, ...show.map(q => q.u)], vs = [0, ...show.map(q => q.v)], lu = Math.min(...us), hu = Math.max(...us), lv = Math.min(...vs), hv = Math.max(...vs);
    const k = Math.min((w - 130) / Math.max(hu - lu, .4), (h - 170) / Math.max(hv - lv, .4)), cx = w / 2 - (lu + hu) / 2 * k, cy = h / 2 - 14 - (lv + hv) / 2 * k;
    const span = Math.hypot(w, h) / k, step = [.25, .5, 1, 2, 5, 10, 20].find(x => span / x <= 8) || 50, R = []; for (let d = step; d <= span && R.length < 14; d += step) R.push(d);
    const pts = [], out = []; for (const q of all) { const x = cx + q.u * k, y = cy + q.v * k; if (x < 30 || x > w - 30 || y < 16 || y > h - 40) out.push(q.r); else pts.push({ x, y, r: q.r }); }
    const old = $('.mapcard', b); b.innerHTML = `<svg class="rings" aria-hidden="true">${R.map(d => `<circle cx="${cx}" cy="${cy}" r="${(d * k).toFixed(1)}"/>${[[0, -1], [0, 1], [1, 0], [-1, 0]].map(([i, j]) => [cx + i * d * k, cy + j * d * k + (j < 0 ? 16 : j > 0 ? -7 : 5)]).filter(([x, y]) => x > 24 && x < w - 24 && y > 30 && y < h - 8).slice(0, 1).map(([x, y]) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${+d.toFixed(2)} km</text>`).join('')}`).join('')}<text x="${w - 18}" y="24">N ↑</text></svg><span class="here" style="left:${cx}px;top:${cy}px" role="img" aria-label="You start here"></span>${group(pts).map(g => pinHtml(g, 1)).join('')}`;
    if (old) b.append(old); if (out.length) b.insertAdjacentHTML('beforeend', `<button class="btn ghost" style="position:absolute;left:10px;bottom:10px;background:var(--raise);min-height:44px;z-index:2" data-a="reach">${reach ? 'Zoom in' : `Show ${out.length} farther`}</button>`); else if (reach) b.insertAdjacentHTML('beforeend', '<button class="btn ghost" style="position:absolute;left:10px;bottom:10px;background:var(--raise);min-height:44px;z-index:2" data-a="reach">Zoom in</button>');
  }

  function pins() {
    marks.forEach(m => m.remove()); marks = []; if (!map) return;
    for (const g of group(res.map(r => ({ ...map.project([r.place.lng, r.place.lat]), r })))) { const d = document.createElement('div'); d.innerHTML = pinHtml(g).replace('class="pin', 'style="position:static" class="pin'); marks.push(new maplibregl.Marker({ element: d, anchor: 'center' }).setLngLat([g.rs[0].place.lng, g.rs[0].place.lat]).addTo(map)); }
  }
  async function street() {
    const my = ++run, fail = m => { if (my !== run) return; if (map) { map.remove(); map = null; } if (pick()) { say('The street map did not load. Go back and type the location, or use your current location.'); return; } rings(); say(m || 'The street map did not load. This view shows distance and direction instead.'); };
    $('#mb').innerHTML = '<div id="gl"></div>'; say('Loading the map…');
    try {
      await UI.lib(JSR.libs.map); if (my !== run || !$('#gl')) return;
      const s = App.start(), c = pick() && App.pickAt ? App.pickAt : s; let up = false;
      map = new maplibregl.Map({ container: 'gl', style: JSR.map.style, center: [c.lng, c.lat], zoom: 14, attributionControl: false, dragRotate: false, pitchWithRotate: false });
      map.addControl(new maplibregl.AttributionControl({ customAttribution: esc(JSR.map.credit), compact: false })); map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right'); map.touchZoomRotate.disableRotation();
      const h = document.createElement('div'); h.innerHTML = '<span class="here" style="position:static;display:block;transform:none" role="img" aria-label="You start here"></span>'; new maplibregl.Marker({ element: h }).setLngLat([s.lng, s.lat]).addTo(map);
      map.on('error', e => { if (!up) { console.warn('map', e.error && e.error.message); fail(); } }); const t = setTimeout(() => { if (!up) fail(); }, 15000);
      map.on('load', () => { up = true; clearTimeout(t); if (my !== run) return; say(''); });
      if (pick()) map.on('click', e => { const p = { lat: +e.lngLat.lat.toFixed(5), lng: +e.lngLat.lng.toFixed(5) }, w = App.picking; App.picking = null; if (w === 'start') { App.st.start = { id: 'pin', name: 'Point on the map', ...p }; App.refresh(); App.go('find'); toast('Starting point set'); } else { Admin.picked(p); history.back(); } });
      else { const near = close(), b = new maplibregl.LngLatBounds([s.lng, s.lat], [s.lng, s.lat]); (near.length ? near : res).forEach(r => b.extend([r.place.lng, r.place.lat])); map.fitBounds(b, { padding: { top: 60, bottom: 60, left: 60, right: 60 }, maxZoom: 16, duration: 0 }); pins(); map.on('moveend', pins); }
    } catch (e) { console.warn('map', e.message); fail(); }
  }
  const fit = () => { const b = $('#mb'); if (b) b.style.height = Math.max(320, innerHeight - (b.getBoundingClientRect().top + scrollY) - (innerWidth < 900 ? $('.tabs').offsetHeight : 0)) + 'px'; };
  function start() { stop(); fit(); res = pick() ? [] : App.found(); openIds = ''; const c = $('.mapcard'); if (c) c.remove(); if (view === 'rings' && !pick()) rings(); else street(); }
  function stop() { run++; marks = []; if (map) { map.remove(); map = null; } }
  function card(ids) { const o = $('.mapcard'); if (o) o.remove(); openIds = ids; document.querySelectorAll('.pin').forEach(p => p.setAttribute('aria-expanded', p.dataset.ids === ids)); if (!ids) return; const rs = ids.split(' ').map(i => res.find(r => r.place.id === i)).filter(Boolean); $('#mb').insertAdjacentHTML('beforeend', `<div class="mapcard"><button class="iconbtn x" data-a="pinx" aria-label="Close">${icon('cross', 20)}</button><ul>${rs.map(r => App.row(r, 1)).join('')}</ul>${rs.length === 1 ? `<div class="btns"><a class="btn" href="#place-${esc(rs[0].place.id)}">Menu and full cost</a><a class="btn ghost" href="${esc(App.dirUrl(rs[0].place, rs[0].chosen))}" target="_blank" rel="noopener">Directions</a></div>` : ''}</div>`); }
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { fit(); if (!map && $('.rings')) rings(); }, 150); });
  window.Maps = { page, start, stop, group, act: { pin: b => card(b.dataset.ids), pinx: () => card(''), reach() { reach = reach ? 0 : 1; card(''); rings(); }, nopick() { App.picking = null; history.back(); } }, change: { mapview(el) { view = el.value; start(); } } };
})();
