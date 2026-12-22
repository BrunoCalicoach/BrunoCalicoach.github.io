// Coach page, Challenge: requests for the paid challenge, from the invoice to the open plan, plus the price.
// Uses coach.js and coaching-core.js. Invoice addresses are never kept on this device, so everything is read fresh.

const CHALLENGE_APP_URL = 'https://brunozgela.com/challenge-app.html';

async function loadOrders() {
  C.orders = await backend.select('challenge_orders', {}, ['requested_at']);
  return C.orders;
}

const waitingOrders = () => (C.orders || []).filter((o) => o.status === 'requested').length;
const orderDay = (stamp) => niceDate(ymd(stamp));
const orderPrice = (o) => `${fmt(Number(o.price_eur), 2)}€`;
const invoiceText = (o) => [o.full_name, o.street, `${o.postcode} ${o.city}`, o.country, o.email, '', `9-week challenge: ${orderPrice(o)}`].join('\n');

function activeEmail(o) {
  return {
    subject: 'Your 9-week plan is open',
    body: `Hi ${o.full_name.split(' ')[0]},\n\nYour payment arrived, thank you! Your full 9-week plan is now open:\n${CHALLENGE_APP_URL}\n\nLog in with ${o.email} and start with week 1, Day 1. Your test results are already in it.\n\nAny questions? Just reply to this email.\n\nBruno`
  };
}

function copyButton(label, text) {
  const button = el('button', { class: 'btn small', type: 'button' }, label);
  button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; } catch (e) { button.textContent = 'Could not copy'; }
    setTimeout(() => { button.textContent = label; }, 1800);
  });
  return button;
}

function showActiveEmail(o) {
  const mail = activeEmail(o);
  modal(`Tell ${o.full_name.split(' ')[0]} the plan is open`,
    el('textarea', { class: 'field', style: 'min-height:260px', readOnly: true, value: mail.body }),
    el('div', { class: 'row' },
      el('a', { class: 'btn primary small', href: `mailto:${encodeURIComponent(o.email)}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body)}` }, 'Open in my email app'),
      copyButton('Copy text', mail.body), copyButton('Copy email address', o.email)));
}

