const menuButton = document.querySelector('[data-menu-button]');
const nav = document.querySelector('[data-nav]');
const header = document.querySelector('[data-header]');

function setMenuOpen(open) {
  menuButton?.setAttribute('aria-expanded', String(open));
  const label = menuButton?.querySelector('.sr-only');
  if (label) label.textContent = open ? 'Close menu' : 'Open menu';
  nav?.classList.toggle('is-open', open);
}
menuButton?.addEventListener('click', () => {
  setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true');
});
nav?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setMenuOpen(false));
});
header?.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') {
    event.preventDefault();
    setMenuOpen(false);
    menuButton.focus();
  }
});

let lastScroll = 0;
window.addEventListener('scroll', () => {
  const current = window.scrollY;
  header?.classList.toggle('is-compact', current > 36);
  header?.classList.toggle('is-hidden', current > lastScroll && current > 500);
  lastScroll = current;
}, { passive: true });

const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-visible');
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.05, rootMargin: '0px 0px 80px 0px' });

document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

const loopButton = document.querySelector('[data-loop-button]');
const loopNodes = [...document.querySelectorAll('[data-loop-node]')];
let loopStep = 0;
let loopTimer;

function showLoopStep(index) {
  loopStep = index % loopNodes.length;
  loopNodes.forEach((node, nodeIndex) => node.classList.toggle('active', nodeIndex === loopStep));
}

function playLoop() {
  window.clearInterval(loopTimer);
  showLoopStep(0);
  loopButton?.classList.add('is-playing');
  let count = 0;
  loopTimer = window.setInterval(() => {
    count += 1;
    showLoopStep(count);
    if (count >= loopNodes.length + 1) {
      window.clearInterval(loopTimer);
      loopButton?.classList.remove('is-playing');
    }
  }, 820);
}

loopButton?.addEventListener('click', playLoop);

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
}

// Pilot brief: compose a structured email from the four brief fields and
// hand it to the visitor's own mail client. No backend, nothing stored,
// nothing sent until the visitor presses send in their client.
const briefForm = document.querySelector('[data-pilot-brief]');
briefForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(briefForm);
  const lines = [
    ['What workflow is failing?', data.get('workflow')],
    ['Who uses it?', data.get('users')],
    ['What systems or documents are involved?', data.get('systems')],
    ['What would a successful pilot demonstrate?', data.get('success')],
  ].map(([label, value]) => `${label}\n${String(value || '').trim() || '—'}`);
  const subject = encodeURIComponent('Workflow Transformation Pilot — brief');
  const body = encodeURIComponent(lines.join('\n\n'));
  window.location.href = `mailto:chris@quantumheronlabs.com?subject=${subject}&body=${body}`;
});

// BorderBeam motif (estate spec: borderbeam-motif/MOTIF.md, HeronGold
// #CFA85C only, state never decoration). The pilot-brief form is this
// site's ONLY qualifying live state, so it is the only element that can
// beam. Binding choice: the FORM CONTAINER beams while any field inside
// it is focused — one beam per screen, never one per field, and never on
// any static/marketing block. focusin/focusout bubble: moving between
// fields keeps the beam on; it drops only when focus leaves the fields.
const briefFieldSelector = 'input, textarea';
briefForm?.addEventListener('focusin', (event) => {
  if (event.target.matches(briefFieldSelector)) briefForm.classList.add('beam-active');
});
briefForm?.addEventListener('focusout', (event) => {
  const next = event.relatedTarget;
  if (!(next instanceof Element) || !briefForm.contains(next) || !next.matches(briefFieldSelector)) {
    briefForm.classList.remove('beam-active');
  }
});

// Companion clearance: hide the fixed Heron companion while the footer is
// on screen so it can never overlap the footer's Top link.
const footerEl = document.querySelector('footer');
if (footerEl && 'IntersectionObserver' in window) {
  new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      document.documentElement.classList.toggle('footer-in-view', entry.isIntersecting);
    });
  }, { threshold: 0.05 }).observe(footerEl);
}

