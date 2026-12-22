// Exercise Showcase: every exercise of this challenge as a moving figure, with Bruno's video where there is one.
// The list comes from CHALLENGE.exercises, the figures and video ids from challenge-figures.js.
const SHOWCASE_GROUPS = ['Pull', 'Push', 'Legs', 'Abs'];

function showcasePanel() {
  const card = (key) => {
    const { name, video } = FIGURES.list[key];
    return `<li class="showcase-card">
      ${FIGURES.figure(key)}
      <div class="showcase-name">${esc(name.replace(/-/g, '\u2011'))}</div>
      ${video ? `<button type="button" class="showcase-video" data-video="${key}" aria-label="Watch the video: ${esc(name)}">${icon('play', 20)}Video</button>` : ''}
    </li>`;
  };
  return `<div class="grid gap-5">${SHOWCASE_GROUPS.map((group) => {
    const keys = CHALLENGE.exercises.filter((key) => FIGURES.list[key].group === group);
    return keys.length ? `<section><h3 class="showcase-group">${group}</h3><ul class="showcase-grid">${keys.map(card).join('')}</ul></section>` : '';
  }).join('')}</div>`;
}

// Only the figures on screen move, to save the phone's battery
let showcaseWatcher = null;
function watchShowcase() {
  if (showcaseWatcher) showcaseWatcher.disconnect();
  showcaseWatcher = null;
  const figures = document.querySelectorAll('.showcase-card .figure');
  if (!figures.length || !window.IntersectionObserver) return;
  showcaseWatcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) target.unpauseAnimations();
    else target.pauseAnimations();
  }), { rootMargin: '80px' });
  figures.forEach((figure) => showcaseWatcher.observe(figure));
}

// YouTube's privacy-enhanced player. Nothing is loaded from YouTube before the athlete taps Video.
function openShowcaseVideo(key) {
  const { name, video } = FIGURES.list[key];
  const dialog = document.createElement('dialog');
  dialog.className = 'video-dialog';
  dialog.setAttribute('aria-label', name);
  dialog.innerHTML = `<div class="video-dialog-top"><strong>${esc(name)}</strong><button type="button" class="back-button icon-button" aria-label="Close the video">${icon('close', 22)}</button></div>
    ${navigator.onLine
    ? `<iframe src="https://www.youtube-nocookie.com/embed/${video}?autoplay=1&playsinline=1&rel=0" title="${esc(name)} video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
    : '<p>Videos need an internet connection.</p>'}`;
  // Closing removes the player, which also stops the sound
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (event) => { if (event.target === dialog || event.target.closest('button')) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
}
