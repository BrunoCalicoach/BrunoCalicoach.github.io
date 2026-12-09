// The application form, one question per screen: a progress bar, Back and Next, tap answers that move on
// by themselves, answers saved on the device (so a reload doesn't lose them), and a visitor-stats event
// for every step reached (GoatCounter: apply-step-1 … apply-step-9), to see where people stop.
// Without JavaScript the form simply shows every question on one page.
(function () {
  const form = document.getElementById('application-form');
  if (!form) return;
  const steps = [...form.querySelectorAll(':scope > .question')];
  if (steps.length < 2) return;
  const text = (k) => document.querySelector(`#steps-text [data-k="${k}"]`)?.textContent || k;
  const DRAFT = 'apply-draft';
  let current = 0;

  // Progress bar above the questions; Back and Next under them, next to the send button
  const top = document.createElement('div');
  top.className = 'step-top';
  top.innerHTML = '<span class="step-count"></span><div class="step-bar"><span></span></div>';
  form.prepend(top);
  const send = form.querySelector('.step-send');
  const nav = document.createElement('div');
  nav.className = 'step-nav';
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'btn-secondary step-back'; back.textContent = text('back');
  const next = document.createElement('button');
  next.type = 'button'; next.className = 'btn-primary step-next'; next.textContent = text('next');
  send.replaceWith(nav);
  nav.append(back, next, send);
  send.classList.add('grow');
  const saved = document.createElement('p');
  saved.className = 'text-xs text-center text-gray-500';
  saved.textContent = text('saved');
  nav.after(saved);
  form.classList.add('stepper');
  // The steps have their own entrance; the site's scroll fade-in (site-motion.js) leaves .reveal alone
  form.classList.add('reveal');

  // Visitor stats: each step counted once per visit (the counter script loads a moment after the page)
  const counted = new Set();
  function track(path, tries = 0) {
    if (counted.has(path)) return;
    if (window.goatcounter && window.goatcounter.count) { counted.add(path); window.goatcounter.count({ path, title: path, event: true }); }
    else if (tries < 10) setTimeout(() => track(path, tries + 1), 800);
  }

  function show(i, scroll = true) {
    current = Math.max(0, Math.min(steps.length - 1, i));
    steps.forEach((s, n) => s.classList.toggle('current', n === current));
    top.querySelector('.step-count').textContent = `${current + 1} / ${steps.length}`;
    top.querySelector('.step-bar span').style.width = `${((current + 1) / steps.length) * 100}%`;
    back.style.visibility = current === 0 ? 'hidden' : 'visible';
    form.classList.toggle('last', current === steps.length - 1);
    track(`apply-step-${current + 1}`);
    save();
    if (scroll) {
      const y = top.getBoundingClientRect().top;
      if (y < 0 || y > innerHeight * 0.4) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
      // Typing questions: the cursor goes straight into the box (not on phones, where the keyboard would cover the screen)
      const box = steps[current].querySelector('input:not([type=radio]), textarea');
      if (box && matchMedia('(pointer: fine)').matches) box.focus({ preventScroll: true });
    }
  }

  // Only move on when this step's required answers are filled in (the browser shows what's missing)
  function stepValid() {
    for (const field of steps[current].querySelectorAll('input, textarea, select')) {
      if (!field.checkValidity()) { field.reportValidity(); return false; }
    }
    return true;
  }
  next.addEventListener('click', () => { if (stepValid()) show(current + 1); });
  back.addEventListener('click', () => show(current - 1));

  // Enter in a one-line box goes to the next step (in a text box it makes a new line, as usual)
  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA' || e.target.type === 'submit') return;
    e.preventDefault();
    if (form.classList.contains('last')) send.click(); else next.click();
  });

  // A tap answer moves on by itself, unless the step also has a box to write in
  form.addEventListener('change', (e) => {
    save();
    if (e.target.type !== 'radio') return;
    const step = steps[current];
    if (!step.contains(e.target) || step.querySelector('textarea') || current === steps.length - 1) return;
    setTimeout(() => { if (steps[current] === step) show(current + 1); }, 280);
  });
  form.addEventListener('input', save);

  // If the browser finds a missing answer while sending, open that question
  form.addEventListener('invalid', (e) => {
    const i = steps.findIndex((s) => s.contains(e.target));
    if (i >= 0 && i !== current) show(i, false);
  }, true);

  // Answers kept on this device until the application is sent
  function save() {
    try {
      const data = { step: current, answers: {} };
      for (const [k, v] of new FormData(form)) if (k !== 'botcheck') data.answers[k] = v;
      localStorage.setItem(DRAFT, JSON.stringify(data));
    } catch (e) { /* private mode */ }
  }
  function restore() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(DRAFT)); } catch (e) { /* ignore */ }
    if (!data || !data.answers) return 0;
    for (const [k, v] of Object.entries(data.answers)) {
      form.querySelectorAll(`[name="${CSS.escape(k)}"]`).forEach((f) => {
        if (f.type === 'radio') f.checked = f.value === v; else f.value = v;
      });
    }
    return data.step || 0;
  }

  const plan = new URLSearchParams(location.search).get('plan');
  const start = restore();
  // A plan chosen with a plan's button still wins over an older saved answer
  if (plan) { const option = document.getElementById('plan-' + plan); if (option) option.checked = true; }
  show(start, false);
})();
