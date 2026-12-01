// ===================== THE SWITCH =====================
// false = coaching is open: Apply buttons work as normal.
// true  = coaching is full: every Apply button becomes "Join the waitlist" (the newsletter sign-up
//         with "A 1-on-1 coaching spot opens" ticked), a short notice appears at the top of the page,
//         and the application form is replaced by the waitlist link.
const COACHING_FULL = false;
// ======================================================

(function () {
  // A test address can preview the full state without changing the switch: add ?coaching=full
  const preview = new URLSearchParams(location.search).get('coaching') === 'full';
  if (!COACHING_FULL && !preview) return;

  const croatian = (document.documentElement.lang || '').slice(0, 2) === 'hr';
  const TEXT = croatian ? {
    button: 'Prijavi se na listu čekanja',
    notice: 'Sva mjesta za 1-na-1 coaching su trenutno popunjena.',
    noticeLink: 'Prijavi se na listu čekanja i prvi ćeš saznati kad se mjesto otvori.',
    formTitle: 'Coaching je trenutno popunjen',
    formText: 'Trenutno ne primam nove klijente. Prijavi se na listu čekanja i javit ću ti se e-mailom čim se otvori mjesto.'
  } : {
    button: 'Join the waitlist',
    notice: 'All 1-on-1 coaching spots are currently taken.',
    noticeLink: 'Join the waitlist and be the first to know when one opens.',
    formTitle: 'Coaching is currently full',
    formText: 'I\'m not taking on new clients right now. Join the waitlist and I\'ll email you as soon as a spot opens.'
  };

  const onHome = Boolean(document.querySelector('#updates form[data-signup]'));
  const waitlistUrl = onHome ? '#updates' : 'index.html?topic=coaching#updates';
  // Only real Apply buttons (apply.html in the same folder), not the EN/HR switch (hr/apply.html, ../apply.html)
  const isApplyLink = (link) => /^apply\.html/.test(link.getAttribute('href') || '') && !link.closest('.lang-switch');

  // On the home page, jump to the sign-up and tick the coaching topic
  const goToWaitlist = () => {
    const section = document.getElementById('updates');
    const form = section.querySelector('form[data-signup]');
    if (form) form.dispatchEvent(new CustomEvent('signup:topic', { detail: 'coaching' }));
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', '#updates');
  };

  // 1. Apply buttons (also ones added later, like the Compare popup) lead to the waitlist
  const relabel = () => document.querySelectorAll('a[href*="apply.html"]').forEach((link) => {
    if (!isApplyLink(link) || link.dataset.waitlist) return;
    link.dataset.waitlist = '1';
    link.textContent = TEXT.button;
  });
  relabel();
  new MutationObserver(relabel).observe(document.body, { childList: true, subtree: true });

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || !isApplyLink(link)) return;
    event.preventDefault();
    if (onHome) goToWaitlist();
    else location.href = waitlistUrl;
  }, true);

  // 2. A short notice at the very top of the page
  const bar = document.createElement('div');
  bar.className = 'coaching-full-bar';
  bar.innerHTML = `<span>${TEXT.notice}</span> <a href="${waitlistUrl}">${TEXT.noticeLink}</a>`;
  if (onHome) bar.querySelector('a').addEventListener('click', (event) => { event.preventDefault(); goToWaitlist(); });
  document.body.prepend(bar);

  // 3. The application page: the form is replaced by the waitlist
  const application = document.getElementById('application-form');
  if (application) {
    const box = document.createElement('div');
    box.className = 'question coaching-full-box';
    box.innerHTML = `<h2>${TEXT.formTitle}</h2><p>${TEXT.formText}</p><a class="btn-primary" href="${waitlistUrl}">${TEXT.button}</a>`;
    application.replaceWith(box);
  }

  // Styles, kept here so the switch is one self-contained file
  const style = document.createElement('style');
  style.textContent = `
    .coaching-full-bar { position: relative; z-index: 60; padding: 11px 16px; text-align: center; font-size: .9rem; line-height: 1.5;
      background: #0d3b3b; color: #e6f4f4; border-bottom: 1px solid rgba(0,128,128,.6); }
    .coaching-full-bar a { color: #7fdcdc; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
    .coaching-full-box { text-align: center; display: grid; gap: 14px; justify-items: center; }
    .coaching-full-box h2 { font-size: 1.5rem; font-weight: 800; }
    .coaching-full-box p { max-width: 32rem; line-height: 1.6; opacity: .85; }
    .coaching-full-box .btn-primary { display: inline-block; padding: 14px 26px; border-radius: 12px; color: #fff; font-weight: 700; }
  `;
  document.head.appendChild(style);
})();

