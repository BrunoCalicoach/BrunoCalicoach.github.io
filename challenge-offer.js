// Before the payment: the level and a preview of the plan, the invoice request, and what happens next.
// Only for a member with `lock` set by challenge-account.js. The database refuses to save training without access.
// Loaded before challenge-test.js, whose globals (testState, member, render...) it uses at run time.

function planLock() {
  return (typeof member !== 'undefined' && member && member.lock) || null;
}

function openOrder() {
  const { order } = planLock();
  return order && ['requested', 'invoiced'].includes(order.status) ? order : null;
}

const euro = (price) => `${Number(price).toLocaleString('en-GB', { maximumFractionDigits: 2 })}€`;

/* ---------- Level and preview ---------- */

function orderSteps(order) {
  const invoiced = order.status === 'invoiced';
  const step = (state, title, text) => `<li class="order-step is-${state}">
    <span class="order-mark">${state === 'done' ? icon('check', 18) : ''}</span>
    <span><strong>${title}</strong><span class="block text-gray-600">${text}</span></span>
  </li>`;
  return `<section class="card grid gap-4">
    <h2 class="text-xl font-bold">${invoiced ? 'Your invoice is on its way' : 'Got it, thank you!'}</h2>
    <ol class="order-steps">
      ${step('done', 'Request sent', `Full plan, ${euro(order.price)}`)}
      ${step(invoiced ? 'done' : 'now', 'Invoice', `${invoiced ? 'Sent' : 'Bruno sends it'} to ${esc(planLock().email)}`)}
      ${step(invoiced ? 'now' : 'later', 'Payment', 'Pay the invoice as written on it')}
      ${step('later', 'Your plan opens', 'Within 24 hours after your payment arrives')}
    </ol>
    ${invoiced ? '<p class="tip">No invoice in your inbox? Check spam, or email coaching@brunozgela.com.</p>' : '<button type="button" class="btn-outline" data-tab="order">Change my invoice details</button>'}
  </section>`;
}

function previewPanel(plan, weeks) {
  const lock = planLock();
  const order = openOrder();
  const locked = (name, title, text) => `<div class="menu-option is-locked">${menuLine(name, title, text, false)}${icon('lock', 20)}</div>`;
  const workout = workoutRows(plan, weeks[0].targets, 1, 1);
  const buy = `<button type="button" class="btn-primary player-button" data-tab="order">Get my full plan · ${euro(lock.price)}</button>
    <p class="text-sm text-gray-600 text-center">One payment, no subscription.</p>`;
  const offer = lock.open ? buy : '<p class="tip">Sign-ups are closed right now. Your results are saved for when they open again.</p>';
  return `<div class="grid gap-4">
    <section class="card text-center">
      <div class="menu-kicker">TEST COMPLETE</div>
      <h1 class="menu-welcome">${esc(plan.label)}</h1>
      <p class="mt-1 text-gray-600">This is your level. Your ${PLAN_WEEKS}-week plan is ready.</p>
      <button type="button" class="link-button" data-action="edit-results">Change my results</button>
    </section>
    ${order ? orderSteps(order) : offer}
    <section class="card grid gap-3">
      <h2 class="text-xl font-bold">Your first workout</h2>
      ${workout.note}
      <ol class="plan-list">${workout.rows}</ol>
    </section>
    <div class="menu-grid">
      ${locked('pull', 'All 27 workouts', `${CHALLENGE.days.length} a week for ${PLAN_WEEKS} weeks`)}
      ${locked('progress', 'A plan that adapts', 'Your reps change with how you train')}
      ${locked('clock', 'Guided workouts', 'Timers and every set on screen')}
      ${locked('play', 'Exercise videos', 'See how every exercise is done')}
    </div>
    ${!order && lock.open ? buy : ''}
  </div>`;
}

/* ---------- Invoice request ---------- */

function orderPanel() {
  const lock = planLock();
  const saved = lock.order || { full_name: lock.name || '' };
  const input = (name, label, autocomplete, max, value) => `<label class="field-label">${label}
    <input class="field" name="${name}" autocomplete="${autocomplete}" maxlength="${max}" required value="${esc(value || '')}"></label>`;
  return `<section class="card">
    <p class="text-gray-600">Your full ${PLAN_WEEKS}-week plan: <strong>${euro(openOrder() ? openOrder().price : lock.price)}</strong>, paid once. You pay nothing now: the invoice comes to <strong class="account-email">${esc(lock.email)}</strong>.</p>
    <form id="order-form" class="account-form">
      ${input('full_name', 'Full name', 'name', 120, saved.full_name)}
      ${input('street', 'Street and house number', 'street-address', 160, saved.street)}
      ${input('postcode', 'Postcode', 'postal-code', 20, saved.postcode)}
      ${input('city', 'City', 'address-level2', 80, saved.city)}
      ${input('country', 'Country', 'country-name', 60, saved.country)}
      <button type="submit" class="btn-primary account-button">${openOrder() ? 'Save my details' : 'Send me the invoice'}</button>
      <p id="order-error" class="account-error" role="alert" hidden></p>
      <p class="text-sm text-gray-600">Used only for your invoice. Under 18? Enter the details of the parent or guardian who pays. <a href="privacy.html" target="_blank" rel="noopener" class="underline">Privacy policy</a></p>
    </form>
  </section>`;
}

document.addEventListener('submit', async (event) => {
  if (event.target.id !== 'order-form') return;
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('[type="submit"]');
  const message = form.querySelector('#order-error');
  const details = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
  const label = button.textContent;
  message.hidden = true;
  const short = [['full_name', 3], ['street', 3], ['postcode', 2], ['city', 2], ['country', 2]].find(([key, least]) => details[key].length < least);
  if (short) {
    message.textContent = 'Please fill in every field.';
    message.hidden = false;
    form.elements[short[0]].focus();
    return;
  }
  button.disabled = true;
  button.textContent = 'Please wait...';
  const problem = await member.requestInvoice(details);
  button.disabled = false;
  button.textContent = label;
  if (problem) {
    message.textContent = problem;
    message.hidden = false;
    return;
  }
  testState.tab = 'home';
  render();
  window.scrollTo({ top: 0 });
});
