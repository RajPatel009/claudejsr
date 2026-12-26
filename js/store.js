/* Where data lives. Demo mode: this device only. Shared mode: Supabase (see README). */
(function () {
  const C = window.JSR, clone = x => JSON.parse(JSON.stringify(x)), today = () => Engine.dayKey(new Date());
  const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const box = { get(k, d) { try { const v = localStorage.getItem('jsr:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('jsr:' + k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem('jsr:' + k); } catch { /* storage blocked */ } } };
  const POINTS = { confirm: 1, price: 2, correction: 2, bill: 3, photo: 5, place: 5 };
  const S = { places: [], items: [], settings: clone(SAMPLE.settings), subs: [], history: [], me: null, shared: !!(C.supabaseUrl && C.supabaseKey), offline: false };
  const fixSettings = s => { const d = SAMPLE.settings; return { ...clone(d), ...s, taxi: { ...d.taxi, ...(s || {}).taxi }, bus: { ...d.bus, ...(s || {}).bus } }; };

  /* ---------- demo mode ---------- */
  const Local = {
    async load() {
      const v = box.get('data', null), d = v || { places: clone(SAMPLE.places), items: clone(SAMPLE.items), settings: {}, subs: [], history: [] };
      Object.assign(S, d, { settings: fixSettings(d.settings), me: box.get('me', null) });
    },
    keep() { box.set('data', { places: S.places, items: S.items, settings: S.settings, subs: S.subs, history: S.history }); },
    async demo(admin) { S.me = admin ? { id: 'demo-admin', name: 'Demo admin', admin: true, points: 0 } : null; box.set('me', S.me); },
    async signOut() { S.me = null; box.set('me', null); },
    async savePlace(p, items) {
      const i = S.places.findIndex(x => x.id === p.id); if (i < 0) S.places.push(p); else S.places[i] = p;
      if (items) {
        const old = new Map(S.items.filter(x => x.placeId === p.id).map(x => [x.id, x]));
        for (const it of items) { const o = old.get(it.id); if (!o || +o.price !== +it.price || o.checked !== it.checked) this.log(it, p); }
        S.items = S.items.filter(x => x.placeId !== p.id).concat(items);
      }
      this.keep();
    },
    log(it) { S.history.push({ id: uid(), itemId: it.id, placeId: it.placeId, itemName: it.name, price: +it.price, source: it.source, checked: it.checked, checks: it.checks || 1 }); },
    async deletePlaces(ids) { const k = new Set(ids); S.places = S.places.filter(p => !k.has(p.id)); S.items = S.items.filter(i => !k.has(i.placeId)); S.subs = S.subs.filter(s => !k.has(s.placeId)); this.keep(); },
    async saveSettings(s) { S.settings = s; this.keep(); },
    async submit(x) {
      if (x.kind === 'bill' && S.subs.some(s => s.kind === 'bill' && s.payload.key === x.payload.key)) throw Error('This bill was already sent.');
      if (x.kind === 'confirm' && S.subs.some(s => s.kind === 'confirm' && s.itemId === x.itemId && s.at.slice(0, 10) === new Date().toISOString().slice(0, 10))) throw Error('You already confirmed this price today.');
      S.subs.unshift({ id: uid(), status: 'pending', at: new Date().toISOString(), who: S.me ? S.me.name : 'You', ...x }); this.keep();
    },
    async review(id, ok, note) {
      const s = S.subs.find(x => x.id === id); if (!s || s.status !== 'pending') return;
      if (ok) {
        const put = (itemId, f) => { const it = S.items.find(i => i.id === itemId); if (it) { f(it); this.log(it); } };
        if (s.kind === 'confirm') put(s.itemId, i => { i.checks = (i.checks || 0) + 1; i.checked = today(); });
        if (s.kind === 'price') put(s.itemId, i => { i.price = +s.payload.price; i.checks = 1; i.checked = today(); i.source = s.payload.owner ? 'owner' : 'user'; });
        if (s.kind === 'bill') for (const l of s.payload.lines) if (l.itemId) put(l.itemId, i => { i.checks = +i.price === +l.each ? (i.checks || 0) + 1 : 1; i.price = +l.each; i.checked = s.payload.date; i.source = 'bill'; });
      }
      s.status = ok ? 'approved' : 'rejected'; s.note = note || ''; if (s.photo) s.photo = null; this.keep();
    },
    async photoUrl(s) { return s.photo || null; },
    async reset() { box.del('data'); await this.load(); }
  };

  /* ---------- shared mode (Supabase) ---------- */
  let sb = null;
  const toDb = p => ({ id: p.id, name: p.name, type: p.type, area: p.area, zone: p.zone || null, lat: p.lat, lng: p.lng, status: p.status, sample: !!p.sample, gst: p.gst, tax_included: !!p.taxIncluded, hours: p.hours || null, fssai: p.fssai || {}, extras: p.extras || {}, offers: p.offers || [], phone: p.phone || null, checked: p.checked || null });
  const fromDb = r => ({ id: r.id, name: r.name, type: r.type, area: r.area, zone: r.zone, lat: +r.lat, lng: +r.lng, status: r.status, sample: r.sample, gst: +r.gst, taxIncluded: r.tax_included, hours: r.hours, fssai: r.fssai || {}, extras: r.extras || {}, offers: r.offers || [], phone: r.phone || '', checked: r.checked });
  const itDb = i => ({ id: i.id, place_id: i.placeId, section: i.section || 'Menu', name: i.name, price: +i.price, student_price: i.studentPrice ? +i.studentPrice : null, serves: +i.serves || 1, cat: i.cat, veg: !!i.veg, alcohol: !!i.alcohol, source: i.source, checked: i.checked, checks: +i.checks || 1, sort: i.sort || 0 });
  const itFrom = r => ({ id: r.id, placeId: r.place_id, section: r.section, name: r.name, price: +r.price, studentPrice: r.student_price == null ? null : +r.student_price, serves: r.serves, cat: r.cat, veg: r.veg, alcohol: r.alcohol, source: r.source, checked: r.checked, checks: r.checks, sort: r.sort });
  const subFrom = r => ({ id: r.id, kind: r.kind, placeId: r.place_id, itemId: r.item_id, payload: r.payload || {}, photo: r.photo_path, status: r.status, at: r.created_at, note: r.note, who: r.user_id === (S.me || {}).id ? 'You' : 'User ' + String(r.user_id || 'deleted').slice(0, 6) });
  const must = ({ data, error }) => { if (error) throw Error(/JWT|permission|row-level/i.test(error.message) ? 'You do not have permission for that. Sign in again.' : /duplicate/i.test(error.message) ? 'That was already sent.' : error.message); return data; };
  const Shared = {
    async client() { if (!sb) { await UI.lib(C.libs.db); sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } }); } return sb; },
    async who() {
      const { data } = await sb.auth.getSession(), u = data.session && data.session.user; if (!u) { S.me = null; return; }
      const p = (await sb.from('profiles').select('role,points').eq('id', u.id).maybeSingle()).data || {};
      S.me = { id: u.id, name: (u.user_metadata || {}).full_name || u.email, admin: p.role === 'admin', points: p.points || 0 };
    },
    /* Show the last saved prices at once; fresh ones replace them when they arrive */
    cached() { const c = box.get('cache', null); if (c) Object.assign(S, { places: c.places, items: c.items, settings: fixSettings(c.settings) }); return !!c; },
    async load() {
      const c = box.get('cache', null);
      try {
        await this.client(); await this.who();
        const [pl, se] = await Promise.all([sb.from('places').select('*, menu_items(*)').order('name'), sb.from('settings').select('value').eq('key', 'main').maybeSingle()]), rows = must(pl);
        S.places = rows.map(fromDb); S.items = rows.flatMap(r => r.menu_items.map(itFrom)).sort((a, b) => a.sort - b.sort); S.settings = fixSettings((must(se) || {}).value || {}); S.offline = false;
        const pub = S.places.filter(p => p.status === 'published'), ids = new Set(pub.map(p => p.id)); box.set('cache', { places: pub, items: S.items.filter(i => ids.has(i.placeId)), settings: S.settings });
        await this.loadSubs();
      } catch (e) { S.offline = true; if (!c) throw e; }
    },
    async loadSubs() { S.subs = S.me ? must(await sb.from('submissions').select('*').order('created_at', { ascending: false }).limit(200)).map(subFrom) : []; },
    async google() { await this.client(); must(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })); },
    async email(email, password) { await this.client(); const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw Error('That email and password did not match.'); await this.load(); },
    async signOut() { await sb.auth.signOut(); S.me = null; S.subs = []; await this.load(); },
    async savePlace(p, items) {
      must(await sb.from('places').upsert(toDb(p)).select('id'));
      if (items) { const keep = new Set(items.map(i => i.id)), gone = S.items.filter(i => i.placeId === p.id && !keep.has(i.id)).map(i => i.id); if (gone.length) must(await sb.from('menu_items').delete().in('id', gone).select('id')); if (items.length) must(await sb.from('menu_items').upsert(items.map(itDb)).select('id')); }
      await this.load();
    },
    async deletePlaces(ids) { must(await sb.from('places').delete().in('id', ids).select('id')); await this.load(); },
    async saveSettings(s) { must(await sb.from('settings').upsert({ key: 'main', value: s }).select('key')); S.settings = s; },
    async submit(x) {
      if (!S.me) throw Error('Sign in first, so we can check updates.');
      let path = null; if (x.photo) { path = S.me.id + '/' + uid() + '.jpg'; must(await sb.storage.from('menu-photos').upload(path, UI.dataBlob(x.photo), { contentType: 'image/jpeg' })); }
      must(await sb.from('submissions').insert({ user_id: S.me.id, kind: x.kind, place_id: x.placeId || null, item_id: x.itemId || null, payload: x.payload || {}, photo_path: path })); await this.loadSubs();
    },
    async review(id, ok, note) { const s = S.subs.find(x => x.id === id); must(await sb.rpc('review_submission', { p_id: id, p_approve: ok, p_note: note || '' })); if (s && s.photo) await sb.storage.from('menu-photos').remove([s.photo]); await this.load(); },
    async photoUrl(s) { if (!s.photo) return null; const { data } = await sb.storage.from('menu-photos').createSignedUrl(s.photo, 300); return data && data.signedUrl; },
    async history() { S.history = must(await sb.from('price_checks').select('*').order('created_at').limit(5000)).map(r => ({ id: r.id, itemId: r.item_id, placeId: r.place_id, itemName: r.item_name, price: +r.price, source: r.source, checked: r.checked, checks: r.checks })); }
  };

  const B = S.shared ? Shared : Local;
  window.Store = { S, box, uid, today, clone, POINTS, backend: B, load: () => B.load(), items: id => S.items.filter(i => i.placeId === id).sort((a, b) => (a.sort || 0) - (b.sort || 0)), place: id => S.places.find(p => p.id === id), live: () => S.places.filter(p => p.status === 'published') };
})();
