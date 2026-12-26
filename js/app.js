/* Screens. Each screen is a function that returns HTML; clicks and typing are handled in one place at the bottom. */
(function () {
  const E = Engine, { $, $$, esc, icon, toast, sheet, ask } = UI, { S, box } = Store, R = E.rupee, RG = E.range;
  const DEF = { budget: 500, notes: { 500: 1 }, people: 2, diet: 'any', mode: 'auto', start: 'farmagudi', at: '', type: '', openOnly: false, hasOwn: false, student: false, drink: false, sort: 'cheap', q: '' };
  const st = { ...DEF, ...box.get('trip', {}), at: '', q: '' }, keep = () => box.set('trip', { ...st, at: '', q: '', start: (st.start || {}).id === 'me' ? DEF.start : st.start });
  const TYPES = ['Restaurant', 'Cafe', 'Bar', 'Hotel restaurant', 'Dhaba', 'Food stall'];
  const WAY = { walk: 'Walk', bus: 'Bus', own: 'Two-wheeler', taxi: 'Taxi' }, BY = { walk: 'on foot', bus: 'by bus', own: 'by two-wheeler', taxi: 'by taxi' };
  const STAT = { fits: ['Fits budget', 'tick'], tight: ['Tight fit', 'near'], over: ['Over budget', 'cross'] };
  const App = window.App = { st, open: {}, all: false };

  const starts = () => S.settings.starts || [];
  const start = () => typeof st.start === 'object' ? st.start : starts().find(s => s.id === st.start) || starts()[0] || { id: 'none', name: 'Farmagudi circle', lat: 15.4118, lng: 73.9899 };
  const when = () => st.at ? new Date(st.at) : new Date();
  const ctx = App.ctx = o => ({ budget: +st.budget || 0, people: st.people, diet: st.diet, mode: st.mode, hasOwn: st.hasOwn, student: st.student, drink: st.drink, start: start(), starts: starts(), routes: S.settings.routes, settings: S.settings, when: when(), ...o });
  const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : ws || w + 's');
  const ppl = () => plural(st.people, 'person', 'people');
  const sample = p => p.sample ? ' <span class="tag">Sample</span>' : '';
  const badge = (k, shut) => shut ? `<span class="status shut">${icon('clock', 18)}Closed</span>` : `<span class="status ${k}">${icon(STAT[k][1], 18)}${STAT[k][0]}</span>`;
  const ago = iso => { const d = E.daysBetween(iso, new Date()); return d == null ? 'Not checked yet' : d <= 0 ? 'Checked today' : d === 1 ? 'Checked yesterday' : 'Checked ' + d + ' days ago'; };
  const stale = iso => { const d = E.daysBetween(iso, new Date()); return d == null || d > S.settings.staleDays; };
  const SRC = { owner: 'from the owner', user: 'from a visitor', bill: 'from a bill' };
  const niceDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const dirUrl = (p, mode) => { const s = start(); return `https://www.google.com/maps/dir/?api=1&origin=${s.lat},${s.lng}&destination=${p.lat},${p.lng}&travelmode=${({ walk: 'walking', bus: 'transit', own: 'two-wheeler', taxi: 'driving' })[mode] || 'driving'}`; };
  const shutNow = r => r.open.known && !r.open.open;
  Object.assign(App, { start, when, ago, stale, niceDate, badge, sample, STAT, WAY, BY, TYPES, SRC, shutNow, plural, dirUrl });

  /* ---------- the trip: fields shared by every screen ---------- */
  const opt = (v, t, cur) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(t)}</option>`;
  const seg = (name, opts, cur, label) => `<fieldset><legend class="vh">${label}</legend><div class="seg">${opts.map(([v, t]) => `<label><input type="radio" name="${name}" data-f="${name}" value="${v}"${cur === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  const chk = (f, t) => `<label class="check"><input type="checkbox" data-f="${f}"${st[f] ? ' checked' : ''}><span>${t}</span></label>`;
  App.opt = opt;
  const peopleStep = () => `<div class="field"><span class="lab" id="ppl">People</span><div class="step" role="group" aria-labelledby="ppl"><button data-a="ppl" data-v="-1" aria-label="One person less">−</button><output class="num" data-ppl>${st.people}</output><button data-a="ppl" data-v="1" aria-label="One person more">+</button></div></div>`;
  const startSelect = () => `<label class="field"><span>Starting from</span><select data-f="start">${starts().map(s => opt(s.id, s.name, st.start)).join('')}${typeof st.start === 'object' ? `<option value="keep" selected>${esc(st.start.name)}</option>` : ''}<option value="gps">Use my location</option><option value="map">Pick on the map</option></select></label>`;
  const localIso = d => { const p = n => String(n).padStart(2, '0'); return E.dayKey(d) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  const moreFields = () => `
    <div class="grid2"><label class="field"><span>Travel by</span><select data-f="mode">${[['auto', 'Cheapest way'], ['walk', 'Walking'], ['bus', 'Bus'], ['own', 'My two-wheeler'], ['taxi', 'Taxi']].map(([v, t]) => opt(v, t, st.mode)).join('')}</select></label>
    <label class="field"><span>Show first</span><select data-f="sort">${opt('cheap', 'Lowest total', st.sort)}${opt('near', 'Nearest', st.sort)}</select></label>
    <label class="field"><span>Leaving</span><select data-f="atMode">${opt('', 'Now', st.at ? 'x' : '')}${opt('x', 'Choose a time', st.at ? 'x' : '')}</select></label>
    <label class="field"><span>Kind of place</span><select data-f="type">${opt('', 'All kinds', st.type)}${TYPES.map(t => opt(t, t, st.type)).join('')}</select></label></div>
    ${st.at ? `<label class="field"><span>Date and time</span><input type="datetime-local" data-f="at" value="${st.at}"></label>` : ''}
    <div>${chk('hasOwn', 'I have a two-wheeler')}${chk('student', 'I have a student ID (half fare on Kadamba buses, student prices)')}${chk('drink', 'Add one drink each (no alcohol)')}${chk('openOnly', 'Only places that are open')}</div>`;
  const extras = () => [st.mode !== 'auto', st.at, st.type, st.hasOwn, st.student, st.drink, st.openOnly].filter(Boolean).length;
  const diet = () => seg('diet', [['any', 'Anything'], ['veg', 'Veg'], ['nonveg', 'Non-veg']], st.diet, 'Food');
  const tripBar = () => `<div class="hint trip">${icon('wallet')}<span style="flex:1"><b class="num">${R(st.budget)}</b> for ${ppl()}, from ${esc(start().name)}</span><button class="link" style="min-height:44px" data-a="trip">Change</button></div>`;
  const tripSheet = () => sheet.open(`<h2>Your trip</h2><label class="field"><span>Budget for everyone, in ₹</span><input inputmode="numeric" data-f="budget" value="${st.budget}" maxlength="6"></label><div class="grid2">${peopleStep()}${startSelect()}</div>${diet()}<div id="mf" class="stack">${moreFields()}</div><button class="btn wide" data-a="close">Done</button>`);

  /* ---------- find ---------- */
  const NOTES = [50, 100, 200, 500];
  const greedy = v => { const n = {}; for (const d of [...NOTES].reverse()) { const k = Math.floor(v / d); if (k) n[d] = k; v -= k * d; } return n; };
  const noteBtn = d => { const k = st.notes[d] || 0, pile = Array.from({ length: Math.min(k, 6) - 1 }, (_, i) => `${(i + 1) * 3}px ${(i + 1) * 3}px 0 -1.5px var(--n${d}),${(i + 1) * 3}px ${(i + 1) * 3}px 0 0 var(--note-ink)`).join(','); return `<button class="note num" data-a="note" data-v="${d}" style="--n:var(--n${d})${pile ? ';--pile:' + pile : ''}" aria-label="Add ₹${d}${k ? ', ' + k + ' in your pocket' : ''}">₹${d}${k ? `<small>×${k}</small>` : ''}</button>`; };
  const pocket = () => `<section class="pocket" aria-label="Your trip"><div class="pocket-in">
    <h1><label for="amt">What’s in your pocket?</label></h1>
    <div class="amount num"><b aria-hidden="true">₹</b><input id="amt" inputmode="numeric" autocomplete="off" maxlength="6" data-f="budget" value="${st.budget || ''}" placeholder="0"><button class="link" style="min-height:44px" data-a="clear">Clear</button></div>
    <div class="notes" id="notes">${NOTES.map(noteBtn).join('')}</div>
    <div class="rowx">${peopleStep()}${startSelect()}</div>${diet()}
    <details${App.open.more ? ' open' : ''} data-d="more"><summary>More options<span id="mc">${extras() ? ' (' + extras() + ' on)' : ''}</span></summary><div class="inner" id="mf">${moreFields()}</div></details></div></section>`;

  const strip = r => { const b = +st.budget || 0, o = r.options[r.chosen], L = r.lowParts, max = Math.max(b * 1.15, Math.min(r.high, b * 2.2) * 1.04, 1), w = v => (Math.min(v, max) / max * 100).toFixed(1) + '%', extra = Math.max(0, r.high - r.low);
    let left = max; const cut = v => { const x = Math.min(v, left); left -= x; return w(x); };
    return `<div class="strip" aria-hidden="true"><i class="f" style="width:${cut(L.food)}"></i><i class="t" style="width:${cut(L.tax + L.cover)}"></i><i class="g" style="width:${cut(o.cost)}"></i><i class="more" style="width:${cut(extra)}"></i>${b ? `<span class="mark" style="left:${w(b)}"></span>` : ''}</div>`; };
  const wayCell = (r, k) => { const o = r.options[k], no = o.cost == null || (k === 'walk' && !o.ok), s = no ? 'no' : o.high <= st.budget ? 'fits' : o.low <= st.budget ? 'tight' : 'over';
    return `<div class="way ${s}${r.chosen === k ? ' on' : ''}">${icon(k, 22)}${WAY[k]}<b class="num">${no ? `<span title="${esc(o.why)}">${k === 'walk' ? 'Too far' : 'No bus'}</span>` : R(o.low)}${no ? '' : icon(STAT[s][1], 13)}</b>${no ? '' : `<span class="vh">${STAT[s][0]}${o.missed ? ', may miss the last bus' : ''}</span>`}</div>`; };
  const travelLine = r => { const o = r.options[r.chosen]; return ({ walk: `${o.min} min walk`, bus: `about ${o.min} min by bus`, own: `${o.min} min by two-wheeler`, taxi: `${o.min} min by taxi` })[r.chosen]; };
  const row = App.row = (r, plain) => { const p = r.place, s = shutNow(r); return `<li class="row"><div class="row-top"><span class="total num">${RG(r.low, r.high)}</span>${badge(r.status, s)}</div>
    <h3><a href="#place-${esc(p.id)}">${esc(p.name)}</a>${sample(p)}</h3>
    <p class="meta">${esc(p.type)} in ${esc(p.area)}, ${r.km} km, ${travelLine(r)}. ${s ? E.openText(r.open, r.arrive).replace('Closed, opens', 'Opens') : E.openText(r.open, r.arrive)}.</p>
    ${strip(r)}${plain ? '' : `<div class="ways" aria-label="Total by each way of travelling">${['walk', 'bus', 'own', 'taxi'].map(k => wayCell(r, k)).join('')}</div>`}
    ${r.offer ? `<p class="hint">${icon('clock')}<span>${r.offer.pct}% off food now, until ${E.clock(r.offer.to)}${r.offer.paid ? ' (paid promotion)' : ''}. Already counted.</span></p>` : ''}
    ${r.hints[0] ? `<p class="hint">${icon('bulb')}<span>${esc(r.hints[0].text)}</span></p>` : ''}</li>`; };
  function found() { let r = E.search(S.places, S.items, ctx()); if (st.type) r = r.filter(x => x.place.type === st.type); if (st.openOnly) r = r.filter(x => !shutNow(x)); if (st.sort === 'near') r.sort((a, b) => shutNow(a) - shutNow(b) || a.km - b.km); return r; }
  App.found = found;
  function results() {
    if (!Store.live().length) return `<div class="empty"><h2>No places yet</h2><p class="soft">${S.me && S.me.admin ? 'Add the first one in <a href="#admin-places">Admin</a>.' : 'Know a good one? <a href="#suggest">Send us its menu</a>.'}</p></div>`;
    if (!+st.budget) return `<div class="empty"><h2>Add the money you have</h2><p class="soft">Tap the notes above or type an amount. Places that fit will show here.</p></div>`;
    const all = found(), open = all.filter(r => !shutNow(r)), fit = open.filter(r => r.status === 'fits').length, tight = open.filter(r => r.status === 'tight').length;
    if (!all.length) return `<div class="empty"><h2>No places match</h2><p class="soft">Try all kinds of places, another way of travelling, or a different food choice.</p><p><button class="btn ghost" data-a="reset">Clear the options</button></p></div>`;
    const hid = st.mode === 'auto' ? 0 : S.places.filter(p => p.status === 'published').map(p => E.evaluate(p, S.items, ctx())).filter(r => r && r.unavailable).length;
    const best = open[0], n = App.all ? all.length : 8;
    const head = fit ? `${plural(fit, 'place')} fit${fit === 1 ? 's' : ''} ${R(st.budget)} for ${ppl()}` : tight ? `${plural(tight, 'tight fit')} for ${R(st.budget)}` : `Nothing fits ${R(st.budget)} for ${ppl()}`;
    return `<h2>${head}</h2>
      ${!fit && !tight && best ? `<p class="hint">${icon('bulb')}<span>The lowest total is ${R(best.low)} at ${esc(best.place.name)}. That is ${R(best.low - st.budget)} more than you have.</span></p>` : ''}
      ${!open.length ? `<p class="hint">${icon('clock')}<span>Everything is closed at that time. The list shows when each place opens.</span></p>` : ''}
      <p class="legend"><span><i style="--c:var(--c-food)"></i>Food</span><span><i style="--c:var(--c-tax)"></i>Tax</span><span><i style="--c:var(--c-go)"></i>Travel</span><span><i style="--c:var(--ink);width:3px;height:14px;vertical-align:-3px"></i>Budget</span></p>
      <ul>${all.slice(0, n).map(r => row(r)).join('')}</ul>${all.length > n ? `<button class="btn ghost wide" data-a="all">Show all ${all.length} places</button>` : ''}
      ${hid ? `<p class="hint">${icon(st.mode)}<span>${plural(hid, 'place')} not shown: ${st.mode === 'bus' ? 'no bus route checked yet' : 'too far to walk'}.</span></p>` : ''}
      <p class="small soft" style="margin-top:20px">Distances and fares are estimates. <a href="#about">How costs are worked out</a></p>`;
  }
  const Find = () => `<div class="find">${pocket()}<div class="wrap" id="results">${results()}</div></div>`;
  function syncPocket(typing) { const n = $('#notes'); if (n) { n.innerHTML = NOTES.map(noteBtn).join(''); const a = $('#amt'); if (!typing) a.value = st.budget || ''; } $$('[data-ppl]').forEach(o => o.textContent = st.people); const c = $('#mc'); if (c) c.textContent = extras() ? ' (' + extras() + ' on)' : ''; }

  /* ---------- one place ---------- */
  const hoursList = h => { const out = []; for (const d of [1, 2, 3, 4, 5, 6, 0]) { const t = (h[d] || []).map(x => E.clock(x[0]) + ' to ' + E.clock(x[1])).join('<br>') || 'Closed', l = out[out.length - 1]; if (l && l[2] === t) l[1] = d; else out.push([d, d, t]); } return out; };
  function Place(id) {
    const p = Store.place(id); if (!p || (p.status !== 'published' && !(S.me && S.me.admin))) return `<div class="wrap stack"><h1>Place not found</h1><p>It may have been removed.</p><a class="btn" href="#find">Find places</a></div>`;
    const items = Store.items(id), c = ctx(), r = E.evaluate(p, S.items, c), v = App.view = App.view && App.view.id === id ? App.view : { id, mode: null, meal: 0 }, usual = E.usualPrices(S.places, S.items, S.settings, new Date());
    const back = `<button class="back" data-a="back">${icon('back', 20)}Back</button>`, x = p.extras || {}, F = p.fssai || {};
    let top, body = '';
    if (!r) top = `<h1>${esc(p.name)}${sample(p)}</h1><p class="meta">${esc(p.type)} in ${esc(p.area)}</p><p style="margin-top:10px">No ${st.diet === 'veg' ? 'veg ' : st.diet === 'nonveg' ? 'non-veg ' : ''}meal prices here yet, so there is no total.</p>`;
    else {
      const o = r.options, can = k => o[k].cost != null && (k !== 'walk' || o[k].ok), mode = v.mode && can(v.mode) ? v.mode : r.chosen || (can('own') ? 'own' : 'taxi'), g = o[mode], s = g.high <= st.budget ? 'fits' : g.low <= st.budget ? 'tight' : 'over';
      const M = r.meals, mi = Math.min(v.meal, M.length - 1), meal = M[mi], ch = meal && E.charges(p, meal.food, c), offer = r.offer, cost = g.cost;
      v.mode = mode;
      const why = { walk: 'Free', bus: g.route ? `${R(cost / 2 / st.people)} each, one way${st.student ? ', student fare on Kadamba buses only' : ''}` : '', own: `${g.vehicles > 1 ? g.vehicles + ' two-wheelers, ' : ''}₹${S.settings.ownPerKm} a km${g.parking ? ', parking included' : ''}`, taxi: `${g.vehicles > 1 ? g.vehicles + ' taxis, ' : ''}official fare` }[mode];
      top = `<h1>${esc(p.name)}${sample(p)}</h1><p class="meta" style="color:var(--ink)">${esc(p.type)} in ${esc(p.area)}, about ${r.km} km. ${E.openText(r.open, r.arrive)}.</p>
        <p class="total num">${RG(g.low, g.high)}</p><div class="row-top" style="justify-content:flex-start;flex-wrap:wrap;margin-top:6px">${badge(s, false)}${shutNow(r) ? badge('', true) : ''}<span>for ${ppl()}, going ${BY[mode]}</span></div>`;
      const table = `<table class="sum"><tbody>${meal.lines.map(l => `<tr><td>${esc(l.item.name)}${l.qty > 1 ? ' × ' + l.qty : ''}</td><td>${R(l.cost)}</td></tr>`).join('')}
        ${ch.food > meal.food ? `<tr><td>Minimum order is ${R(x.minOrder)}</td><td>+${R(ch.food - meal.food)}</td></tr>` : ''}<tr><td>${p.taxIncluded ? 'Tax (already in the prices)' : 'GST ' + p.gst + '%'}</td><td>${R(ch.tax)}</td></tr>${ch.cover ? `<tr><td>Entry charge, ${R(x.cover)} each</td><td>${R(ch.cover)}</td></tr>` : ''}
        <tr><td>${WAY[mode]}, both ways<br><span class="small soft">${why}</span></td><td>${R(cost)}</td></tr><tr class="tot"><th scope="row">Total</th><td>${R(ch.food + ch.tax + ch.cover + cost)}</td></tr></tbody></table>`;
      body = `<section class="stack-s"><h2>How will you go?</h2><div class="pick">${['walk', 'bus', 'own', 'taxi'].map(k => { const z = o[k], ok = can(k); return `<label><input type="radio" name="way" data-f="way" value="${k}"${mode === k ? ' checked' : ''}${ok ? '' : ' disabled'}><span class="box">${icon(k)}${WAY[k]}<b class="num">${ok ? R(z.cost) : '–'}</b>${ok ? z.min + ' min' : k === 'walk' ? 'Too far' : 'No bus yet'}</span></label>`; }).join('')}</div>
        ${mode === 'taxi' ? `<p class="small soft">Official fare, effective ${esc(S.settings.taxi.effective)}. Actual fare may vary. You can compare fares on <a href="https://knowyourmeter.in/" target="_blank" rel="noopener">KnowYourMeter</a>.</p>` : ''}
        ${mode === 'bus' ? `<p class="small soft">${g.lastBack ? `Last listed bus back: ${E.clock(g.lastBack)}, checked ${niceDate(g.route.checked)}.` : 'Last bus time not checked yet.'} Ask at the Ponda bus stand: <a href="tel:9226582251">9226582251</a>.</p>` : ''}
        ${r.hints && r.hints.filter(h => h.kind !== 'swap' || h.mode !== mode).filter(h => h.kind !== 'bus').concat(mode === 'bus' && g.missed ? [{ text: 'The last listed bus back is ' + E.clock(g.lastBack) + '. You may miss it.' }] : []).slice(-2).map(h => `<p class="hint">${icon('bulb')}<span>${esc(h.text)}</span></p>`).join('') || ''}</section>
        <section class="stack-s"><h2>What will you eat?</h2>${M.map((m, i) => `<label class="meal"><input type="radio" name="meal" data-f="meal" value="${i}"${i === mi ? ' checked' : ''}><div><b>${m.name}</b>${m.optional ? ' <span class="tag">Optional extra</span>' : ''}<br><span class="soft">${m.lines.map(l => (l.qty > 1 ? l.qty + ' ' : '') + esc(l.item.name)).join(', ')}</span></div><b class="num">${R(m.food)}</b></label>`).join('')}
        ${offer ? `<p class="hint">${icon('clock')}<span>${offer.pct}% off food is counted, until ${E.clock(offer.to)}.</span></p>` : ''}</section>
        <section class="stack-s"><h2>The full cost</h2>${table}<p class="small soft">A service charge is not added, because it is voluntary. If a bill has one, you can ask to remove it. Consumer helpline: <a href="tel:1915">1915</a>.</p></section>`;
    }
    const acts = `<div class="btns"><a class="btn" href="${esc(dirUrl(p, r ? v.mode : 'taxi'))}" target="_blank" rel="noopener">${icon('map', 20)}Directions</a>${r ? `<button class="btn ghost" data-a="share">${icon('share', 20)}Share this plan</button>` : ''}<a class="btn ghost" href="#bill-${esc(id)}">${icon('bill', 20)}Check a bill</a></div>`;
    const sec = {}; items.forEach(i => (sec[i.section || 'Menu'] = sec[i.section || 'Menu'] || []).push(i));
    const of = r && r.offer, days = d => !d || !d.length || d.length === 7 ? 'every day' : d.length === 5 && !d.includes(0) && !d.includes(6) ? 'Monday to Friday' : d.length === 6 && !d.includes(0) ? 'Monday to Saturday' : d.map(k => E.DAY[k]).join(', ');
    const dish = i => { const pr = E.priceOf(i, ctx(), of), u = E.usualText(i, usual), old = stale(i.checked); return `<div class="dish"><div class="n"><span class="veg${i.veg ? '' : ' non'}" role="img" aria-label="${i.veg ? 'Veg' : 'Non-veg'}"></span><b>${esc(i.name)}</b>${i.serves > 1 ? ` <span class="soft">serves ${i.serves}</span>` : ''}
        <p class="small ${old ? 'old' : 'soft'}">${ago(i.checked)}${i.checks > 1 ? ' by ' + i.checks + ' people' : ''}, ${SRC[i.source] || 'source unknown'}${old ? '. Please check it' : ''}</p>${u ? `<p class="small soft">${u.text}</p>` : ''}${i.studentPrice ? `<p class="small">Student price ${R(i.studentPrice)}</p>` : ''}${i.alcohol ? '<p class="small soft">Alcohol. Taxed separately and never in our totals.</p>' : ''}${App.checking === id || old ? `<button class="link" data-a="upd" data-id="${esc(i.id)}">Is this price right?<span class="vh"> ${esc(i.name)}</span></button>` : ''}</div><div class="p num">${pr < i.price ? `<s>${R(i.price)}</s><br>` : ''}${R(pr)}</div></div>`; };
    const nc = '<span class="soft">Not checked yet</span>', f = (k, val) => `<div><dt>${k}</dt><dd>${val}</dd></div>`, m = v => v == null || v === '' ? nc : +v ? R(v) : 'Free';
    return `<div class="hero"><div class="hero-in">${back}${top}</div></div><div class="wrap stack-l">${body}${acts}
      <section><div class="row-top"><h2>Menu</h2>${items.length ? `<button class="link" style="min-height:44px" data-a="checking" data-id="${esc(id)}">${App.checking === id ? 'Done' : 'Help check prices'}</button>` : ''}</div>${Object.entries(sec).map(([k, l]) => `<h3 style="margin:14px 0 2px">${esc(k)}</h3>${l.map(dish).join('')}`).join('') || '<p class="soft">No dishes yet. Send a menu photo to help.</p>'}</section>
      <section><h2>Not on the menu</h2><dl class="facts">${f('Entry charge', x.cover == null || x.cover === '' ? nc : +x.cover ? R(x.cover) + ' each' : 'None')}${f('Minimum order', x.minOrder == null || x.minOrder === '' ? nc : +x.minOrder ? R(x.minOrder) : 'None')}${f('Parking', m(x.parking))}${f('Water bottle', x.water ? R(x.water) : nc)}${f('Pay with', x.payments ? esc(x.payments) : nc)}${x.closedNote ? f('Weekly holiday', esc(x.closedNote)) : ''}${x.monthlyPlan ? f('Monthly meal plan', R(x.monthlyPlan)) : ''}${f('FSSAI hygiene rating', F.rating ? esc(F.rating) : 'Not available')}${f('These details', ago(x.checked))}</dl></section>
      ${(p.offers || []).length ? `<section class="stack-s"><h2>Cheaper hours</h2>${p.offers.map(o => `<p><b>${o.pct}% off food</b>, ${E.clock(o.from)} to ${E.clock(o.to)}, ${days(o.days)}${o.until ? ', until ' + niceDate(o.until) : ''}.${o.paid ? ' <span class="tag">Paid promotion</span>' : ''} <span class="small soft">${ago(o.checked)}</span></p>`).join('')}</section>` : ''}
      <section class="stack-s"><h2>Opening hours</h2>${p.hours ? `<dl class="facts">${hoursList(p.hours).map(([a, b, t]) => f(a === 1 && b === 0 ? 'Every day' : a === b ? E.DAY[a] : E.DAY[a] + ' to ' + E.DAY[b], t)).join('')}</dl>` : '<p class="soft">Not checked yet.</p>'}</section>
      <section class="stack-s"><h2>Something wrong?</h2><p class="soft">Changes show only after an admin checks them. Owners can ask for a correction too.</p><div class="btns"><button class="btn ghost" data-a="photo" data-id="${esc(id)}">${icon('camera', 20)}Send a menu photo</button><button class="btn ghost" data-a="fix" data-id="${esc(id)}">Suggest a correction</button></div></section></div>`;
  }

  /* ---------- dish search ---------- */
  const dishList = () => {
    const pop = [...S.items.reduce((m, i) => { const p = Store.place(i.placeId); if (p && p.status === 'published' && !i.alcohol) { const k = E.dishKey(i.name), o = m.get(k) || { n: 0, name: i.name }; o.n++; m.set(k, o); } return m; }, new Map()).values()].sort((a, b) => b.n - a.n).slice(0, 8);
    if (!st.q.trim()) return `<h2>Often listed</h2><div class="chips" style="margin-top:10px">${pop.map(p => `<button class="chip" data-a="q" data-v="${esc(p.name)}">${esc(p.name)}</button>`).join('')}</div>`;
    const c = ctx(), r = E.dishSearch(st.q, S.places, S.items, c), u = E.usualPrices(S.places, S.items, S.settings, new Date());
    if (!r.length) return `<div class="empty"><h2>No “${esc(st.q)}” yet</h2><p class="soft">Try a shorter name, such as “thali” or “dosa”.${st.diet !== 'any' ? ' Your food choice also hides some dishes.' : ''}</p></div>`;
    return `<h2>${plural(r.length, 'match', 'matches')}, lowest total first</h2><ul>${r.map(x => { const s = x.total <= st.budget ? 'fits' : 'over', t = E.usualText(x.item, u); return `<li class="row"><div class="row-top"><span class="total num">${R(x.total)}</span>${badge(s, shutNow(x))}</div><h3><a href="#place-${esc(x.place.id)}">${esc(x.item.name)}</a></h3><p>${esc(x.place.name)}${sample(x.place)}</p>
      <p class="meta">${x.qty > 1 ? x.qty + ' at ' : ''}${R(x.each)}${x.tax + x.cover ? ', tax and charges ' + R(x.tax + x.cover) : ''}, ${x.travel ? BY[x.mode] + ' ' + R(x.travel) + ' both ways' : 'walk ' + x.km + ' km'}. ${E.openText(x.open, c.when)}.</p>${t ? `<p class="small soft">${t.text}</p>` : ''}</li>`; }).join('')}</ul>`;
  };
  const Dish = () => `<div class="wrap stack"><h1>Find a dish</h1><label class="field"><span class="vh">Dish name</span><input id="q" type="search" data-f="q" value="${esc(st.q)}" placeholder="Fish thali, dosa, tea" autocomplete="off"></label>${tripBar()}<div id="dl">${dishList()}</div></div>`;

  /* ---------- evening plan ---------- */
  function Plan() {
    const P = +st.budget ? E.eveningPlans(S.places, S.items, ctx()) : [], names = ['Snack', 'Dinner', 'Dessert'];
    return `<div class="wrap stack"><button class="back" data-a="back">${icon('back', 20)}Back</button><h1>Evening plan</h1><p>A snack, dinner and dessert within your budget, with short walks between them.</p>${tripBar()}
      ${P.length ? `<div class="stack-l">${P.map(p => `<article class="plan"><div class="row-top"><span class="total num">${R(p.total)}</span><span class="status fits">${icon('tick', 18)}${R(p.left)} left</span></div><ol>${p.stops.map((s, i) => `<li><div><b>${names[i]}: ${esc(s.item.name)}${s.qty > 1 ? ' × ' + s.qty : ''}</b><br><a href="#place-${esc(s.place.id)}">${esc(s.place.name)}</a>${sample(s.place)}${i < 2 ? `<br><span class="small soft">then walk ${p.legs[i]} km, about ${Math.max(1, Math.round(p.legs[i] * 12))} min</span>` : ''}</div><b class="num">${R(s.cost)}</b></li>`).join('')}</ol><p class="soft">${p.travel.cost ? `Getting there and back ${BY[p.travel.mode]}: ${R(p.travel.cost)}.` : 'You can walk there and back.'} Tax is included.</p></article>`).join('')}</div>`
        : `<div class="empty"><h2>No full evening fits yet</h2><p class="soft">Raise the budget, choose “Anything” for food, or pick an evening time when more places are open.</p></div>`}</div>`;
  }

  /* ---------- group budget: pass the phone, nobody sees another person's number ---------- */
  function Group() {
    const g = App.g = App.g || { n: 3, list: [], stage: 'start' }, back = `<button class="back" data-a="back">${icon('back', 20)}Back</button>`;
    if (g.stage === 'start') return `<div class="wrap stack">${back}<h1>Group budget</h1><p>Each person types what they can spend, then passes the phone. The app shows places that suit everyone. It never shows anyone’s number.</p><div class="field"><span class="lab">How many of you?</span><div class="step" style="max-width:220px"><button data-a="gn" data-v="-1" aria-label="One less">−</button><output class="num">${g.n}</output><button data-a="gn" data-v="1" aria-label="One more">+</button></div></div>${startSelect()}<button class="btn wide" data-a="gstart">Start</button><p class="small soft">Nothing typed here is saved or sent.</p></div>`;
    if (g.stage === 'pass') return `<div class="wrap stack" style="text-align:center;padding-top:80px"><h1>Pass the phone to person ${g.list.length + 1}</h1><button class="btn" data-a="gready">I am person ${g.list.length + 1}</button></div>`;
    if (g.stage === 'enter') return `<div class="wrap stack"><h1>Person ${g.list.length + 1} of ${g.n}</h1><label class="field"><span>The most you want to spend today, in ₹</span><input id="gb" inputmode="numeric" maxlength="5" autocomplete="off"></label>${seg('gd', [['any', 'I eat anything'], ['veg', 'Veg only']], 'any', 'Food')}<button class="btn wide" data-a="gsave">${g.list.length + 1 === g.n ? 'Show places' : 'Save and pass the phone'}</button><p class="small soft">Your number is hidden as soon as you press the button.</p></div>`;
    const min = Math.min(...g.list.map(x => x.b)), veg = g.list.some(x => x.d === 'veg'), c = ctx({ people: g.n, budget: min * g.n, diet: 'any' });
    const out = S.places.filter(p => p.status === 'published').map(p => { const a = E.evaluate(p, S.items, c), b = veg ? E.evaluate(p, S.items, { ...c, diet: 'veg' }) : a; if (!a || !b || a.unavailable || b.unavailable || shutNow(a)) return null; const low = Math.max(a.low, b.low) / g.n, high = Math.max(a.high, b.high) / g.n; return low <= min ? { p, a, low, high, sure: high <= min } : null; }).filter(Boolean).sort((a, b) => b.sure - a.sure || a.low - b.low);
    return `<div class="wrap stack">${back}<h1>${out.length ? plural(out.length, 'place') + (out.length === 1 ? ' suits' : ' suit') + ' everyone' : 'No place suits everyone'}</h1>${out.length ? `<ul>${out.slice(0, 10).map(x => `<li class="row"><div class="row-top"><span class="total num">${RG(x.low, x.high)}</span><span class="soft">each</span></div><h3><a href="#place-${esc(x.p.id)}">${esc(x.p.name)}</a>${sample(x.p)}</h3><p class="meta">${esc(x.p.type)} in ${esc(x.p.area)}, going ${BY[x.a.chosen]}.${veg ? ' Has veg meals.' : ''}${x.sure ? '' : ' Choose lower-priced dishes.'}</p></li>`).join('')}</ul>` : '<p>Try again at another time of day, or start from a place closer to food.</p>'}<button class="btn ghost" data-a="greset">Start again</button></div>`;
  }

  /* ---------- food wallet ---------- */
  function Wallet() {
    const w = box.get('wallet', { monthly: 0, log: [] }), x = E.wallet(w, new Date()), log = [...w.log].sort((a, b) => b.date.localeCompare(a.date)), pct = w.monthly ? Math.min(100, x.spent / w.monthly * 100) : 0;
    return `<div class="wrap stack-l"><div class="stack"><button class="back" data-a="back">${icon('back', 20)}Back</button><h1>Food wallet</h1>
      ${w.monthly ? `<div><p class="big num">${R(x.perDay)}</p><p>a day for the next ${plural(x.daysLeft, 'day')}</p></div><div class="meter" role="img" aria-label="${Math.round(pct)}% of the month’s money spent"><i style="width:${pct}%"></i></div><p>${R(x.spent)} spent, ${x.left >= 0 ? R(x.left) + ' left' : R(-x.left) + ' over'} from ${R(w.monthly)} this month.</p>${x.perDay ? `<button class="btn" data-a="wuse" data-v="${x.perDay}">Use ${R(x.perDay)} as today’s budget</button>` : ''}` : '<p>Set what you can spend on food each month. You will see how much that leaves for each day.</p>'}</div>
      <form data-s="wset" class="stack-s"><label class="field"><span>Money for food each month, in ₹</span><input name="m" inputmode="numeric" maxlength="6" value="${w.monthly || ''}" required></label><button class="btn ghost">Save monthly amount</button></form>
      <form data-s="wadd" class="stack-s"><h2>Add what you spent</h2><div class="grid2"><label class="field"><span>Amount, in ₹</span><input name="a" inputmode="numeric" maxlength="6" required></label><label class="field"><span>Date</span><input name="d" type="date" value="${Store.today()}" required></label></div><label class="field"><span>Where (if you like)</span><input name="t" maxlength="60"></label><button class="btn ghost">Add</button></form>
      ${log.length ? `<section><h2>Spent so far</h2>${log.slice(0, 40).map(l => `<div class="dish"><div class="n"><b>${esc(l.note || 'Food')}</b><p class="small soft">${niceDate(l.date)}</p></div><div class="p num">${R(l.amount)}</div><button class="iconbtn" data-a="wdel" data-id="${esc(l.id)}" aria-label="Remove ${esc(l.note || 'this')}, ${R(l.amount)}">${icon('trash', 20)}</button></div>`).join('')}</section>` : ''}<p class="small soft">Only you can see this. It stays on this device.</p></div>`;
  }

  /* ---------- monthly price report ---------- */
  const reportRows = App.reportRows = () => { const z = App.zone || '', ids = new Set(S.places.filter(p => !z || p.zone === z).map(p => p.id)); return [...E.usualPrices(S.places.filter(p => ids.has(p.id)), S.items.filter(i => ids.has(i.placeId)), S.settings, new Date(), 30).values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)); };
  function Report() {
    const r = reportRows(), ok = r.filter(x => x.enough), soon = r.filter(x => !x.enough && x.n >= 2).slice(0, 8), max = Math.max(...ok.map(x => x.max), 1), month = new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    return `<div class="wrap stack"><button class="back" data-a="back">${icon('back', 20)}Back</button><h1>Goa Plate Price</h1><p>Usual menu prices in ${month}. A dish appears after ${S.settings.fairMin} places have a price checked in the last 30 days.</p>
      <label class="field"><span>Area</span><select data-f="zone">${opt('', 'All areas', App.zone || '')}${Object.entries(S.settings.zones || {}).map(([k, n]) => opt(k, n, App.zone)).join('')}</select></label>
      ${S.places.some(p => p.sample) ? '<p class="flag">These numbers come from sample places. Do not share them as real prices.</p>' : ''}
      ${ok.length ? `<table class="bars"><thead class="vh"><tr><th>Dish</th><th>Usual price</th></tr></thead><tbody>${ok.map(x => `<tr><td style="width:72%"><b>${esc(x.name)}</b> <span class="small soft">${x.n} places, ${RG(x.min, x.max)}</span><div class="track" aria-hidden="true"><i style="left:${x.min / max * 100}%;width:${(x.max - x.min) / max * 100}%"></i><b style="left:${x.median / max * 100}%"></b></div></td><td><span class="total num" style="font-size:28px">${R(x.median)}</span></td></tr>`).join('')}</tbody></table><button class="btn ghost" data-a="sharereport">${icon('share', 20)}Save as a picture</button>` : `<div class="empty"><h2>Not enough prices yet</h2><p class="soft">Each dish needs ${S.settings.fairMin} checked prices in this area.</p></div>`}
      ${soon.length ? `<section><h2>Almost there</h2>${soon.map(x => `<p>${esc(x.name)}: ${x.n} of ${S.settings.fairMin} prices</p>`).join('')}</section>` : ''}</div>`;
  }

  /* ---------- more, account, about ---------- */
  const More = () => `<div class="wrap stack"><h1>More</h1><ul class="menu">${[['plan', 'plan', 'Evening plan', 'Snack, dinner and dessert within one budget'], ['group', 'group', 'Group budget', 'Everyone types a number, nobody sees it'], ['wallet', 'wallet', 'Food wallet', 'Your monthly food money, day by day'], ['report', 'report', 'Goa Plate Price', 'What common dishes usually cost here'], ['suggest', 'add', 'Add a place', 'Send a menu we do not have yet'], ['account', 'user', 'Your account', S.me ? 'Signed in as ' + S.me.name : 'Sign in, points and updates you sent'], ...(S.me && S.me.admin ? [['admin', 'shield', 'Admin', 'Places, prices, fares and updates to check']] : []), ['about', 'info', 'How costs are worked out', 'Fares, tax, sources and your privacy']].map(([h, i, t, d]) => `<li><a href="#${h}">${icon(i, 28)}<span><b>${t}</b><span class="soft">${esc(d)}</span></span></a></li>`).join('')}</ul>
    <label class="field"><span>Screen colours</span><select data-f="theme">${[['', 'Same as my phone'], ['light', 'Light, best in sunlight'], ['dark', 'Dark']].map(([v, t]) => opt(v, t, box.get('theme', ''))).join('')}</select></label></div>`;
  const KIND = App.KIND = { confirm: 'Price is right', price: 'New price', correction: 'Correction', photo: 'Menu photo', place: 'New place', bill: 'Prices from a bill' };
  function Account() {
    const mine = S.subs.filter(s => S.shared ? s.who === 'You' : !S.me || s.who === S.me.name || s.who === 'You'), W = { pending: 'Waiting for a check', approved: 'Approved', rejected: 'Not used' };
    const pts = S.shared ? (S.me || {}).points || 0 : mine.filter(s => s.status === 'approved').reduce((t, s) => t + (Store.POINTS[s.kind] || 1), 0);
    const inBox = S.shared ? (S.me ? '' : `<p>Sign in to send prices and menu photos. Looking around needs no account.</p><button class="btn wide" data-a="google">Continue with Google</button><details><summary>Admin sign-in</summary><form data-s="email" class="stack-s"><label class="field"><span>Email</span><input name="e" type="email" autocomplete="username" required></label><label class="field"><span>Password</span><input name="p" type="password" autocomplete="current-password" required></label><button class="btn">Sign in</button></form></details>`)
      : `<p class="flag">This is a demo. Changes stay on this device and nobody else sees them. The README shows how to connect a shared database and real sign-in.</p>${S.me ? '' : '<button class="btn" data-a="demo">Open the admin demo</button>'}`;
    return `<div class="wrap stack"><button class="back" data-a="back">${icon('back', 20)}Back</button><h1>${S.me ? esc(S.me.name) : 'Your account'}</h1>${inBox}
      ${S.me ? `<div class="btns">${S.me.admin ? '<a class="btn" href="#admin">Open admin</a>' : ''}<button class="btn ghost" data-a="out">Sign out</button></div>` : ''}
      <section><h2>${plural(pts, 'point')}</h2><p class="soft">You earn points when an update you sent is approved.</p></section>
      <section><h2>Updates you sent</h2>${mine.length ? mine.map(s => `<div class="item"><b>${KIND[s.kind]}</b> ${esc((Store.place(s.placeId) || {}).name || s.payload.name || '')}<p class="small soft">${niceDate(s.at.slice(0, 10))}. ${W[s.status]}${s.note ? ': ' + esc(s.note) : ''}</p></div>`).join('') : '<p class="soft">Nothing yet. Open a place and check a price to start.</p>'}</section>
      <section class="stack-s"><h2>Your data</h2><p class="soft">Your budget, wallet and bills stay on this device.</p><button class="btn danger" data-a="wipe">Delete my data from this device</button></section></div>`;
  }
  function About() {
    const t = S.settings.taxi, b = S.settings.bus;
    return `<div class="wrap prose"><button class="back" data-a="back">${icon('back', 20)}Back</button><h1>How costs are worked out</h1>
      <p style="margin-top:12px">Total = food + tax and charges + travel both ways. The low end is the cheapest meal for everyone. The high end is a typical meal.</p>
      <ul style="margin-top:12px"><li><b>Fits budget:</b> even the high end is within your money.</li><li><b>Tight fit:</b> only the low end is within your money.</li><li><b>Over budget:</b> even the low end is more than you have.</li></ul>
      <h2>Travel</h2><ul><li><b>Distance</b> is a straight line × ${S.settings.roadFactor}. The real road can be longer or shorter.</li><li><b>Taxi, each way:</b> ${R(t.s1)} up to ${t.s1Km} km, ${R(t.s2)} up to ${t.s2Km} km, then ${R(t.perKm)} a km. Official fare, effective ${esc(t.effective)}. Up to ${t.seats} people in one taxi. ${t.nightOn ? `Night fares add ${t.nightPct}%.` : 'Night charges are not added.'} Actual fare may vary.</li><li><b>Bus, each person, each way:</b> ${R(b.s1)} up to ${b.s1Km} km, ${R(b.s1 + b.s2)} up to ${b.s2Km} km, then ${R(b.step)} more for every ${b.stepKm} km. A student ID halves it on Kadamba buses only. AC electric buses cost ₹5 more.</li><li><b>Your two-wheeler:</b> ₹${S.settings.ownPerKm} a km for fuel, two people on each.</li></ul>
      <h2>Tax and charges</h2><ul><li>Most restaurants charge 5% GST. Some hotel restaurants charge 18%. Air conditioning makes no difference.</li><li>A service charge is voluntary, so it is never added.</li><li>Alcohol is taxed separately and is never part of a total.</li></ul>
      <h2>Prices</h2><ul><li>Each price shows its date and where it came from. A price from a bill is the strongest.</li><li>“Usual price” needs at least ${S.settings.fairMin} checked prices from the last ${S.settings.fairDays} days.</li><li>Prices older than ${S.settings.staleDays} days are marked.</li></ul>
      <h2>Your privacy</h2><ul><li>Your location is used only to measure distance. It is not saved or sent to us.</li><li>Bill photos are read on your phone and never uploaded.</li><li>Your wallet and group budgets stay on this device.</li><li>If you sign in, we keep your account and the updates you send. You can ask the site owner to delete them.</li><li>The map loads from OpenFreeMap, so they see your internet address when you open it.</li></ul>
      <h2>Sources</h2><ul><li>Taxi and bus fares: Goa government notifications. Last bus: Kadamba’s own list. Both checked December 2026.</li><li>Map: OpenFreeMap © OpenMapTiles, data from OpenStreetMap.</li></ul></div>`;
  }
  const Suggest = () => `<div class="wrap stack"><button class="back" data-a="back">${icon('back', 20)}Back</button><h1>Add a place</h1><p>Send the name and a clear photo of the menu. It shows on jsr after an admin checks it.</p>${needSign()}<form data-s="suggest" class="stack"><label class="field"><span>Name of the place</span><input name="name" maxlength="80" required></label><div class="grid2"><label class="field"><span>Area</span><input name="area" maxlength="60" placeholder="Farmagudi" required></label><label class="field"><span>Kind</span><select name="type">${TYPES.map(t => opt(t, t)).join('')}</select></label></div><label class="field"><span>How to find it</span><input name="note" maxlength="200" placeholder="Opposite the college gate"></label><label class="field"><span>Menu photo</span><input name="photo" type="file" accept="image/*"></label><label class="check"><input type="checkbox" name="owner"><span>I own or manage this place, and these details are true</span></label><button class="btn wide">Send for checking</button></form></div>`;
  const needSign = () => S.shared && !S.me ? '<p class="flag">You need to <a href="#account">sign in</a> before you send this.</p>' : '';

  /* ---------- pop-ups for updates ---------- */
  const send = async (x, msg) => { try { await Store.backend.submit(x); sheet.close(); toast(msg || 'Sent. An admin will check it.'); } catch (e) { toast(e.message); } };
  App.send = send;
  const updSheet = id => { const i = S.items.find(x => x.id === id); sheet.open(`<h2>${esc(i.name)}</h2>${needSign()}<p>We have ${R(i.price)}. ${ago(i.checked)}.</p><button class="btn wide" data-a="okprice" data-id="${esc(id)}">Yes, it is still ${R(i.price)}</button><form data-s="newprice" data-id="${esc(id)}" class="stack-s"><label class="field"><span>Or type the new price, in ₹</span><input name="p" inputmode="numeric" maxlength="5" required></label><label class="check"><input type="checkbox" name="owner"><span>I own or manage this place, and this price is true</span></label><button class="btn ghost wide">Send new price</button></form><button class="btn plain wide" data-a="close">Cancel</button>`); };
  const photoSheet = id => sheet.open(`<h2>Send a menu photo</h2>${needSign()}<p>Take a clear photo of the menu only. No people or bills, please.</p><form data-s="photo" data-id="${esc(id)}" class="stack"><label class="field"><span>Photo</span><input name="photo" type="file" accept="image/*" required></label><button class="btn wide">Send for checking</button></form><button class="btn plain wide" data-a="close">Cancel</button>`);
  const fixSheet = id => sheet.open(`<h2>Suggest a correction</h2>${needSign()}<form data-s="fix" data-id="${esc(id)}" class="stack"><label class="field"><span>What should change?</span><textarea name="text" maxlength="600" required placeholder="We open at 12 on Sundays"></textarea></label><label class="field"><span>How can we check it? (phone or link, if you like)</span><input name="contact" maxlength="120"></label><label class="check"><input type="checkbox" name="owner"><span>I own or manage this place, and this is true</span></label><button class="btn wide">Send for checking</button></form><button class="btn plain wide" data-a="close">Cancel</button>`);

  /* ---------- pictures to share ---------- */
  async function picture(draw, name, title) {
    await document.fonts.ready; const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'), k = '#7A0F3A', ink = '#2A0A1A';
    g.fillStyle = '#FFFCFC'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#F7CBD6'; g.fillRect(0, 0, 1080, 560);
    const T = (t, x, y, size, w = 500, col = ink, al = 'left', max = 940) => { g.fillStyle = col; g.textAlign = al; let s = size; do { g.font = `${w} ${s}px Anek, sans-serif`; s -= 2; } while (g.measureText(t).width > max && s > 18); g.fillText(t, x, y); };
    draw(g, T, k, ink); T('jsr', 70, 1275, 72, 800, k); T('Estimate, ' + niceDate(Store.today()), 1010, 1270, 34, 500, '#694256', 'right', 700);
    c.toBlob(b => UI.saveFile(name, b, title), 'image/png');
  }
  function sharePlan() {
    const v = App.view, p = Store.place(v.id), c = ctx(), r = E.evaluate(p, S.items, c), m = r.meals[Math.min(v.meal, r.meals.length - 1)], ch = E.charges(p, m.food, c), go = r.options[v.mode], tot = ch.food + ch.tax + ch.cover + go.cost;
    picture((g, T, k) => { T(p.name, 70, 130, 64, 750); T(`${p.sample ? 'SAMPLE place, ' : ''}${p.type} in ${p.area}`, 70, 185, 36); T(R(tot), 60, 410, 230, 800); T(`for ${ppl()}, everything included`, 70, 490, 42, 600);
      let y = 650; const ln = (a, b) => { T(a, 70, y, 42, 500, '#2A0A1A', 'left', 700); T(b, 1010, y, 42, 700, '#2A0A1A', 'right', 230); y += 72; }; m.lines.slice(0, 4).forEach(l => ln(l.item.name + (l.qty > 1 ? ' × ' + l.qty : ''), R(l.cost))); if (ch.food > m.food) ln('Minimum order', '+' + R(ch.food - m.food)); ln(p.taxIncluded ? 'Tax (in the prices)' : 'GST ' + p.gst + '%', R(ch.tax)); if (ch.cover) ln('Entry charge', R(ch.cover)); ln(WAY[v.mode] + ', both ways', R(go.cost)); }, 'jsr-plan.png', 'Our plan: ' + p.name);
  }
  function shareReport() { const r = reportRows().filter(x => x.enough).slice(0, 7), smp = S.places.some(p => p.sample); picture((g, T) => { T('Goa Plate Price', 70, 170, 96, 800); T(new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) + (App.zone ? ', ' + S.settings.zones[App.zone] : ''), 70, 240, 48, 600); T('Usual menu price', 70, 380, 48, 600); T(smp ? 'SAMPLE DATA, not real prices' : 'From menus and bills checked in the last 30 days', 70, 450, 38); let y = 660; r.forEach(x => { T(x.name, 70, y, 54, 600, '#2A0A1A', 'left', 620); T(R(x.median), 1010, y, 66, 800, '#7A0F3A', 'right', 300); y += 84; }); }, 'goa-plate-price.png', 'Goa Plate Price'); }

  /* ---------- moving between screens ---------- */
  const TABS = [['find', 'Eat', 'find'], ['dish', 'Dishes', 'dish'], ['map', 'Map', 'map'], ['bill', 'Check bill', 'bill'], ['more', 'More', 'more']];
  const PAGES = { find: Find, dish: Dish, map: () => Maps.page(), bill: a => Bill.page(a), more: More, plan: Plan, group: Group, wallet: Wallet, report: Report, account: Account, about: About, suggest: Suggest, place: Place, admin: a => Admin.page(a) };
  const parse = () => { const h = location.hash.slice(1) || 'find', i = h.indexOf('-'); return i < 0 ? [h, ''] : [h.slice(0, i), h.slice(i + 1)]; };
  const pos = {}; let cur = '', depth = 0;
  function draw(keepPos) {
    const [n, a] = parse(), page = PAGES[n] || Find, tab = ({ place: 'find', plan: 'more', group: 'more', wallet: 'more', report: 'more', account: 'more', about: 'more', suggest: 'more', admin: 'more' })[n] || n, y = window.scrollY;
    if (n !== 'map') { Maps.stop(); App.picking = null; }
    $('#main').innerHTML = page(a); $('.tabs').innerHTML = TABS.map(([h, t, i]) => `<a href="#${h}"${tab === h ? ' aria-current="page"' : ''}>${icon(i)}${t}</a>`).join('');
    $('.acct').textContent = S.me ? (S.me.admin ? 'Admin' : 'Account') : 'Sign in'; $('.acct').href = S.me && S.me.admin ? '#admin' : '#account';
    $('#notice').innerHTML = S.offline ? '<p>You are offline. These are the last prices we saved.</p>' : S.places.some(p => p.sample) && n !== 'admin' ? '<p>Demo: the restaurants here are made up.</p>' : '';
    const h1 = $('#main h1'); document.title = n === 'find' || !h1 ? 'jsr' : h1.textContent.replace(/\s*Sample$/, '') + ' - jsr';
    document.body.classList.toggle('body-map', n === 'map'); if (n === 'map') Maps.start(); if (n === 'admin' && Admin.after) Admin.after(a); if (keepPos) window.scrollTo(0, y);
  }
  App.draw = () => draw(true); App.go = h => { location.hash = h; };
  addEventListener('hashchange', e => { pos[cur] = App.leaveY || 0; sheet.close(); cur = location.hash; const back = App.goingBack; App.goingBack = false; if (!back) depth++; draw(); window.scrollTo(0, back ? pos[cur] || 0 : 0); if (!back) $('#main').focus({ preventScroll: true }); });
  addEventListener('popstate', () => { App.goingBack = !App.linkClick; App.linkClick = false; });
  addEventListener('scroll', () => { App.leaveY = window.scrollY; }, { passive: true });
  const refresh = typing => { keep(); const n = parse()[0]; if (n === 'find') { syncPocket(typing); $('#results').innerHTML = results(); } else if (n === 'dish') { const b = $('#dl'); b.innerHTML = dishList(); const t = $('.trip'); if (t) t.outerHTML = tripBar(); } else draw(true); };
  App.refresh = refresh;
  const setBudget = (v, typing) => { st.budget = Math.max(0, Math.min(999999, parseInt(String(v).replace(/\D/g, ''), 10) || 0)); st.notes = greedy(st.budget); App.all = false; refresh(typing); };

  function locate(ok) { if (!navigator.geolocation) return toast('This browser cannot share a location. Choose a place from the list.'); toast('Finding you…'); navigator.geolocation.getCurrentPosition(p => ok({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }), () => toast('Location is off or blocked. Choose a place from the list.'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }); }
  App.locate = locate;
  const reFields = () => $$('#mf').forEach(m => m.innerHTML = moreFields());
  function setField(f, el) {
    const v = el.type === 'checkbox' ? el.checked : el.value;
    if (f === 'budget') return setBudget(v, true);
    if (f === 'q') { st.q = v; const d = $('#dl'); if (d) d.innerHTML = dishList(); return; }
    if (f === 'start') {
      if (v === 'keep') return; const reset = () => { el.innerHTML = $('select', Object.assign(document.createElement('div'), { innerHTML: startSelect() })).innerHTML; };
      if (v === 'gps') { reset(); return locate(p => { st.start = { id: 'me', name: 'My location', ...p }; toast('Using your location'); draw(true); keep(); }); }
      if (v === 'map') { reset(); sheet.close(); App.picking = 'start'; return App.go('map'); }
      st.start = v; return refresh();
    }
    if (f === 'atMode') { st.at = v ? localIso(new Date()) : ''; reFields(); return refresh(); }
    if (f === 'at') { st.at = v; return refresh(); }
    if (f === 'way') { App.view.mode = v; return draw(true); }
    if (f === 'meal') { App.view.meal = +v; return draw(true); }
    if (f === 'zone') { App.zone = v; return draw(true); }
    if (f === 'theme') { box.set('theme', v); return theme(); }
    if (f === 'gd') return;
    st[f] = v; App.view = null; App.all = false; refresh();
  }
  const theme = () => { const t = box.get('theme', ''); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };

  const ACT = {
    note(b) { const d = +b.dataset.v; st.notes = { ...st.notes, [d]: (st.notes[d] || 0) + 1 }; st.budget = Math.min(999999, (+st.budget || 0) + d); App.all = false; refresh(); const n = $(`.note[data-v="${d}"]`); if (n) n.focus({ preventScroll: true }); },
    clear() { st.budget = 0; st.notes = {}; refresh(); }, ppl(b) { st.people = Math.max(1, Math.min(20, st.people + +b.dataset.v)); App.view = null; refresh(); $$('[data-ppl]').forEach(o => o.textContent = st.people); },
    reset() { Object.assign(st, { diet: 'any', type: '', openOnly: false, mode: 'auto', at: '' }); App.draw(); keep(); }, all() { App.all = true; refresh(); }, trip: tripSheet, close: () => sheet.close(),
    back() { if (depth > 0) { depth--; history.back(); } else App.go('find'); },
    q(b) { st.q = b.dataset.v; $('#q').value = st.q; $('#dl').innerHTML = dishList(); }, share: sharePlan, sharereport: shareReport,
    checking(b) { App.checking = App.checking === b.dataset.id ? null : b.dataset.id; draw(true); }, upd: b => updSheet(b.dataset.id), photo: b => photoSheet(b.dataset.id), fix: b => fixSheet(b.dataset.id),
    okprice(b) { const i = S.items.find(x => x.id === b.dataset.id); return send({ kind: 'confirm', placeId: i.placeId, itemId: i.id, payload: { price: i.price, name: i.name } }, 'Thanks. Sent for checking.'); },
    gn(b) { App.g.n = Math.max(2, Math.min(12, App.g.n + +b.dataset.v)); draw(true); }, gstart() { App.g.list = []; App.g.stage = 'enter'; draw(); }, gready() { App.g.stage = 'enter'; draw(); $('#gb').focus(); }, greset() { App.g = null; draw(); },
    gsave() { const v = parseInt($('#gb').value.replace(/\D/g, ''), 10); if (!v) return toast('Type an amount first.'); App.g.list.push({ b: v, d: $('input[name=gd]:checked').value }); App.g.stage = App.g.list.length >= App.g.n ? 'done' : 'pass'; draw(); },
    wuse(b) { setBudget(b.dataset.v); App.go('find'); }, async wdel(b) { const w = box.get('wallet', { log: [] }); w.log = w.log.filter(x => x.id !== b.dataset.id); box.set('wallet', w); draw(true); toast('Removed'); },
    async demo() { await Store.backend.demo(true); App.go('admin'); }, async out() { await Store.backend.signOut(); App.go('find'); draw(); toast('Signed out'); }, async google() { try { await Store.backend.google(); } catch (e) { toast(e.message); } },
    async wipe() { if (!await ask('Delete your data?', 'This removes your budget, wallet, bills and demo changes from this device. It cannot be undone.', 'Delete', true)) return; ['trip', 'wallet', 'data', 'me', 'cache', 'theme'].forEach(k => box.del(k)); Object.assign(st, JSON.parse(JSON.stringify(DEF))); if (!S.shared) await Store.load(); theme(); App.go('find'); draw(); toast('Deleted'); }
  };
  const SUB = {
    wset(f) { const w = box.get('wallet', { log: [] }); w.monthly = parseInt(f.m.value.replace(/\D/g, ''), 10) || 0; box.set('wallet', w); draw(true); toast('Saved'); },
    wadd(f) { const a = parseInt(f.a.value.replace(/\D/g, ''), 10); if (!a) return toast('Type an amount first.'); const w = box.get('wallet', { monthly: 0, log: [] }); w.log.push({ id: Store.uid(), date: f.d.value, amount: a, note: f.t.value.trim() }); box.set('wallet', w); draw(true); toast('Added'); },
    newprice(f) { const i = S.items.find(x => x.id === f.dataset.id), p = parseInt(f.p.value.replace(/\D/g, ''), 10); if (!p) return toast('Type the new price first.'); return send({ kind: 'price', placeId: i.placeId, itemId: i.id, payload: { price: p, was: i.price, name: i.name, owner: f.owner.checked } }); },
    async photo(f) { try { await send({ kind: 'photo', placeId: f.dataset.id, payload: {}, photo: await UI.photo(f.photo.files[0], S.shared ? 1600 : 1000, S.shared ? .82 : .7) }); } catch (e) { toast(e.message); } },
    fix(f) { return send({ kind: 'correction', placeId: f.dataset.id, payload: { text: f.text.value.trim(), contact: f.contact.value.trim(), owner: f.owner.checked } }); },
    async suggest(f) { try { const ph = f.photo.files[0] ? await UI.photo(f.photo.files[0], S.shared ? 1600 : 1000, S.shared ? .82 : .7) : null; await send({ kind: 'place', payload: { name: f.name.value.trim(), area: f.area.value.trim(), type: f.type.value, note: f.note.value.trim(), owner: f.owner.checked }, photo: ph }); f.reset(); } catch (e) { toast(e.message); } },
    async email(f) { try { await Store.backend.email(f.e.value.trim(), f.p.value); toast('Signed in'); App.go(S.me && S.me.admin ? 'admin' : 'account'); draw(); } catch (e) { toast(e.message); } }
  };
  Object.assign(ACT, Bill.act, Maps.act, Admin.act); Object.assign(SUB, Bill.sub, Admin.sub);

  document.addEventListener('click', async e => { const l = e.target.closest('a[href^="#"]'); if (l) App.linkClick = true; const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = ACT[b.dataset.a]; if (!f) return; if (b.tagName !== 'INPUT') e.preventDefault(); try { await f(b, e); } catch (x) { if (!x.plain) console.error(x); toast(x.message || 'That did not work. Try again.'); } });
  document.addEventListener('input', e => { const f = e.target.dataset && e.target.dataset.f; if (f === 'budget' || f === 'q') setField(f, e.target); if (e.target.dataset && e.target.dataset.i) (Bill.input(e.target), Admin.input(e.target)); });
  document.addEventListener('change', e => { const f = e.target.dataset && e.target.dataset.f; if (f && f !== 'budget' && f !== 'q') setField(f, e.target); if (e.target.dataset && e.target.dataset.c) { const h = Bill.change[e.target.dataset.c] || Maps.change[e.target.dataset.c] || Admin.change[e.target.dataset.c]; if (h) Promise.resolve(h(e.target)).catch(x => toast(x.message)); } });
  document.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, h = SUB[f.dataset.s]; if (!h) return; const b = $('button:not([type=button])', f); if (b) b.disabled = true; try { await h(f); } catch (x) { if (!x.plain) console.error(x); toast(x.message || 'That did not work. Try again.'); } finally { if (b) b.disabled = false; } });
  document.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.d) App.open[e.target.dataset.d] = e.target.open; }, true);
  $('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) sheet.close(); });
  $('#sheet').addEventListener('close', () => { if (parse()[0] !== 'find') return; const p = $('.pocket'); if (p) syncPocket(); });

  (async () => {
    theme(); $('.logo').textContent = JSR.name; cur = location.hash;
    if (S.shared && Store.backend.cached()) draw();
    try { await Store.load(); const a = document.activeElement; if (a && a.matches('input,textarea') && parse()[0] === 'find') { syncPocket(true); $('#results').innerHTML = results(); } else draw(true); } catch (e) { console.error(e); $('#main').innerHTML = `<div class="wrap stack"><h1>Places did not load</h1><p>Check your internet and try again.</p><button class="btn" onclick="location.reload()">Try again</button></div>`; }
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
  })();
})();