// Pillar track (root router): the centred card is the focused door —
// it gets .is-focused AND the site's one BorderBeam (.beam-active,
// HeronGold; see border-beam.css). One beam per screen: focusing a card
// clears the beam from every other card. The bottom pill nav mirrors
// the focused door.
const pillarTrack = document.querySelector('[data-pillar-track]');
const pillarCards = [...document.querySelectorAll('[data-pillar-card]')];
const doorScenes = [...document.querySelectorAll('[data-door-scene]')];
const pillFor = (name) => document.querySelector(`[data-pill="${name}"]`);
// Heron companion pose (root landing only): ONE heron — the fixed
// bottom-right companion — re-poses to match the centred card. The
// companion bundle exposes window.HeronCompanion.setState(state,
// label, transient); "Ready" is on its label whitelist, so the bubble
// stays "HERON / Ready" in every pose. State -> atlas row: building
// 4, listening 1, learning 3, awaiting_approval 5 (hand-up), idle 0
// (the fallback it shows today). The companion's bootstrap resets it
// to idle once it settles (and its socket can reset it later); every
// reset fires 'heron:companion-state', so if that event reports a
// state that is not the current card's pose, re-apply ours. On this
// anonymous page the companion's own transitions are only resets —
// there is no chat/activity state flow here to fight.
const companionPoseByDoor = { contracting: 'building', community: 'listening', education: 'learning' };
let companionPose = 'idle';
function applyCompanionPose() {
  const companion = window.HeronCompanion;
  if (!companion || typeof companion.setState !== 'function') return;
  try { companion.setState(companionPose, 'Ready', false); } catch { /* companion not mounted — nothing to pose */ }
}
function setCompanionPose(state) {
  companionPose = state;
  applyCompanionPose();
}
if (pillarTrack) {
  window.addEventListener('heron:companion-state', (event) => {
    if (event.detail && event.detail.state && event.detail.state !== companionPose) applyCompanionPose();
  });
}

let focusedCard = null;

function setFocusedCard(card) {
  if (!card || card === focusedCard) return;
  focusedCard = card;
  pillarCards.forEach((c) => {
    const on = c === card;
    c.classList.toggle('is-focused', on);
    c.classList.toggle('beam-active', on);
  });
  const door = card.getAttribute('data-door');
  document.querySelectorAll('[data-pill]').forEach((pill) => {
    pill.classList.toggle('is-active', pill.getAttribute('data-pill') === door);
  });
  const prev = document.querySelector('[data-track-prev]');
  const next = document.querySelector('[data-track-next]');
  const i = pillarCards.indexOf(card);
  // Door scenes: the focused door's scene is the stage (see landing.css).
  doorScenes.forEach((scene, sceneIndex) => scene.classList.toggle('is-active', sceneIndex === i));
  if (prev) prev.disabled = i <= 0;
  if (next) next.disabled = i >= pillarCards.length - 1;
  // The bottom-right companion wears the centred door's pose.
  setCompanionPose(companionPoseByDoor[door] || 'idle');
}

function focusClosestCard() {
  if (!pillarTrack || !pillarCards.length) return;
  const mid = pillarTrack.getBoundingClientRect().left + pillarTrack.clientWidth / 2;
  let best = null, bestDist = Infinity;
  pillarCards.forEach((c) => {
    const r = c.getBoundingClientRect();
    const d = Math.abs(r.left + r.width / 2 - mid);
    if (d < bestDist) { bestDist = d; best = c; }
  });
  setFocusedCard(best);
}

if (pillarTrack && pillarCards.length) {
  pillarCards.forEach((c, i) => c.setAttribute('data-door', ['contracting', 'community', 'education'][i] || ''));
  let ticking = false;
  pillarTrack.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { focusClosestCard(); ticking = false; });
  }, { passive: true });
  const step = (dir) => {
    const i = Math.max(0, Math.min(pillarCards.length - 1, pillarCards.indexOf(focusedCard) + dir));
    pillarCards[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };
  document.querySelector('[data-track-prev]')?.addEventListener('click', () => step(-1));
  document.querySelector('[data-track-next]')?.addEventListener('click', () => step(1));
  setFocusedCard(pillarCards[0]);

  // The nudge: the first time the track scrolls into view, bump it
  // sideways and back once, so the horizontal scroll is discoverable.
  // Skipped for reduced motion and if the visitor already scrolled it.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const nudgeObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        nudgeObserver.disconnect();
        if (pillarTrack.scrollLeft > 0) return;
        const t0 = performance.now();
        const bump = (now) => {
          const t = Math.min(1, (now - t0) / 900);
          pillarTrack.scrollLeft = 56 * Math.sin(Math.PI * t);
          if (t < 1) requestAnimationFrame(bump);
          else { pillarTrack.scrollLeft = 0; focusClosestCard(); }
        };
        requestAnimationFrame(bump);
      });
    }, { threshold: 0.35 });
    nudgeObserver.observe(pillarTrack);
  }
}

