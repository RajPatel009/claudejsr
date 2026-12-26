/* Run with: node --test tests/ */
const test = require('node:test'), a = require('node:assert/strict'), E = require('../js/engine.js');
const S = E.DEFAULT_SETTINGS, at = (h, m = 0, d = 28) => new Date(2026, 11, d, h, m); // 28 Dec 2026 is a Monday
// a point due north whose road distance is km
const north = km => ({ lat: 15.4 + km / S.roadFactor / 111.195, lng: 74.0 });
const start = { id: 'x', lat: 15.4, lng: 74.0, zone: 'X' }, all = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, [['08:00', '23:00']]]));
const ctx = o => ({ budget: 800, people: 2, diet: 'any', mode: 'auto', hasOwn: false, student: false, drink: false, start, starts: [start], routes: [{ a: 'X', b: 'Y' }], settings: S, when: at(18), ...o });
const place = (km, o = {}) => ({ id: 'p', name: 'P', zone: 'Y', ...north(km), gst: 5, taxIncluded: true, hours: all, ...o });
const dish = (price, o = {}) => ({ id: 'i' + price, placeId: 'p', name: 'Dish ' + price, price, serves: 1, cat: 'main', veg: true, checked: '2026-12-20', ...o });

test('taxi slabs notified on 25 Sep 2026', () => {
  for (const [km, f] of [[0.2, 300], [3, 300], [3.1, 430], [4.2, 430], [8, 430], [9, 456], [10, 482]]) a.equal(E.taxiFare(km, S), f, km + ' km');
});
test('bus stages', () => { for (const [km, f] of [[1, 10], [3, 10], [3.1, 15], [8, 15], [8.1, 20], [16, 20], [16.1, 25]]) a.equal(E.busFare(km, S), f, km + ' km'); });
test('4.2 km for 2 people, return: bus 60, student 30, taxi 860, two-wheeler 21', () => {
  const p = place(4.2), o = E.travelOptions(p, ctx()); a.equal(o.km, 4.2);
  a.equal(o.options.bus.cost, 60); a.equal(o.options.taxi.cost, 860); a.equal(o.options.own.cost, 21); a.equal(o.options.walk.ok, false);
  a.equal(E.travelOptions(p, ctx({ student: true })).options.bus.cost, 30);
});
test('5 people need 2 taxis and 3 two-wheelers', () => { const o = E.travelOptions(place(2), ctx({ people: 5 })).options; a.equal(o.taxi.cost, 1200); a.equal(o.own.vehicles, 3); });
test('taxi pushes a cheap meal over budget, walking distance does not', () => {
  const A = E.evaluate(place(4.2), [dish(80)], ctx({ mode: 'taxi' })); a.equal(A.low, 1020); a.equal(A.status, 'over');
  a.match(A.hints.map(h => h.text).join(' '), /by bus and it is ₹220/);
  const B = E.evaluate(place(0.8), [dish(275)], ctx()); a.equal(B.chosen, 'walk'); a.equal(B.low, 550); a.equal(B.status, 'fits');
});
test('under 1.5 km by taxi suggests walking', () => a.ok(E.evaluate(place(0.2), [dish(100)], ctx({ mode: 'taxi' })).hints.some(h => h.kind === 'walk')));
test('tax, cover charge and minimum order', () => {
  const r = E.evaluate(place(1, { taxIncluded: false, gst: 5, extras: { cover: 50, minOrder: 500 } }), [dish(100)], ctx());
  a.deepEqual(r.lowParts, { food: 500, tax: 25, cover: 100 }); a.equal(r.low, 625);
});
test('last bus: missed at 8 pm, fine at 5 pm, never chosen when missed', () => {
  const routes = [{ a: 'X', b: 'Y', lastBA: '20:10', fare: 39 }], p = place(29);
  const late = E.travelOptions(p, ctx({ routes, when: at(19, 30) })).options.bus, early = E.travelOptions(p, ctx({ routes, when: at(16) })).options.bus;
  a.equal(late.missed, true); a.equal(early.missed, false); a.equal(early.cost, 156);
  a.notEqual(E.evaluate(p, [dish(100)], ctx({ routes, when: at(19, 30) })).chosen, 'bus');
});
test('bus only where a route was checked', () => { a.equal(E.travelOptions(place(4), ctx({ routes: [] })).options.bus.cost, null); });
test('timed offer changes the price inside its hours only', () => {
  const p = place(0.5, { offers: [{ days: [1, 2, 3, 4, 5], from: '15:00', to: '18:00', pct: 20 }] }), i = [dish(300)];
  a.equal(E.evaluate(p, i, ctx({ when: at(16) })).low, 480); a.equal(E.evaluate(p, i, ctx({ when: at(20) })).low, 600);
  a.equal(E.evaluate(p, i, ctx({ when: at(16, 0, 27) })).low, 600, 'not on Sunday');
  a.equal(E.offerAt({ offers: [{ from: '15:00', to: '18:00', pct: 20, until: '2026-12-01' }] }, at(16)), null, 'expired');
});
test('opening hours: split, after midnight, next opening', () => {
  const h = { ...all, 1: [['11:00', '15:00'], ['19:00', '01:00']], 2: [] };
  a.equal(E.openText(E.openState({ hours: h }, at(12)), at(12)), 'Open until 3 pm');
  a.equal(E.openText(E.openState({ hours: h }, at(16)), at(16)), 'Closed, opens 7 pm');
  a.equal(E.openState({ hours: h }, at(0, 30, 29)).open, true, 'Tuesday 00:30 belongs to Monday night');
  a.equal(E.openText(E.openState({ hours: h }, at(10, 0, 29)), at(10, 0, 29)), 'Closed, opens 8 am tomorrow');
  a.equal(E.openText(E.openState({}, at(10)), at(10)), 'Hours not checked yet');
});
test('closed places go last', () => {
  const ps = [{ ...place(0.5), id: 'shut', hours: { ...all, 1: [] } }, { ...place(0.5), id: 'open' }];
  const is = [dish(50, { placeId: 'shut' }), dish(200, { placeId: 'open' })];
  a.deepEqual(E.search(ps, is, ctx()).map(r => r.place.id), ['open', 'shut']);
});
test('drafts never show', () => a.equal(E.search([{ ...place(1), status: 'draft' }], [dish(50)], ctx()).length, 0));
test('veg filter and shared dishes', () => {
  const is = [dish(100, { veg: false }), dish(240, { serves: 2 })];
  a.equal(E.evaluate(place(1), is, ctx({ diet: 'veg' })).low, 240); a.equal(E.evaluate(place(1), is, ctx()).low, 200);
  a.equal(E.evaluate(place(1), [dish(100, { veg: false })], ctx({ diet: 'veg' })), null);
});
test('alcohol never enters an estimate', () => a.equal(E.evaluate(place(1), [dish(100), dish(20, { alcohol: true })], ctx()).low, 200));
test('dish names: spellings and typos', () => {
  a.ok(E.matches('fish thaali', 'Fish Thali')); a.ok(E.matches('omlet', 'Ros Omelette')); a.ok(E.matches('chai', 'Masala Tea')); a.ok(E.matches('biriyani', 'Chicken Biryani'));
  a.ok(!E.matches('fish', 'Veg Thali')); a.ok(!E.matches('', 'Veg Thali'));
});
test('dish search ranks by total with travel, not menu price', () => {
  const ps = [{ ...place(9), id: 'far', zone: 'Z' }, { ...place(0.5), id: 'near' }], is = [dish(100, { placeId: 'far', name: 'Fish thali' }), dish(180, { placeId: 'near', name: 'Fish Thali' })];
  const r = E.dishSearch('fish thali', ps, is, ctx()); a.equal(r[0].place.id, 'near'); a.equal(r[0].total, 360); a.equal(r[1].total, 200 + 912);
});
test('usual price needs 5 recent prices', () => {
  const ps = [1, 2, 3, 4, 5].map(n => ({ id: 'q' + n })), mk = k => ps.slice(0, k).map((p, n) => dish(150 + n * 10, { placeId: p.id, name: 'Fish Thali' }));
  a.equal(E.usualText({ name: 'Fish thaali', price: 250 }, E.usualPrices(ps, mk(4), S, at(12))), null);
  const u = E.usualPrices(ps, mk(5), S, at(12)); a.equal(u.get('fish thali').median, 170);
  a.equal(E.usualText({ name: 'Fish thaali', price: 250 }, u).text, '₹80 more than the usual ₹170'); a.equal(E.usualText({ name: 'Fish thali', price: 172 }, u).tone, 'same');
  const old = mk(5).map(i => ({ ...i, checked: '2026-01-01' })); a.equal(E.usualPrices(ps, old, S, at(12)).size, 0);
});
test('bill check: the ₹105 example', () => {
  const r = E.checkBill({ lines: [{ name: 'Food', qty: 1, amount: 1000 }], service: 100, tax: 55, total: 1155 }, { gst: 5 }, []);
  a.equal(r.expected, 1050); a.equal(r.ask, 105); a.deepEqual(r.flags.map(f => f.kind), ['service', 'tax']); a.match(r.flags[1].text, /also charged on the service charge/);
});
test('bill check: clean bill, wrong total, price above menu', () => {
  a.equal(E.checkBill({ lines: [{ name: 'Thali', qty: 2, amount: 400 }], tax: 20, total: 420 }, { gst: 5 }, []).flags.length, 0);
  a.deepEqual(E.checkBill({ lines: [{ name: 'Thali', qty: 2, amount: 400 }], tax: 20, total: 470 }, { gst: 5 }, []).flags.map(f => f.kind), ['sum']);
  const m = E.checkBill({ lines: [{ name: 'Fish Thaali', qty: 2, amount: 440 }], total: 440 }, { taxIncluded: true }, [{ id: '1', name: 'Fish Thali', price: 200 }]);
  a.equal(m.flags[0].amount, 40); a.equal(m.pairs[0].item.id, '1');
});
test('reads menu text', () => {
  const r = E.parseMenuText('SPECIAL MENU\nFish Thali ........ 250\nVeg Thali Rs. 180/-\n3. Chicken Xacuti ₹220\nPhone 9226582251\nPaneer Butter Masala 160 280\nGSTIN 30ABC');
  a.deepEqual(r.map(x => [x.name, x.price]), [['Fish Thali', 250], ['Veg Thali', 180], ['Chicken Xacuti', 220], ['Paneer Butter Masala', 280]]); a.equal(r[3].small, 160);
});
test('reads bill text', () => {
  const b = E.parseBillText('TEST KITCHEN\nGSTIN: 30ABCDE1234F1Z5\nBill No 221  Date 24/12/26\nItem Qty Rate Amt\nFish Thali 2 250.00 500.00\nSol Kadhi 2 40.00 80.00\nSub Total 580.00\nService Charge 10% 58.00\nCGST 2.5% 15.95\nSGST 2.5% 15.95\nGrand Total 670.00');
  a.deepEqual(b.lines, [{ name: 'Fish Thali', qty: 2, amount: 500 }, { name: 'Sol Kadhi', qty: 2, amount: 80 }]); a.equal(b.service, 58); a.equal(b.tax, 31.9); a.equal(b.total, 670);
});
test('CSV and hours survive a round trip', () => {
  const rows = [{ a: 'Chai, "cutting"', b: '=SUM(1)' }, { a: 'x\ny', b: '-5' }]; a.deepEqual(E.parseCSV(E.toCSV(['a', 'b'], rows)), rows);
  const h = { 0: [], 1: [['11:00', '15:00'], ['19:00', '22:30']], 2: [['08:00', '20:00']], 3: [], 4: [], 5: [], 6: [] }; a.deepEqual(E.hoursFromText(E.hoursToText(h)), h);
});
test('wallet splits what is left over the days left', () => {
  const w = E.wallet({ monthly: 6000, log: [{ date: '2026-12-03', amount: 3600 }, { date: '2026-11-03', amount: 999 }] }, at(12, 0, 24)); a.deepEqual(w, { spent: 3600, left: 2400, daysLeft: 8, perDay: 300 });
});
test('evening plan stays in budget and walkable', () => {
  const mk = (id, km, type) => ({ ...place(km), id, type }), ps = [mk('s', 0.3, 'Food stall'), mk('d', 0.6, 'Restaurant'), mk('w', 0.9, 'Cafe')];
  const is = [dish(30, { placeId: 's', cat: 'starter' }), dish(150, { placeId: 'd' }), dish(60, { placeId: 'w', cat: 'dessert' })];
  const r = E.eveningPlans(ps, is, ctx({ budget: 500 })); a.equal(r.length, 1); a.equal(r[0].total, 480); a.equal(E.eveningPlans(ps, is, ctx({ budget: 400 })).length, 0);
});
