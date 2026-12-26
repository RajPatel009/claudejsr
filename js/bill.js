/* Bill check. Everything here runs on the phone. The photo is never uploaded. */
(function () {
  const { $, esc, icon, toast } = UI, E = Engine, { S, box } = Store, R = E.rupee;
  const blank = () => ({ placeId: '', rate: 5, lines: [{ name: '', qty: 1, amount: '' }, { name: '', qty: 1, amount: '' }], service: '', tax: '', alcohol: '', total: '', date: Store.today(), done: null, sent: false });
  let B = blank();
  const num = v => { const n = parseFloat(String(v).replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; };
  const clean = () => ({ ...B, lines: B.lines.filter(l => l.name || num(l.amount)).map(l => ({ ...l, qty: num(l.qty) || 1, amount: num(l.amount) })), service: num(B.service), tax: num(B.tax), alcohol: num(B.alcohol), total: num(B.total) });
  const fld = (k, t, help) => `<label class="field"><span>${t}</span><input inputmode="decimal" data-i="bill:${k}" value="${esc(B[k])}" maxlength="9">${help ? `<small>${help}</small>` : ''}</label>`;
  const line = (l, i) => `<div class="ln"><input aria-label="Item ${i + 1}" data-i="bill:lines:${i}:name" value="${esc(l.name)}" placeholder="Fish thali" maxlength="60"><input aria-label="Quantity" inputmode="numeric" data-i="bill:lines:${i}:qty" value="${esc(l.qty)}" maxlength="3"><input aria-label="Amount" inputmode="decimal" data-i="bill:lines:${i}:amount" value="${esc(l.amount)}" placeholder="₹" maxlength="8"><button class="iconbtn" data-a="bdel" data-v="${i}" aria-label="Remove line ${i + 1}">${icon('cross', 18)}</button></div>`;
  function result() {
    const r = B.done; if (!r) return ''; const good = !r.flags.length, m = r.pairs.filter(p => p.item);
    return `<section class="stack" id="br"><div><h2>${good ? 'This bill adds up' : r.ask ? 'Please check ' + R(r.ask) : 'Please check this'}</h2>${good ? '<p>The tax and total match, and there is no service charge.</p>' : `<p>Food and tax come to about <b>${R(r.expected)}</b>. The bill says <b>${R(r.total)}</b>.</p>`}</div>
      ${r.flags.map(f => `<div class="flag"><b>${esc(f.title)}</b>${esc(f.text)}</div>`).join('')}
      ${r.flags.some(f => f.kind === 'service') ? '<p class="soft">You could say: “Please remove the service charge. I would like to pay the food and tax only.” Consumer helpline: <a href="tel:1915">1915</a>.</p>' : ''}
      ${r.flags.length ? '<p class="small soft">There may be a good reason for a difference, so ask first. This check can also be wrong if a number was typed or read wrongly.</p>' : ''}
      <div class="btns"><button class="btn ghost" data-a="bwallet">Add ${R(r.total)} to my food wallet</button>${B.placeId && m.length && !B.sent ? '<button class="btn ghost" data-a="bsend">Share the dish prices</button>' : ''}<button class="btn plain" data-a="bnew">Check another bill</button></div>
      ${B.placeId && m.length ? `<p class="small soft">Sharing sends only: ${m.map(p => esc(p.item.name) + ' ' + R(p.each)).join(', ')}, and the date. No photo, name or total.</p>` : ''}</section>`;
  }
  function page(a) {
    if (a && Store.place(a) && B.placeId !== a && !B.done) B.placeId = a;
    const p = Store.place(B.placeId);
    return `<div class="wrap stack"><h1>Check a bill</h1><p>See if the tax, total and dish prices match. The photo stays on your phone.</p>
      <label class="btn wide" for="bp" style="cursor:pointer">${icon('camera')}Read a photo of the bill</label><input class="vh" id="bp" type="file" accept="image/*" data-c="billphoto"><p id="bs" role="status" class="small soft">Works best with printed bills. You can also type it below.</p>
      <div class="grid2"><label class="field"><span>Which place?</span><select data-c="billplace"><option value="">Another place</option>${Store.live().map(x => `<option value="${esc(x.id)}"${x.id === B.placeId ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><label class="field"><span>Date on the bill</span><input type="date" data-i="bill:date" value="${esc(B.date)}" max="${Store.today()}"></label></div>
      ${p ? `<p class="small soft">${p.taxIncluded ? 'Menu prices here already include tax.' : 'We expect ' + p.gst + '% GST here.'}</p>` : `<label class="field"><span>GST rate</span><select data-i="bill:rate"><option value="5"${+B.rate === 5 ? ' selected' : ''}>5% (most restaurants)</option><option value="18"${+B.rate === 18 ? ' selected' : ''}>18% (some hotel restaurants)</option></select></label>`}
      <section class="lines"><h2 style="margin-bottom:8px">Food and soft drinks</h2><div class="ln small soft" aria-hidden="true" style="margin-bottom:2px"><span>Item</span><span>Qty</span><span>Amount</span><span></span></div><div id="bl">${B.lines.map(line).join('')}</div><button class="btn plain" data-a="badd">${icon('add', 20)}Add a line</button></section>
      <div class="grid2">${fld('service', 'Service charge')}${fld('tax', 'GST', 'CGST and SGST together')}${fld('alcohol', 'Alcohol, with its tax')}${fld('total', 'Total on the bill')}</div>
      <button class="btn wide" data-a="bcheck">Check this bill</button>${result()}</div>`;
  }
  const setPath = (o, path, v) => { const k = path.pop(); let x = o; for (const p of path) x = x[p]; x[k] = v; };
  window.Bill = {
    page,
    input(el) { const p = el.dataset.i.split(':'); if (p[0] !== 'bill') return; setPath(B, p.slice(1), el.value); if (B.done) { B.done = null; const r = $('#br'); if (r) r.remove(); } },
    change: {
      billplace(el) { B.placeId = el.value; B.done = null; App.draw(); },
      async billphoto(el) {
        const f = el.files[0]; if (!f) return; const say = t => { const s = $('#bs'); if (s) s.textContent = t; };
        try { const d = await UI.photo(f, 2000, .92), t = await UI.read(d, say), b = E.parseBillText(t); if (!b.lines.length && !b.total) { say('We could not read this photo. Try again in better light, or type the bill below.'); return; }
          Object.assign(B, { lines: b.lines.length ? b.lines : B.lines, service: b.service || '', tax: b.tax || '', total: b.total || '', done: null, sent: false }); App.draw(); say(`Found ${App.plural(b.lines.length, 'line')}. Compare every number with the bill before you check it.`); }
        catch (e) { say(e.message + ' You can type the bill below.'); } finally { el.value = ''; }
      }
    },
    act: {
      badd() { B.lines.push({ name: '', qty: 1, amount: '' }); App.draw(); const l = document.querySelectorAll('#bl .ln'); l[l.length - 1].querySelector('input').focus(); }, bdel(b) { B.lines.splice(+b.dataset.v, 1); if (!B.lines.length) B.lines.push({ name: '', qty: 1, amount: '' }); B.done = null; App.draw(); },
      bcheck() { const c = clean(), p = Store.place(B.placeId); if (!c.lines.some(l => l.amount)) return toast('Add at least one item and its amount.'); if (!c.total) return toast('Add the total on the bill.'); B.done = E.checkBill(c, p, p ? Store.items(p.id).filter(i => !i.alcohol) : []); B.sent = false; App.draw(); $('#br').scrollIntoView({ block: 'start' }); },
      bnew() { B = blank(); App.go('bill'); App.draw(); window.scrollTo(0, 0); },
      bwallet() { const w = box.get('wallet', { monthly: 0, log: [] }), p = Store.place(B.placeId); w.log.push({ id: Store.uid(), date: B.date, amount: Math.round(B.done.total), note: p ? p.name : 'Bill' }); if (box.set('wallet', w)) toast('Added to your food wallet'); else toast('This browser is blocking saved data.'); },
      async bsend() { const L = B.done.pairs.filter(p => p.item).map(p => ({ itemId: p.item.id, name: p.item.name, each: p.each, was: +p.item.price })), key = [B.placeId, B.date, ...L.map(l => l.itemId + ':' + l.each)].join('|'); await Store.backend.submit({ kind: 'bill', placeId: B.placeId, payload: { key, date: B.date, lines: L } }); B.sent = true; App.draw(); toast('Sent. An admin will check it.'); }
    },
    sub: {}
  };
})();