// Landing pills switch cards: a pill with data-goto-card focuses that
// card in the track instead of navigating (its href stays the no-JS
// fallback, straight to the door page).
document.querySelectorAll('[data-goto-card]').forEach((pill) => {
  pill.addEventListener('click', (event) => {
    const card = pillarCards[Number(pill.getAttribute('data-goto-card'))];
    if (!card) return;
    event.preventDefault();
    card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  });
});

// Wheel over the track scrolls the track sideways (the landing page
// itself never scrolls vertically). A card whose own copy overflows
// keeps its internal vertical scroll (the inner .pillar-card-scroll,
// never the beam-carrying card itself) until it reaches the end.
if (pillarTrack) {
  pillarTrack.addEventListener('wheel', (event) => {
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const card = event.target.closest('.pillar-card');
    const scroller = card?.querySelector('.pillar-card-scroll') || event.target.closest('.pillar-card-scroll');
    if (scroller && scroller.scrollHeight > scroller.clientHeight) {
      const up = event.deltaY < 0;
      const canScroll = up ? scroller.scrollTop > 0
        : scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1;
      if (canScroll) return;
    }
    event.preventDefault();
    pillarTrack.scrollLeft += event.deltaY;
  }, { passive: false });
}

// Bottom pill nav: Home re-lights when the hero is on screen (landing).
const heroEl = document.querySelector('.hero');
if (heroEl && pillFor('home') && 'IntersectionObserver' in window) {
  new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting || !pillarTrack) return;
      document.querySelectorAll('[data-pill]').forEach((pill) => {
        pill.classList.toggle('is-active', pill.getAttribute('data-pill') === 'home');
      });
    });
  }, { threshold: 0.4 }).observe(heroEl);
}

// Contact modal: the Contact pill opens it; Esc / backdrop / × close it.
const contactModal = document.querySelector('[data-contact-modal]');
if (contactModal) {
  document.querySelectorAll('[data-contact-open]').forEach((btn) => {
    btn.addEventListener('click', () => contactModal.showModal());
  });
  contactModal.querySelector('[data-contact-close]')?.addEventListener('click', () => contactModal.close());
  // Native modal makes the background inert; explicit edge wrapping keeps a
  // keyboard-only visitor in this task across repeated Tab/Shift+Tab cycles.
  contactModal.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || !contactModal.open) return;
    const stops = [...contactModal.querySelectorAll('button:not([disabled]), a[href]')]
      .filter(el => el.getClientRects().length > 0);
    if (!stops.length) return;
    const active = document.activeElement;
    if (event.shiftKey && active === stops[0]) {
      event.preventDefault(); stops.at(-1).focus();
    } else if (!event.shiftKey && active === stops.at(-1)) {
      event.preventDefault(); stops[0].focus();
    }
  });
  // While the Contact modal is open, the companion raises a wing
  // (hand-up / awaiting_approval). Esc, backdrop, and x all funnel
  // through the dialog's close event, which returns the companion to
  // the centred card's pose. Root landing only (pillarTrack present).
  if (pillarTrack) {
    document.querySelectorAll('[data-contact-open]').forEach((btn) => {
      btn.addEventListener('click', () => setCompanionPose('awaiting_approval'));
    });
    contactModal.addEventListener('close', () => {
      const door = focusedCard?.getAttribute('data-door');
      setCompanionPose(companionPoseByDoor[door] || 'idle');
    });
  }
  contactModal.addEventListener('click', (event) => {
    if (event.target === contactModal) contactModal.close();
  });
}