// ===================== NEW YEAR OFFER =====================
// "Make 2027 your strongest year": 3 months of coaching, save 60€, for applications until 15 January.
// While it runs: a bar at the top of every page, the offer section on the home page (#new-year) and the
// 3-month prices pre-selected on the plan cards. From CAMPAIGN_END on, all of it disappears by itself.
// Preview after the end with ?campaign=on.
const CAMPAIGN_END = '2027-01-16T00:00:00+01:00';   // the offer's last day is 15 January (Croatian time)
// ==========================================================

(function () {
  const preview = new URLSearchParams(location.search).get('campaign') === 'on';
  const running = !COACHING_FULL && Date.now() < Date.parse(CAMPAIGN_END);
  if (!running && !preview) { document.querySelectorAll('[data-campaign]').forEach((el) => el.remove()); return; }

  const croatian = (document.documentElement.lang || '').slice(0, 2) === 'hr';
  const days = Math.max(1, Math.ceil((Date.parse(CAMPAIGN_END) - Date.now()) / 86400000));
  const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
  const TEXT = croatian ? {
    bar: '<b>Novogodišnja ponuda</b> · Kreni s 3 mjeseca coachinga i uštedi 60€, do 15. siječnja.',
    link: 'Osiguraj svoje mjesto →',
    days: days === 1 ? 'Ponuda završava danas' : `Još ${days} ${plural(days, 'dan', 'dana', 'dana')} do kraja ponude`
  } : {
    bar: '<b>New Year offer</b> · Start with 3 months of coaching and save 60€, until 15 January.',
    link: 'Secure your spot →',
    days: days === 1 ? 'The offer ends today' : `${days} days left in the offer`
  };

  // 1. The bar at the top (on the application page it points to the form itself)
  const onApply = Boolean(document.getElementById('application-form'));
  const bar = document.createElement('div');
  bar.className = 'campaign-bar';
  bar.innerHTML = `<span>${TEXT.bar}</span> <a href="${onApply ? '#application-form' : 'apply.html'}">${TEXT.link}</a>`;
  document.body.prepend(bar);

  // 2. Days left on the home page section
  // (only in the last two weeks: "46 days left" doesn't make anyone hurry)
  if (days <= 14) document.querySelectorAll('[data-campaign-days]').forEach((el) => { el.textContent = TEXT.days; });

  // 3. The plan cards keep opening on 1 month (the lower first step); the 3-month button is marked as the offer
  const three = document.querySelector('.billing-option[data-billing="3"]');
  if (three && !three.querySelector('.billing-ny')) {
    const tag = document.createElement('span');
    tag.className = 'billing-ny';
    tag.textContent = croatian ? 'Novogodišnja ponuda' : 'New Year offer';
    three.append(tag);
  }

  const style = document.createElement('style');
  style.textContent = `
    .campaign-bar { position: relative; z-index: 60; padding: 11px 16px; text-align: center; font-size: .9rem; line-height: 1.5;
      background: linear-gradient(90deg, #0d3b3b, #134848 50%, #0d3b3b); color: #e6f4f4; border-bottom: 1px solid rgba(0,128,128,.6); }
    .campaign-bar b { color: #e8c46a; }
    .campaign-bar a { color: #7fdcdc; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; white-space: nowrap; }
  `;
  document.head.appendChild(style);
})();