async function renderChallenge(content) {
  let offer;
  content.replaceChildren(el('h1', {}, 'Challenge'), el('p', { class: 'muted', style: 'margin-top:10px' }, 'Loading…'));
  try {
    [, [offer]] = await Promise.all([loadOrders(), backend.select('challenge_offers', { challenge: 'levels' })]);
  } catch (e) {
    content.replaceChildren(el('h1', {}, 'Challenge'), el('p', { class: 'error', style: 'margin-top:10px' }, /does not exist|schema cache/i.test(e.message)
      ? 'Not in Supabase yet. Paste supabase/challenge-update-2026-12-22-orders.sql into the SQL Editor and run it.' : `Could not load: ${e.message}`));
    return;
  }
  if (!content.isConnected) return;
  document.querySelector('[data-orders]')?.replaceChildren(String(waitingOrders() || ''));

  const move = async (o, status, button) => {
    button.disabled = true;
    try { await Data.rpc('coach_set_challenge_order', { p_id: o.id, p_status: status }); }
    catch (e) { button.disabled = false; alert(`Not saved: ${e.message}`); return; }
    if (status === 'active') showActiveEmail(o);
    await renderChallenge(content);
  };
  const action = (o, label, status, cls, question) => {
    const button = el('button', { class: `btn small ${cls}`, type: 'button' }, label);
    button.addEventListener('click', () => { if (!question || confirm(question)) move(o, status, button); });
    return button;
  };

  const card = (o) => {
    const date = o.status === 'active' ? `Active since ${orderDay(o.activated_at)}` : o.status === 'invoiced' ? `Invoice sent ${orderDay(o.invoiced_at)}` : `Asked ${orderDay(o.requested_at)}`;
    const buttons = {
      requested: () => [action(o, 'Invoice sent', 'invoiced', 'primary'), copyButton('Copy invoice details', invoiceText(o)),
        action(o, 'Cancel', 'cancelled', 'ghost', `Cancel the request from ${o.full_name}?`)],
      invoiced: () => [action(o, 'Paid: activate', 'active', 'primary', `Did the ${orderPrice(o)} from ${o.full_name} arrive? This opens the full plan.`), copyButton('Copy invoice details', invoiceText(o)),
        action(o, 'Not sent yet', 'requested', 'ghost'), action(o, 'Cancel', 'cancelled', 'ghost', `Cancel the request from ${o.full_name}?`)],
      active: () => [el('button', { class: 'btn small', type: 'button', onclick: () => showActiveEmail(o) }, 'Email that it is open'),
        action(o, 'Close access', 'invoiced', 'ghost', `Close the plan of ${o.full_name}? Their training stays saved.`)],
      cancelled: () => [action(o, 'Bring back', 'requested', 'ghost')]
    }[o.status]();
    return el('div', { class: 'card stack' },
      el('div', { class: 'row between' }, el('b', {}, o.full_name), el('span', { class: 'small muted' }, `${orderPrice(o)} · ${date}`)),
      el('div', { class: 'small soft', style: 'overflow-wrap:anywhere' }, `${o.street}, ${o.postcode} ${o.city}, ${o.country}`, el('br'), o.email),
      el('div', { class: 'row' }, ...buttons));
  };
  const group = (title, status, empty) => {
    const list = C.orders.filter((o) => o.status === status);
    if (!list.length && !empty) return null;
    return el('div', { class: 'stack' }, el('h2', {}, `${title} (${list.length})`), ...(list.length ? list.map(card) : [el('p', { class: 'small muted' }, empty)]));
  };

  // Price and open or closed: applies to new requests only
  const price = el('input', { class: 'field', type: 'number', min: '1', max: '1000', step: '0.01', value: String(Number(offer.price_eur)), style: 'max-width:120px' });
  const note = el('span', { class: 'save-state' });
  const saveOffer = async (change) => {
    try {
      const { error } = await supa.from('challenge_offers').update({ ...change, updated_at: new Date().toISOString() }).eq('challenge', 'levels');
      if (error) throw error;
      await renderChallenge(content);
    } catch (e) { note.textContent = `Not saved: ${e.message}`; }
  };
  const savePrice = () => {
    const value = Number(price.value);
    if (!(value >= 1 && value <= 1000)) { note.textContent = 'Enter a price from 1 to 1000.'; return; }
    saveOffer({ price_eur: value });
  };
  const sales = el('div', { class: 'card stack' },
    el('div', { class: 'row between' }, el('b', {}, offer.is_open ? 'Sign-ups are open' : 'Sign-ups are closed'),
      el('button', { class: 'btn small' + (offer.is_open ? '' : ' primary'), type: 'button', onclick: () => {
        if (confirm(offer.is_open ? 'Close sign-ups? People who already asked keep their request.' : `Open sign-ups for ${fmt(Number(offer.price_eur), 2)}€? Anyone with an account can then do the test and ask for an invoice.`)) saveOffer({ is_open: !offer.is_open });
      } }, offer.is_open ? 'Close sign-ups' : 'Open sign-ups')),
    el('div', { class: 'row' }, el('label', { class: 'row small' }, 'Price in €', price), el('button', { class: 'btn small', type: 'button', onclick: savePrice }, 'Save price'), note),
    el('p', { class: 'small muted' }, 'A new price counts for new requests only.'));

  content.replaceChildren(...[el('h1', {}, 'Challenge'),
    el('div', { class: 'stack', style: 'margin-top:14px;gap:24px' }, sales,
      group('Waiting for an invoice', 'requested', 'No new requests.'),
      group('Waiting for payment', 'invoiced', 'Nobody right now.'),
      group('Active', 'active', 'Nobody yet.'),
      group('Cancelled', 'cancelled'))]);
}
