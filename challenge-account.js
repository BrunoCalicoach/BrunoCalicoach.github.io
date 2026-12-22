// Member area of the 9-week challenge: login, access check, and saving to the account.
// It loads the saved training first and only then starts the app scripts, which use window.challengeMember.
// The phone keeps its own copy too, so losing the connection in the middle of a workout loses nothing.
// The publishable key is safe in public code: database rules limit members to their own rows.
(function () {
  const SUPABASE_URL = 'https://nhohgqpvxuibtrtnqewn.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_eDXtsUYHrXDELNfE_0LrTA_KPesC0dp';
  const SESSION_KEY = 'sb-nhohgqpvxuibtrtnqewn-auth-token';
  const LAST_USER_KEY = 'challengeLastUser';
  const APP_SCRIPTS = ['challenge-icons.js?v=5', 'challenge-figures.js?v=1', 'challenge-showcase.js?v=1', 'challenge-menu.js?v=10', 'challenge-calendar.js?v=4', 'challenge-workout.js?v=46', 'challenge-testing.js?v=7', 'challenge-test.js?v=49'];
  const SAVE_DELAY = 1500;
  const RETRY_DELAY = 20000;
  const PAGE_URL = location.origin + location.pathname;

  // Read the email link before Supabase clears it from the address bar: a reset link carries type=recovery,
  // and a link that expired or was already used carries an error instead of a login
  const linkParams = new URLSearchParams(location.hash.slice(1) + '&' + location.search.slice(1));
  let recovering = linkParams.get('type') === 'recovery';
  const linkError = linkParams.get('error_code') || linkParams.get('error')
    ? (linkParams.get('error_code') === 'otp_expired'
      ? 'This link has expired or was already used. Please ask for a new one.'
      : 'This link did not work. Please ask for a new one.')
    : '';

  const app = document.getElementById('test-app');
  const bar = document.getElementById('account-bar');
  // The app switches the theme, so its button waits for the app
  const themeButton = document.getElementById('theme-toggle');
  themeButton.hidden = true;
  const db = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

  let user = null;
  let started = false;
  let leaving = false;

  /* ---------- Small helpers ---------- */

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([name, value]) => {
      if (name === 'class') node.className = value;
      else node[name] = value;
    });
    node.append(...children);
    return node;
  }

  function readLocal(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (error) { return null; }
  }

  function writeLocal(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* Storage can be blocked or full. The account still has it. */ }
  }

  function removeLocal(key) {
    try { localStorage.removeItem(key); } catch (error) { /* See writeLocal */ }
  }

  const stateKey = () => 'challengeMember:' + user.id;
  const syncKey = () => 'challengeMember:' + user.id + ':sync';
  const training = () => document.documentElement.classList.contains('workout-open');

  function show(title, text, ...nodes) {
    app.replaceChildren(el('section', { class: 'card account-card' },
      el('h2', { class: 'text-2xl font-bold', textContent: title }),
      text ? el('p', { class: 'text-gray-600 mt-2', textContent: text }) : '',
      ...nodes));
  }

  function actionButton(text, style, action) {
    const button = el('button', { type: 'button', class: style + ' account-button', textContent: text });
    button.addEventListener('click', async () => {
      button.disabled = true;
      try { await action(); } finally { button.disabled = false; }
    });
    return button;
  }

  /* ---------- Login, sign up and password reset ---------- */

  function field(label, props) {
    const input = el('input', { class: 'field', required: true, ...props });
    return { input, node: el('label', { class: 'field-label' }, label, input) };
  }

  // Disables the button while waiting and shows the outcome under the form
  function submitHandler(form, button, action) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const label = button.textContent;
      button.disabled = true;
      button.textContent = 'Please wait...';
      form.querySelector('[data-message]')?.remove();
      let result;
      try {
        result = await action();
      } catch (error) {
        result = { error: 'Something went wrong. Please check your connection and try again.' };
      }
      button.disabled = false;
      button.textContent = label;
      if (result && (result.error || result.success)) {
        const note = el('p', { class: result.error ? 'account-error' : 'account-success', textContent: result.error || result.success });
        note.setAttribute('role', result.error ? 'alert' : 'status');
        note.dataset.message = 'true';
        form.append(note);
      }
    });
  }

  const noConnection = (error) => error.status === 0 || /fetch|network/i.test(error.message || '');

  function loginError(error) {
    if (noConnection(error)) return 'No connection. Please check your internet and try again.';
    if (error.code === 'email_not_confirmed') return 'Please confirm your email first: open the email you got and tap the link.';
    if (error.status === 429) return 'Too many tries. Please wait a few minutes and try again.';
    return 'Wrong email or password.';
  }

  function otherError(error) {
    if (noConnection(error)) return 'No connection. Please check your internet and try again.';
    if (error.status === 429) return 'Too many emails were sent. Please wait a while and try again.';
    return error.message;
  }

  function showAuth(mode, notice) {
    bar.hidden = true;
    const titles = { login: 'Log in', signup: 'Create your account', reset: 'Reset your password' };
    const buttons = { login: 'Log in', signup: 'Create account', reset: 'Send reset link' };
    const intro = {
      login: 'Your plan and training are saved to your account.',
      signup: 'Use the same email you joined the challenge with. If you already use my coaching app, log in with that account instead.',
      reset: 'Enter your email to get a link for choosing a new password.'
    };
    const email = field('Email', { type: 'email', autocomplete: 'email' });
    const password = field(mode === 'signup' ? 'Password, at least 8 characters' : 'Password', {
      type: 'password', autocomplete: mode === 'signup' ? 'new-password' : 'current-password'
    });
    if (mode === 'signup') password.input.minLength = 8;
    const button = el('button', { type: 'submit', class: 'btn-primary account-button', textContent: buttons[mode] });
    const form = el('form', { class: 'account-form' }, email.node);
    if (mode !== 'reset') form.append(password.node);
    form.append(button);
    if (notice) form.prepend(el('p', { class: 'account-error', textContent: notice }));
    if (mode === 'signup') {
      const link = el('a', { href: 'privacy.html', target: '_blank', rel: 'noopener', class: 'underline', textContent: 'privacy policy' });
      form.append(el('p', { class: 'text-sm text-gray-600' }, 'How your data is used: ', link, '.'));
    }

    submitHandler(form, button, async () => {
      const address = email.input.value.trim();
      if (mode === 'reset') {
        const { error } = await db.auth.resetPasswordForEmail(address, { redirectTo: PAGE_URL });
        return error ? { error: otherError(error) } : { success: 'If that email has an account, a reset link is on its way.' };
      }
      if (mode === 'signup') {
        const { data, error } = await db.auth.signUp({ email: address, password: password.input.value, options: { emailRedirectTo: PAGE_URL } });
        if (error) return { error: otherError(error) };
        return data.session ? null : { success: `Almost done! Open the email sent to ${address} and tap the link to confirm it. No email? Check spam, or log in if you already have an account.` };
      }
      const { error } = await db.auth.signInWithPassword({ email: address, password: password.input.value });
      return error ? { error: loginError(error) } : null;
    });

    const links = el('div', { class: 'small-actions mt-3' });
    [['login', 'Log in'], ['signup', 'Create an account'], ['reset', 'Forgot password?']].forEach(([target, text]) => {
      if (target === mode) return;
      const link = el('button', { type: 'button', class: 'link-button', textContent: text });
      link.addEventListener('click', () => showAuth(target));
      links.append(link);
    });
    show(titles[mode], intro[mode], form, links);
  }

  function showNewPassword() {
    const password = field('New password, at least 8 characters', { type: 'password', autocomplete: 'new-password' });
    password.input.minLength = 8;
    const button = el('button', { type: 'submit', class: 'btn-primary account-button', textContent: 'Save new password' });
    const form = el('form', { class: 'account-form' }, password.node, button);
    submitHandler(form, button, async () => {
      const { error } = await db.auth.updateUser({ password: password.input.value });
      if (error) return { error: otherError(error) };
      recovering = false;
      await openAccount();
      return null;
    });
    show('Choose a new password', '', form);
  }

  /* ---------- Comparing two versions of the training ---------- */

  // Only training counts as a change. Which screen or day tab is open does not.
  function withoutScreens(state) {
    const copy = Object.assign({}, state);
    ['tab', 'toolsOpen', 'manual', 'editing'].forEach((key) => { delete copy[key]; });
    ['draft', 'testing'].forEach((key) => {
      if (!copy[key]) return;
      copy[key] = Object.assign({}, copy[key]);
      delete copy[key].activeDay;
    });
    return copy;
  }

  // The database returns keys in its own order, so both sides are written with sorted keys
  function stable(value) {
    if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).filter((key) => value[key] !== undefined).sort().map((key) => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}';
    }
    return JSON.stringify(value === undefined ? null : value);
  }

  const fingerprint = (state) => stable(withoutScreens(state));

  function summary(state) {
    if (!state || !state.results) {
      const tests = state && state.testing ? Object.keys(state.testing.results || {}).length : 0;
      return tests ? `Testing: ${tests} results entered` : 'Nothing logged yet';
    }
    const logs = Object.values(state.logs || {});
    const draftDays = state.draft && state.draft.daysDone ? Object.keys(state.draft.daysDone).length : 0;
    const workouts = logs.reduce((sum, log) => sum + (log.daysDone ? Object.keys(log.daysDone).length : 4), 0) + draftDays;
    const dates = logs.concat(state.draft || []).flatMap((log) => Object.values(log.days || {})).map((day) => day && day.date).filter(Boolean).sort();
    const last = dates.length ? `, last one on ${dates[dates.length - 1]}` : '';
    const cycle = (state.cycles || []).length ? `Cycle ${state.cycles.length + 1}, ` : '';
    const week = state.retesting ? 'retest started' : logs.length >= 9 ? 'all weeks done' : `week ${logs.length + 1}`;
    return `${(cycle + week).replace(/^./, (c) => c.toUpperCase())}, ${workouts} ${workouts === 1 ? 'workout' : 'workouts'} done${last}`;
  }

  /* ---------- Saving ---------- */

  const STATUS_TEXT = {
    saved: 'Saved to your account',
    waiting: 'Saving...',
    offline: 'No connection. Your training is saved on this device and goes to your account when you are back online.',
    conflict: 'Your training was also changed on another device.',
    login: 'You were logged out. Log in again to save your training.',
    access: 'Your challenge access has ended, so new training is saved only on this device. If this is a mistake, email coaching@brunozgela.com.'
  };

  const sync = {
    revision: 0,
    savedText: '',
    latest: null,
    timer: null,
    busy: false,
    status: 'saved',

    // Called by the app after every change
    save(state) {
      this.latest = JSON.parse(JSON.stringify(state));
      writeLocal(stateKey(), this.latest);
      this.changed();
    },

    dirty() {
      return !!this.latest && fingerprint(this.latest) !== this.savedText;
    },

    changed() {
      const dirty = this.dirty();
      writeLocal(syncKey(), { revision: this.revision, dirty });
      if (['conflict', 'login', 'access'].includes(this.status)) return;
      if (!dirty) {
        if (this.status === 'waiting') this.setStatus('saved');
        return;
      }
      this.setStatus(navigator.onLine === false ? 'offline' : 'waiting');
      this.schedule(SAVE_DELAY);
    },

    schedule(delay) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.push(), delay);
    },

    // Returns true when the account has everything
    async push(replace) {
      clearTimeout(this.timer);
      if (this.busy) { this.schedule(300); return false; }
      if (!this.dirty() && !replace) return true;
      if (this.status === 'conflict' && !replace) return false;
      this.busy = true;
      const sent = this.latest;
      let result;
      try {
        result = await db.rpc('save_challenge_progress', { p_state: sent, p_base: this.revision, p_replace: !!replace });
      } catch (error) {
        result = { error };
      }
      this.busy = false;
      if (result.error) {
        const text = result.error.message || '';
        if (/No challenge access/.test(text)) this.setStatus('access');
        else if (/Not logged in|JWT|permission denied/i.test(text)) this.setStatus('login');
        else { this.setStatus('offline'); this.schedule(RETRY_DELAY); }
        return false;
      }
      if (!result.data.ok) {
        this.setStatus('conflict');
        return false;
      }
      this.revision = result.data.revision;
      this.savedText = fingerprint(sent);
      this.setStatus('saved');
      this.changed();
      return !this.dirty();
    },

    setStatus(status) {
      this.status = status;
      drawBar();
    }
  };

  function drawBar() {
    if (!user) return;
    bar.hidden = false;
    const text = el('span', { class: 'account-status is-' + sync.status, textContent: STATUS_TEXT[sync.status] });
    const extra = sync.status === 'conflict' ? 'Choose which to keep' : sync.status === 'login' ? 'Log in' : '';
    const logout = el('button', { type: 'button', class: 'link-button', textContent: 'Log out' });
    logout.addEventListener('click', logOut);
    bar.replaceChildren(text);
    if (extra) {
      const button = el('button', { type: 'button', class: 'link-button', textContent: extra });
      button.addEventListener('click', () => location.reload());
      bar.append(button);
    }
    bar.append(el('span', { class: 'account-email', textContent: user.email || '' }), logout);
  }

  async function logOut() {
    if (started && !(await sync.push()) && sync.dirty()
      && !window.confirm('Your latest training is only on this device, not in your account yet. Log out anyway? It stays on this device until you log in again.')) return;
    leaving = true;
    // Clean copies are removed from the device. Unsaved training stays for the next login.
    if (started && !sync.dirty()) {
      removeLocal(stateKey());
      removeLocal(syncKey());
      removeLocal(stateKey() + ':backup');
    }
    removeLocal(LAST_USER_KEY);
    try { await db.auth.signOut({ scope: 'local' }); } catch (error) { /* Offline: the login below is removed anyway */ }
    removeLocal(SESSION_KEY);
    location.replace(PAGE_URL);
  }

  /* ---------- Opening the account ---------- */

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      document.body.append(el('script', { src, onload: resolve, onerror: () => reject(new Error(src)) }));
    });
  }

  async function startApp(state) {
    if (started) return;
    started = true;
    sync.latest = state;
    window.challengeMember = { state, save: (next) => sync.save(next) };
    if (state) writeLocal(stateKey(), state);
    writeLocal(LAST_USER_KEY, { id: user.id, email: user.email });
    drawBar();
    try {
      for (const src of APP_SCRIPTS) await loadScript(src);
      themeButton.hidden = false;
    } catch (error) {
      show('The app did not load', 'Please check your connection and try again.', actionButton('Try again', 'btn-primary', () => location.reload()));
      return;
    }
    if (state) sync.changed();
  }

  function showConflict(local, remote) {
    const choice = (title, state, label, style, action) => el('div', { class: 'account-choice' },
      el('h3', { class: 'font-bold', textContent: title }),
      el('p', { class: 'text-gray-600 mt-1', textContent: summary(state) }),
      actionButton(label, style, action));
    show('Which training do you want to keep?', 'This device and your account have different training. Choose the one to continue with. The other one will no longer be used.',
      choice('On this device', local, 'Keep this device', 'btn-primary', async () => {
        sync.latest = local;
        sync.revision = 0;
        if (await sync.push(true)) await startApp(local);
        else window.alert('This could not be saved. Please check your connection and try again.');
      }),
      choice('In your account', remote.state, 'Keep my account', 'btn-outline', () => {
        writeLocal(stateKey() + ':backup', local);
        sync.revision = remote.revision;
        sync.savedText = fingerprint(remote.state);
        return startApp(remote.state);
      }));
  }

  function openOffline() {
    const local = readLocal(stateKey());
    if (!local) return false;
    const meta = readLocal(syncKey()) || { revision: 0, dirty: true };
    sync.revision = meta.revision;
    sync.savedText = meta.dirty ? '' : fingerprint(local);
    sync.status = 'offline';
    startApp(local);
    return true;
  }

  function showNoAccess() {
    bar.hidden = true;
    show('No challenge on this account yet', `You are logged in as ${user.email}. If you joined with a different email, log out and use that one.`,
      actionButton('Check again', 'btn-primary', openAccount),
      actionButton('Log out', 'btn-outline', logOut),
      el('p', { class: 'text-sm text-gray-600 mt-4' }, 'Not in the challenge yet? ', el('a', { href: 'challenge.html', class: 'underline', textContent: 'See what it includes' }), '.'));
  }

  /* ---------- Consent: asked once, before any training is stored (GDPR, ratings are health data) ---------- */

  // Raise this when the text below changes in meaning, and every member is asked again
  const CONSENT_VERSION = 1;
  const agreed = (person) => ((person && person.user_metadata) || {}).challenge_consent_version >= CONSENT_VERSION;

  async function hasConsent() {
    if (agreed(user)) return true;
    // The login on this device can be older than a consent given on another one
    try {
      const { data } = await db.auth.getUser();
      if (data && data.user) user = data.user;
    } catch (error) { /* Asking again does no harm */ }
    return agreed(user);
  }

  function showConsent() {
    bar.hidden = true;
    const box = el('input', { type: 'checkbox', required: true });
    const button = el('button', { type: 'submit', class: 'btn-primary account-button', textContent: 'Continue' });
    const point = (title, text) => el('li', {}, el('strong', { textContent: title }), el('span', { class: 'text-gray-600', textContent: text }));
    const form = el('form', { class: 'account-form' },
      el('ul', { class: 'consent-points' },
        point('What is saved', 'Your test results, workouts and how you rate your energy, sleep and effort.'),
        point('Why', 'To build your plan and adapt it to you.'),
        point('Who can see it', 'Only you and Bruno. You can ask to have it deleted at any time.')),
      el('label', { class: 'consent-check' }, box, el('span', { textContent: 'I agree that my training and health data is stored and used for my challenge.' })),
      el('p', { class: 'text-sm text-gray-600' }, 'Under 18? A parent or legal guardian must agree before you continue. ',
        el('a', { href: 'privacy.html', target: '_blank', rel: 'noopener', class: 'underline', textContent: 'Privacy policy' })),
      button);
    submitHandler(form, button, async () => {
      const { data, error } = await db.auth.updateUser({ data: { challenge_consent_version: CONSENT_VERSION, challenge_consent_at: new Date().toISOString() } });
      if (error) return { error: otherError(error) };
      user = data.user;
      await openAccount();
      return null;
    });
    const logout = el('button', { type: 'button', class: 'link-button', textContent: 'Log out' });
    logout.addEventListener('click', logOut);
    show('Before you start', '', form, el('div', { class: 'small-actions mt-3' }, logout));
  }

  async function openAccount() {
    if (started) return;
    show('Loading your training...', '');
    let access;
    let row;
    try {
      [access, row] = await Promise.all([
        db.rpc('has_challenge_access'),
        db.from('challenge_progress').select('state, revision').eq('user_id', user.id).maybeSingle()
      ]);
    } catch (error) {
      access = { error };
      row = { error };
    }
    if (access.error || row.error) {
      if (openOffline()) return;
      show('Your training could not be loaded', 'Please check your connection and try again.', actionButton('Try again', 'btn-primary', openAccount), actionButton('Log out', 'btn-outline', logOut));
      return;
    }
    if (!access.data) { showNoAccess(); return; }
    if (!(await hasConsent())) { showConsent(); return; }

    const remote = row.data;
    const local = readLocal(stateKey());
    const meta = readLocal(syncKey()) || { revision: 0, dirty: false };
    const unsaved = local && meta.dirty;
    if (!remote) {
      // Nothing in the account yet: a copy on this device, if there is one, is the only one
      await startApp(local);
      return;
    }
    if (unsaved && fingerprint(local) !== fingerprint(remote.state) && meta.revision !== remote.revision) {
      showConflict(local, remote);
      return;
    }
    // With the same revision, only this device trained since the last save, so its copy goes up
    sync.revision = remote.revision;
    sync.savedText = fingerprint(remote.state);
    await startApp(unsaved ? local : remote.state);
  }

  // Back in the app after using another device: load what that one saved, but never during a workout or test
  async function checkForNewer() {
    if (!started || sync.busy || sync.dirty() || training()) return;
    try {
      const { data, error } = await db.from('challenge_progress').select('revision').eq('user_id', user.id).maybeSingle();
      if (error) return;
      if (sync.status === 'offline') sync.setStatus('saved');
      if (data && data.revision > sync.revision && !sync.busy && !sync.dirty() && !training()) location.reload();
    } catch (error) { /* Offline: checked again next time */ }
  }

  const catchUp = () => (sync.dirty() ? sync.push() : checkForNewer());

  document.addEventListener('visibilitychange', () => {
    if (!started) return;
    if (document.visibilityState === 'hidden') sync.push();
    else catchUp();
  });
  window.addEventListener('online', () => { if (started) catchUp(); });

  if (!db) {
    show('The app did not load', 'Please check your connection and try again.', actionButton('Try again', 'btn-primary', () => location.reload()));
    return;
  }

  // Supabase asks not to run other requests directly inside this listener, so they wait a tick
  db.auth.onAuthStateChange((event, session) => {
    setTimeout(() => {
      if (leaving) return;
      if (session && session.user) {
        if (started && user && session.user.id !== user.id) { location.reload(); return; }
        const known = user && user.id === session.user.id;
        user = session.user;
        if (event === 'PASSWORD_RECOVERY' || recovering) {
          // A reset link logs the member in, but the new password comes first, whatever order the events arrive in
          if (!started && !(known && recovering)) showNewPassword();
          recovering = true;
        } else if (started) {
          if (sync.status === 'login') sync.status = 'waiting';
          if (sync.status !== 'saved') catchUp();
        } else if (!known) {
          openAccount();
        }
        return;
      }
      if (started) {
        // Logged out from elsewhere: training goes on, and stays on this device until the next login
        if (event === 'SIGNED_OUT') sync.setStatus('login');
        return;
      }
      // Without a connection an old login cannot be renewed, but the copy on this device still works
      const last = readLocal(LAST_USER_KEY);
      if (event === 'INITIAL_SESSION' && !linkError && last && readLocal(SESSION_KEY)) {
        user = last;
        if (openOffline()) return;
      }
      user = null;
      showAuth(linkError ? 'reset' : 'login', event === 'INITIAL_SESSION' ? linkError : '');
    }, 0);
  });
}());
