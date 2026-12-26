/* jsr cost engine: pure functions, no page code. Used by the site and by tests/engine.test.js */
(function (root) {
  'use strict';

  const DEFAULT_SETTINGS = {
    taxi: { s1Km: 3, s1: 300, s2Km: 8, s2: 430, perKm: 26, seats: 4, nightOn: false, nightPct: 35, nightFrom: '23:00', nightTo: '05:00', effective: '25 Sep 2026' },
    bus: { s1Km: 3, s1: 10, s2Km: 8, s2: 5, stepKm: 8, step: 5, studentPct: 50, effective: '28 Jan 2026' },
    ownPerKm: 2.5,
    roadFactor: 1.3,
    walkMaxKm: 1.5,
    staleDays: 30,
    fairMin: 5,
    fairDays: 90,
    stayMin: 75,
    alcoholTax: null
  };

  const rupee = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const range = (a, b) => Math.round(a) === Math.round(b) ? rupee(a) : rupee(a) + '–' + rupee(b);
  const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const pad = n => String(n).padStart(2, '0');
  const clock = t => { const m = typeof t === 'number' ? ((t % 1440) + 1440) % 1440 : mins(t); const h = Math.floor(m / 60), r = m % 60; return ((h + 11) % 12 + 1) + (r ? ':' + pad(r) : '') + (h < 12 ? ' am' : ' pm'); };
  const dayKey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const daysBetween = (iso, now) => { if (!iso) return null; const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(y, m - 1, d)) / 864e5); };
  const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

  /* ---------- distance and travel ---------- */
  function straightKm(a, b) {
    const R = 6371, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const roadKm = (a, b, s) => Math.round(straightKm(a, b) * s.roadFactor * 10) / 10;

  function taxiFare(km, s, atMin) {
    const t = s.taxi;
    let f = km <= t.s1Km ? t.s1 : km <= t.s2Km ? t.s2 : t.s2 + Math.ceil((km - t.s2Km) * t.perKm - 1e-9);
    if (t.nightOn && atMin != null) {
      const a = mins(t.nightFrom), b = mins(t.nightTo), m = ((atMin % 1440) + 1440) % 1440;
      if (a > b ? (m >= a || m < b) : (m >= a && m < b)) f = Math.round(f * (1 + t.nightPct / 100));
    }
    return f;
  }
  function busFare(km, s) {
    const b = s.bus;
    if (km <= b.s1Km) return b.s1;
    if (km <= b.s2Km) return b.s1 + b.s2;
    return b.s1 + b.s2 + Math.ceil((km - b.s2Km) / b.stepKm - 1e-9) * b.step;
  }
  function zoneOf(pt, starts, maxKm = 1.8) {
    if (pt.zone) return pt.zone;
    let best = null, d = Infinity;
    for (const z of starts || []) { const k = straightKm(pt, z); if (k < d) { d = k; best = z; } }
    return d <= maxKm ? (best.zone || best.id) : null;
  }
  function findRoute(from, to, routes) {
    if (!from || !to || from === to) return null;
    for (const r of routes || []) {
      if (r.active === false) continue;
      if (r.a === from && r.b === to) return { ...r, lastBack: r.lastBA || null };
      if (r.b === from && r.a === to) return { ...r, lastBack: r.lastAB || null };
    }
    return null;
  }

  /* Return trip cost for the whole group, one entry per way of travelling */
  function travelOptions(place, ctx) {
    const s = ctx.settings, n = ctx.people, km = roadKm(ctx.start, place, s);
    const now = ctx.when.getHours() * 60 + ctx.when.getMinutes();
    const out = {};
    out.walk = { mode: 'walk', cost: 0, ok: km <= s.walkMaxKm, min: Math.round(km * 12), why: km <= s.walkMaxKm ? '' : 'Too far to walk' };
    const taxis = Math.ceil(n / s.taxi.seats), tMin = Math.round(km * 2.5) + 3;
    const back = now + tMin + s.stayMin;
    out.taxi = { mode: 'taxi', cost: (taxiFare(km, s, now) + taxiFare(km, s, back)) * taxis, ok: true, min: tMin, vehicles: taxis };
    const bikes = Math.ceil(n / 2);
    out.own = { mode: 'own', cost: Math.round(km * 2 * s.ownPerKm) * bikes, ok: true, min: Math.round(km * 2.5) + 2, vehicles: bikes };
    const from = zoneOf(ctx.start, ctx.starts), to = place.zone || zoneOf(place, ctx.starts), r = findRoute(from, to, ctx.routes);
    if (r) {
      let each = r.fare != null && r.fare !== '' ? +r.fare : busFare(km, s);
      if (ctx.student) each = each * (1 - s.bus.studentPct / 100);
      const bMin = Math.round(km * 3.5) + 10, end = now + bMin + s.stayMin;
      const missed = r.lastBack ? end > mins(r.lastBack) : false;
      out.bus = { mode: 'bus', cost: Math.round(each * 2 * n), ok: !missed, min: bMin, lastBack: r.lastBack, missed, route: r, why: missed ? 'You may miss the last bus back' : '' };
    } else {
      out.bus = { mode: 'bus', cost: null, ok: false, min: null, why: from && to && from === to ? 'Same area, no bus needed' : 'No bus route checked yet' };
    }
    return { km, options: out };
  }

  /* ---------- opening hours: {0:[["11:00","15:00"]], ...}, 0 = Sunday, [] = closed ---------- */
  function openState(place, at) {
    const h = place.hours;
    if (!h) return { known: false, open: null };
    const m = at.getHours() * 60 + at.getMinutes(), d = at.getDay();
    const spans = k => (h[k] || []).map(([a, b]) => { const x = mins(a), y = mins(b); return [x, y <= x ? y + 1440 : y]; });
    for (const [a, b] of spans((d + 6) % 7)) if (b > 1440 && m < b - 1440) return { known: true, open: true, closes: b - 1440 };
    for (const [a, b] of spans(d)) if (m >= a && m < b) return { known: true, open: true, closes: b % 1440 };
    for (let i = 0; i < 8; i++) {
      const next = spans((d + i) % 7).map(x => x[0]).filter(a => i > 0 || a > m).sort((x, y) => x - y)[0];
      if (next != null) return { known: true, open: false, opens: next, inDays: i };
    }
    return { known: true, open: false, opens: null };
  }
  const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function openText(st, at) {
    if (!st.known) return 'Hours not checked yet';
    if (st.open) return 'Open until ' + clock(st.closes);
    if (st.opens == null) return 'Closed';
    return 'Closed, opens ' + clock(st.opens) + (st.inDays === 0 ? '' : st.inDays === 1 ? ' tomorrow' : ' on ' + DAY[(at.getDay() + st.inDays) % 7]);
  }

  /* ---------- timed offers (food only) ---------- */
  function offerAt(place, at) {
    const m = at.getHours() * 60 + at.getMinutes(), d = at.getDay(), key = dayKey(at);
    let best = null;
    for (const o of place.offers || []) {
      if (o.until && key > o.until) continue;
      if (o.days && o.days.length && !o.days.includes(d)) continue;
      if (m >= mins(o.from) && m < mins(o.to) && (!best || o.pct > best.pct)) best = o;
    }
    return best;
  }
  function priceOf(item, ctx, offer) {
    let p = ctx.student && item.studentPrice ? +item.studentPrice : +item.price;
    if (offer && !item.alcohol) p = Math.round(p * (1 - offer.pct / 100));
    return p;
  }

  /* ---------- meals ---------- */
  const dietOk = (i, diet) => diet === 'veg' ? !!i.veg : diet === 'nonveg' ? !i.veg : true;
  function meals(place, items, ctx, offer) {
    const n = ctx.people, live = items.filter(i => i.placeId === place.id && !i.alcohol);
    const line = i => { const q = Math.ceil(n / (i.serves || 1)), p = priceOf(i, ctx, offer); return { item: i, qty: q, each: p, cost: q * p }; };
    const mains = live.filter(i => i.cat === 'main' && dietOk(i, ctx.diet)).map(line).sort((a, b) => a.cost - b.cost);
    if (!mains.length) return null;
    const pick = (cats, vegOnly) => live.filter(i => cats.includes(i.cat) && (!vegOnly || i.veg)).map(line).sort((a, b) => a.cost - b.cost);
    const veg = ctx.diet === 'veg', drinks = pick(['drink'], veg), sides = pick(['side', 'starter'], veg), sweets = pick(['dessert'], veg);
    const sum = l => l.reduce((t, x) => t + x.cost, 0);
    const a = [mains[0]]; if (ctx.drink && drinks[0]) a.push(drinks[0]);
    const mid = mains[Math.floor(mains.length / 2)], b = [mid];
    const extra = drinks.length ? drinks[Math.floor(drinks.length / 2)] : sides[0];
    if (extra) b.push(extra);
    const c = [...b, ...(sweets[0] ? [sweets[0]] : sides[0] && !b.includes(sides[0]) ? [sides[0]] : [])];
    const out = [{ name: 'Lowest-cost meal', lines: a, food: sum(a) }];
    if (sum(b) > sum(a)) out.push({ name: 'Typical meal', lines: b, food: sum(b) });
    if (c.length > b.length) out.push({ name: 'With something extra', lines: c, food: sum(c), optional: true });
    return out;
  }
  function charges(place, food, ctx) {
    const x = place.extras || {}, f = Math.max(food, +x.minOrder || 0);
    return { food: f, tax: place.taxIncluded ? 0 : Math.round(f * (+place.gst || 0) / 100), cover: (+x.cover || 0) * ctx.people };
  }

  /* ---------- one place, one search ---------- */
  function evaluate(place, items, ctx) {
    const { km, options } = travelOptions(place, ctx);
    const arrive = new Date(ctx.when.getTime() + (km <= ctx.settings.walkMaxKm ? km * 12 : km * 2.5) * 6e4);
    const offer = offerAt(place, arrive), m = meals(place, items, ctx, offer);
    if (!m) return null;
    const parking = +((place.extras || {}).parking) || 0;
    if (parking) options.own = { ...options.own, cost: options.own.cost + parking * options.own.vehicles, parking };
    const L = charges(place, m[0].food, ctx), T = charges(place, (m.find(x => x.name === 'Typical meal') || m[0]).food, ctx);
    const base = [L.food + L.tax + L.cover, T.food + T.tax + T.cover];
    for (const o of Object.values(options)) if (o.cost != null) { o.low = base[0] + o.cost; o.high = base[1] + o.cost; }
    const order = ['walk', 'own', 'bus', 'taxi'].filter(k => options[k].ok && options[k].cost != null && (k !== 'own' || ctx.hasOwn || ctx.mode === 'own'));
    const cheapest = order.reduce((a, k) => a == null || options[k].cost < options[a].cost ? k : a, null);
    const chosen = ctx.mode === 'auto' ? cheapest : (options[ctx.mode].cost != null && (ctx.mode !== 'walk' || options.walk.ok) ? ctx.mode : null);
    if (!chosen) return { place, km, options, unavailable: true, why: options[ctx.mode].why, meals: m, lowParts: L, highParts: T, offer, arrive, open: openState(place, arrive), hints: [] };
    const c = options[chosen], status = c.high <= ctx.budget ? 'fits' : c.low <= ctx.budget ? 'tight' : 'over';
    const r = { place, km, options, chosen, low: c.low, high: c.high, status, meals: m, lowParts: L, highParts: T, offer, arrive, open: openState(place, arrive), hints: [] };
    if (chosen === 'taxi' && options.walk.ok) r.hints.push({ kind: 'walk', text: 'It is only ' + km + ' km. Walk and it is ' + range(options.walk.low, options.walk.high) + '.' });
    if (c.missed) r.hints.push({ kind: 'bus', text: 'The last listed bus back is ' + clock(c.lastBack) + '. You may miss it.' });
    if (status !== 'fits') {
      const rank = o => o.high <= ctx.budget ? 0 : o.low <= ctx.budget ? 1 : 2;
      const cheaper = ks => ks.filter(k => k !== chosen && options[k].ok && options[k].cost != null && rank(options[k]) < rank(c) && options[k].cost < c.cost).sort((a, b) => options[a].cost - options[b].cost)[0];
      const alt = cheaper(order) || cheaper(['own']);
      if (alt) r.hints.push({ kind: 'swap', mode: alt, text: 'Go ' + ({ walk: 'on foot', bus: 'by bus', own: 'by two-wheeler', taxi: 'by taxi' })[alt] + ' and it is ' + range(options[alt].low, options[alt].high) + '.' });
      const q = (place.offers || []).filter(o => (!o.until || dayKey(ctx.when) <= o.until) && o !== offer).sort((a, b) => b.pct - a.pct)[0];
      if (q) r.hints.push({ kind: 'time', text: 'Food is ' + q.pct + '% less from ' + clock(q.from) + ' to ' + clock(q.to) + '.' });
    }
    return r;
  }
  function search(places, items, ctx) {
    const rs = places.filter(p => p.status !== 'draft' && p.status !== 'hidden').map(p => evaluate(p, items, ctx)).filter(r => r && !r.unavailable);
    const shut = r => r.open.known && !r.open.open ? 1 : 0;
    return rs.sort((a, b) => shut(a) - shut(b) || a.low - b.low || a.high - b.high || a.km - b.km);
  }

  /* ---------- dish names ---------- */
  const SAME = { thaali: 'thali', thalli: 'thali', tali: 'thali', chai: 'tea', chaha: 'tea', cha: 'tea', pao: 'pav', paav: 'pav', omlet: 'omelette', omelet: 'omelette', omlette: 'omelette', omelete: 'omelette', dosai: 'dosa', biriyani: 'biryani', briyani: 'biryani', xacuti: 'xacuti', shakuti: 'xacuti', cofee: 'coffee', cafreal: 'cafreal', parata: 'paratha', kadi: 'kadhi', curry: 'curry', bebik: 'bebinca', veggie: 'veg', vegetable: 'veg', vegetarian: 'veg' };
  const SKIP = new Set(['special', 'plate', 'with', 'of', 'the', 'and', 'full', 'pcs', 'pc', 'a', 'our', 'house', 'fresh']);
  const words = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(w => w && !SKIP.has(w) && !/^\d+$/.test(w)).map(w => SAME[w] || w);
  const dishKey = s => words(s).join(' ');
  function lev(a, b) {
    const p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let d = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
    return p[b.length];
  }
  const near = (q, w) => w.startsWith(q) || lev(q, w) <= (q.length >= 7 ? 2 : q.length >= 4 ? 1 : 0);
  const matches = (q, name) => { const Q = words(q), W = words(name); return Q.length > 0 && Q.every(x => W.some(w => near(x, w))); };
  function similarity(a, b) { const A = words(a), B = words(b); if (!A.length || !B.length) return 0; return A.filter(x => B.some(y => x === y || lev(x, y) <= (x.length >= 5 ? 1 : 0))).length / Math.max(A.length, B.length); }
  function bestMatch(name, items) { let b = null, s = 0.6; for (const i of items) { const k = similarity(name, i.name); if (k > s) { s = k; b = i; } } return b; }

  function dishSearch(q, places, items, ctx) {
    const by = new Map(places.filter(p => p.status !== 'draft' && p.status !== 'hidden').map(p => [p.id, p])), out = [];
    for (const i of items) {
      const p = by.get(i.placeId);
      if (!p || !dietOk(i, ctx.diet) || !matches(q, i.name)) continue;
      const e = evaluate(p, items, ctx) || (() => { const t = travelOptions(p, ctx); return { place: p, km: t.km, options: t.options, open: openState(p, ctx.when), offer: offerAt(p, ctx.when) }; })();
      const qty = Math.ceil(ctx.people / (i.serves || 1)), each = priceOf(i, ctx, e.offer), c = i.alcohol ? { food: qty * each, tax: 0, cover: 0 } : charges(p, qty * each, ctx);
      const o = e.options, ks = ['walk', 'own', 'bus', 'taxi'].filter(k => o[k].cost != null && o[k].ok && (k !== 'own' || ctx.hasOwn || ctx.mode === 'own'));
      const mode = ctx.mode !== 'auto' ? (o[ctx.mode].cost != null && (ctx.mode !== 'walk' || o.walk.ok) ? ctx.mode : null) : ks.reduce((a, k) => a == null || o[k].cost < o[a].cost ? k : a, null);
      if (!mode) continue;
      out.push({ item: i, place: p, km: e.km, open: e.open, qty, each, food: c.food, tax: c.tax, cover: c.cover, mode, travel: o[mode].cost, total: c.food + c.tax + c.cover + o[mode].cost });
    }
    const shut = r => r.open.known && !r.open.open ? 1 : 0;
    return out.sort((a, b) => shut(a) - shut(b) || a.total - b.total);
  }

  /* ---------- usual price: only with enough recent prices ---------- */
  function usualPrices(places, items, settings, now, maxDays) {
    const ok = new Set(places.filter(p => p.status !== 'draft' && p.status !== 'hidden').map(p => p.id)), g = new Map(), zone = new Map(places.map(p => [p.id, p.zone]));
    for (const i of items) {
      if (!ok.has(i.placeId) || i.alcohol) continue;
      const age = daysBetween(i.checked, now); if (age == null || age > (maxDays || settings.fairDays)) continue;
      const k = dishKey(i.name); if (!k) continue;
      if (!g.has(k)) g.set(k, []); g.get(k).push({ price: +i.price, zone: zone.get(i.placeId), name: i.name });
    }
    const out = new Map();
    for (const [k, a] of g) { const p = a.map(x => x.price); out.set(k, { key: k, name: a[0].name, n: a.length, median: median(p), min: Math.min(...p), max: Math.max(...p), enough: a.length >= settings.fairMin, rows: a }); }
    return out;
  }
  function usualText(item, usual) {
    const u = usual.get(dishKey(item.name)); if (!u || !u.enough) return null;
    const d = Math.round(+item.price - u.median);
    if (Math.abs(d) <= Math.max(5, u.median * 0.08)) return { tone: 'same', text: 'About the usual price here' };
    return d > 0 ? { tone: 'more', text: rupee(d) + ' more than the usual ' + rupee(u.median) } : { tone: 'less', text: rupee(-d) + ' less than the usual ' + rupee(u.median) };
  }

  /* ---------- evening plan: snack, dinner, dessert, all walkable ---------- */
  function eveningPlans(places, items, ctx, maxLegKm = 1.2) {
    const live = places.filter(p => p.status !== 'draft' && p.status !== 'hidden'), n = ctx.people;
    const at = add => new Date(ctx.when.getTime() + add * 6e4);
    const cost = (p, i, t) => { const q = Math.ceil(n / (i.serves || 1)), e = priceOf(i, ctx, offerAt(p, t)), c = charges({ ...p, extras: { ...(p.extras || {}), minOrder: 0 } }, q * e, ctx); return { place: p, item: i, qty: q, each: e, cost: c.food + c.tax + c.cover }; };
    const best = (p, cats, t, max) => { const st = openState(p, t); if (st.known && !st.open) return null; const o = items.filter(i => i.placeId === p.id && cats.includes(i.cat) && !i.alcohol && dietOk(i, ctx.diet === 'nonveg' ? 'any' : ctx.diet)).map(i => cost(p, i, t)).filter(x => !max || x.each <= max).sort((a, b) => a.cost - b.cost); return o[0] || null; };
    const A = [], B = [], C = [];
    for (const p of live) {
      const s = best(p, ['starter', 'side'], at(10)) || (['Food stall', 'Cafe'].includes(p.type) ? best(p, ['main'], at(10), 90) : null); if (s) A.push(s);
      const o = items.filter(i => i.placeId === p.id && i.cat === 'main' && dietOk(i, ctx.diet)), st = openState(p, at(70)); if (o.length && (!st.known || st.open)) { const l = o.map(i => cost(p, i, at(70))).sort((a, b) => a.cost - b.cost); B.push(l[Math.floor(l.length / 2)]); if (l.length > 1) B.push(l[0]); }
      const d = best(p, ['dessert'], at(150)); if (d) C.push(d);
    }
    const travel = {}, leg = (p, q) => roadKm(p, q, ctx.settings), T = p => travel[p.id] || (travel[p.id] = travelOptions(p, ctx).options);
    const go = p => { const o = T(p), ks = ctx.mode !== 'auto' ? [ctx.mode] : ['walk', 'own', 'bus', 'taxi']; let b = null; for (const k of ks) { if (o[k].cost == null || (!o[k].ok) || (k === 'own' && !ctx.hasOwn && ctx.mode !== 'own')) continue; if (!b || o[k].cost < b.cost) b = o[k]; } return b; };
    const out = [];
    for (const b of B) { const g = go(b.place); if (!g || b.cost + g.cost > ctx.budget) continue;
      for (const a of A) { if (a.place.id === b.place.id) continue; const k1 = leg(a.place, b.place); if (k1 > maxLegKm || a.cost + b.cost + g.cost > ctx.budget) continue;
        for (const c of C) { if (c.place.id === a.place.id || c.place.id === b.place.id) continue; const k2 = leg(b.place, c.place), total = a.cost + b.cost + c.cost + g.cost; if (k2 > maxLegKm || total > ctx.budget) continue;
          out.push({ stops: [a, b, c], legs: [k1, k2], travel: g, total, left: ctx.budget - total, walk: Math.round((k1 + k2) * 10) / 10 }); } } }
    out.sort((x, y) => x.walk - y.walk || y.total - x.total);
    const seen = new Set(), res = [];
    for (const p of out) { const k = p.stops[1].place.id; if (seen.has(k)) continue; seen.add(k); res.push(p); if (res.length === 3) break; }
    return res;
  }

  /* ---------- bill check ---------- */
  function checkBill(bill, place, menu) {
    const L = (bill.lines || []).filter(l => l.name || l.amount), food = L.reduce((t, l) => t + (+l.amount || 0), 0);
    const sc = +bill.service || 0, tax = +bill.tax || 0, alc = +bill.alcohol || 0, other = +bill.other || 0, total = +bill.total || 0;
    const rate = place ? +place.gst || 0 : +bill.rate || 5, incl = place ? !!place.taxIncluded : false, flags = [];
    const want = incl ? 0 : Math.round(food * rate / 100 * 100) / 100;
    if (sc > 0) flags.push({ kind: 'service', amount: sc, title: 'Service charge of ' + rupee(sc), text: 'This charge is voluntary. You can ask the restaurant to remove it.' });
    if (incl && tax > 1) flags.push({ kind: 'tax', amount: tax, title: 'Tax of ' + rupee(tax) + ' was added', text: 'Our menu says prices here already include tax. Ask how it was worked out.' });
    else if (tax - want > 1.5) flags.push({ kind: 'tax', amount: Math.round((tax - want) * 100) / 100, title: 'Tax is ' + rupee(tax - want) + ' more than ' + rate + '% of the food', text: sc > 0 && Math.abs(tax - (food + sc) * rate / 100) <= 1.5 ? 'It looks like tax was also charged on the service charge.' : 'Some hotel restaurants charge 18%. Ask which rate applies.' });
    const sum = food + sc + tax + alc + other;
    if (total && Math.abs(total - sum) > 1.5) flags.push({ kind: 'sum', amount: Math.max(0, total - sum), title: 'The lines add up to ' + rupee(sum) + ', the bill says ' + rupee(total), text: 'Check whether a line is missing here or on the bill.' });
    const pairs = [];
    for (const l of L) {
      const q = +l.qty || 1, each = Math.round((+l.amount || 0) / q * 100) / 100, m = l.itemId ? (menu || []).find(i => i.id === l.itemId) : bestMatch(l.name, menu || []);
      pairs.push({ line: l, qty: q, each, item: m || null });
      if (m && each - +m.price > 1) flags.push({ kind: 'menu', amount: Math.round((each - m.price) * q), title: (l.name || m.name) + ' is ' + rupee(each) + ', our menu says ' + rupee(m.price), text: 'The menu may have changed since we last checked it.' });
    }
    const expected = food + want + alc + other, ask = flags.filter(f => f.kind === 'service' || f.kind === 'tax').reduce((t, f) => t + f.amount, 0);
    return { food, want, expected, total: total || sum, ask: Math.round(ask), flags, pairs };
  }

  /* ---------- reading text from photos ---------- */
  const NUM = '(\\d{1,2},\\d{3}|\\d{1,5})(?:[.,](\\d{2}))?';
  const val = (a, b) => +(String(a).replace(',', '')) + (b ? +b / 100 : 0);
  function parseMenuText(text) {
    const out = [];
    for (let raw of String(text).split(/\n+/)) {
      const l = raw.replace(/[|_~*•·]/g, ' ').replace(/\s+/g, ' ').trim();
      const m = l.match(new RegExp('^(.*?[A-Za-z].*?)[\\s.\\-–—:=]*(?:₹|Rs\\.?|INR|[%#&2z](?=\\d{3}\\b))?\\s*' + NUM + '\\s*(?:\\/-|\\/=|/)?$', 'i'));
      if (!m) continue;
      let name = m[1].replace(/[\s.\-–—:=₹]+$/, '').replace(/^\d+[.)\s]+/, '').replace(/\b(rs|inr)\.?$/i, '').trim(), price = val(m[2], m[3]);
      const two = name.match(/^(.*[A-Za-z)])\s+(\d{2,4})\s*[\/|]?$/); let small = null; if (two) { name = two[1].trim(); small = +two[2]; }
      if ((name.match(/[A-Za-z]/g) || []).length < 3 || price < 5 || price > 9999) continue;
      if (/\b(phone|mob|tel|gst|fssai|pin|since|table|total)\b/i.test(name)) continue;
      out.push({ name: name.replace(/\s+/g, ' '), price: Math.round(price), ...(small ? { small } : {}) });
    }
    return out;
  }
  function parseBillText(text) {
    const b = { lines: [], service: 0, tax: 0, alcohol: 0, other: 0, total: 0 };
    let done = false;
    for (let raw of String(text).split(/\n+/)) {
      const l = raw.replace(/[|_~*]/g, ' ').replace(/\s+/g, ' ').trim(), nums = [...l.matchAll(new RegExp('(?<![\\d%@.])' + NUM + '(?!\\s*%|\\d)', 'g'))].map(m => val(m[1], m[2]));
      if (!nums.length) continue; const last = nums[nums.length - 1];
      if (/service\s*ch|s\.?\s?charge|serv\.?\s*chg/i.test(l)) { b.service += last; done = true; continue; }
      if (/\b(c\.?gst|s\.?gst|i\.?gst|gst)\b/i.test(l) && !/gst\s*(in|no|n0)|[A-Z0-9]{13,}/i.test(l)) { b.tax += last; done = true; continue; }
      if (/\bvat\b/i.test(l)) { b.other += last; done = true; continue; }
      if (/sub\s*-?\s*total/i.test(l)) { done = true; continue; }
      if (/total|net\s*(amt|amount|pay)|amount\s*due|to\s*pay/i.test(l)) { b.total = Math.max(b.total, last); done = true; continue; }
      if (/round/i.test(l)) { done = true; continue; }
      if (done || /date|time|table|bill\s*no|phone|mob|tel|fssai|gstin|token|cashier|invoice/i.test(l)) continue;
      const m = l.match(/^(.*?[A-Za-z].*?)\s+([\d.,\s]+)$/); if (!m) continue;
      const name = m[1].replace(/^\d+[.)\s]+/, '').trim(), ns = [...m[2].matchAll(new RegExp(NUM, 'g'))].map(x => val(x[1], x[2]));
      if ((name.match(/[A-Za-z]/g) || []).length < 3 || !ns.length) continue;
      const amount = ns[ns.length - 1]; let qty = 1;
      if (ns.length >= 3) qty = ns.slice(0, -1).find(x => Number.isInteger(x) && x >= 1 && x <= 50 && ns.some(y => Math.abs(x * y - amount) < 1)) || 1;
      else if (ns.length === 2) qty = ns[0] >= 1 && ns[0] <= 50 && Number.isInteger(ns[0]) && ns[0] < amount ? ns[0] : 1;
      b.lines.push({ name, qty, amount });
    }
    b.tax = Math.round(b.tax * 100) / 100;
    return b;
  }

  /* ---------- CSV ---------- */
  const cell = v => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const toCSV = (cols, rows) => [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n');
  function parseCSV(text) {
    const rows = [[]]; let q = false, f = ''; const t = String(text).replace(/^\uFEFF/, '');
    for (let i = 0; i < t.length; i++) { const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ',') { rows[rows.length - 1].push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; rows[rows.length - 1].push(f); f = ''; rows.push([]); } else f += c; }
    rows[rows.length - 1].push(f);
    const clean = rows.filter(r => r.some(x => x.trim() !== '')), head = (clean.shift() || []).map(h => h.trim());
    return clean.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim().replace(/^'(?=[=+\-@])/, '')])));
  }
  const hoursToText = h => h ? [1, 2, 3, 4, 5, 6, 0].map(d => 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')[d] + ' ' + ((h[d] || []).length ? h[d].map(s => s.join('-')).join(' & ') : 'closed')).join('; ') : '';
  function hoursFromText(t) {
    if (!String(t || '').trim()) return null; const names = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], h = {};
    for (const part of String(t).split(';')) { const m = part.trim().match(/^([a-z]{3})[a-z]*\s+(.*)$/i); if (!m) continue; const d = names.indexOf(m[1].toLowerCase()); if (d < 0) continue; h[d] = [...m[2].matchAll(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g)].map(x => [x[1].padStart(5, '0'), x[2].padStart(5, '0')]); }
    return Object.keys(h).length ? h : null;
  }

  /* ---------- food wallet ---------- */
  function wallet(w, now) {
    const month = dayKey(now).slice(0, 7), spent = (w.log || []).filter(x => x.date.slice(0, 7) === month).reduce((t, x) => t + (+x.amount || 0), 0);
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), daysLeft = last - now.getDate() + 1, left = (+w.monthly || 0) - spent;
    return { spent, left, daysLeft, perDay: Math.max(0, Math.floor(left / daysLeft)) };
  }

  const E = { DEFAULT_SETTINGS, rupee, range, mins, clock, dayKey, daysBetween, median, straightKm, roadKm, taxiFare, busFare, zoneOf, findRoute, travelOptions, openState, openText, offerAt, priceOf, meals, charges, dietOk, evaluate, search, words, dishKey, matches, bestMatch, similarity, dishSearch, usualPrices, usualText, eveningPlans, checkBill, parseMenuText, parseBillText, toCSV, parseCSV, hoursToText, hoursFromText, wallet, DAY };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.Engine = E;
})(typeof self !== 'undefined' ? self : this);
