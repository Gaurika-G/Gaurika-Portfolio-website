// ============================================================
// START AT THE TOP ON RELOAD
// ============================================================
// Browsers restore the previous scroll position on reload; always show the
// hero instead. Links straight to a section (#projects) still work.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  const toTop = () => window.scrollTo({ top: 0, behavior: 'instant' });
  toTop();
  window.addEventListener('load', toTop);
}

// ============================================================
// KEEP THE HERO TEXT OFF THE FACE IN THE PHOTO
// ============================================================
function setupHeroPhoto() {
  const photo = document.querySelector('.home-background-image');
  const content = document.querySelector('.home-content');
  const intro = content?.querySelector('p');
  if (!photo || !intro) return;
  const GAP = 14;
  const place = () => {
    // offsetTop ignores the fade-in transform, unlike getBoundingClientRect.
    const introBottom = content.offsetTop + intro.offsetTop + intro.offsetHeight;
    photo.style.setProperty('--face-top', `${introBottom + GAP}px`);
  };
  place();
  window.addEventListener('resize', place);
  document.fonts?.ready.then(place);
}
setupHeroPhoto();

// ============================================================
// TYPING EFFECT
// ============================================================
const typingText = document.getElementById('typing-text');
const words = ['AI/ML Developer', 'Full Stack Developer', 'Machine Learning Engineer', 'Software Engineer', 'Data Scientist'];
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let wordIndex = 0, charIndex = 0, isDeleting = false, typingSpeed = 100;

function typeEffect() {
  const word = words[wordIndex];
  typingText.textContent = word.substring(0, charIndex);
  if (!isDeleting && charIndex < word.length) { charIndex++; typingSpeed = 100; }
  else if (isDeleting && charIndex > 0)       { charIndex--; typingSpeed = 50; }
  else {
    isDeleting = !isDeleting;
    wordIndex = !isDeleting ? (wordIndex + 1) % words.length : wordIndex;
    typingSpeed = isDeleting ? 1600 : 500;
  }
  setTimeout(typeEffect, typingSpeed);
}

// ============================================================
// AUTO-SCROLL — RAF-driven, no CSS animation (arrows work!)
// ============================================================
const scrollers = {};

function setupAutoScroll(sectionId) {
  const container = document.querySelector(`#${sectionId} .scroll-content`);
  if (!container || container.dataset.cloned) return;
  // Reduced motion: no marquee; CSS lets the row scroll natively instead.
  if (prefersReducedMotion) { container.style.animation = 'none'; return; }

  // Clone items for seamless infinite loop
  [...container.children].forEach(item => {
    const clone = item.cloneNode(true);
    clone.dataset.isClone = 'true';
    container.appendChild(clone);
  });
  container.dataset.cloned = 'true';

  // Disable CSS animation — we drive it with JS instead
  container.style.animation = 'none';
  container.style.willChange = 'transform';

  let pos = 0;
  let paused = false;
  const SPEED = 60; // px per second
  // Hovering glides the row to a stop; velocity eases toward its target, a
  // little faster when stopping than when starting again.
  const EASE_DOWN = 5;
  const EASE_UP = 2.2;
  let hovering = false;
  let velocity = 0;
  let lastTime = performance.now();
  // After a drag or swipe the row coasts, then waits briefly before resuming.
  let fling = 0;
  let resumeAt = 0;

  // One loop is the distance from the first card to its clone. Half the
  // scroll width is off by the row's padding, which made the seam jump.
  const originalCount = container.children.length / 2;
  function half() {
    const clone = container.children[originalCount];
    return clone.offsetLeft - container.children[0].offsetLeft;
  }
  function wrap(p) { const h = half(); return ((p % h) + h) % h; }
  function render() { container.style.transform = `translate3d(-${pos}px, 0, 0)`; }

  // Open the experience row with the two newest roles in the middle of the
  // viewport (just the newest on narrow screens). The clones of the last cards
  // fill the left side, so starting mid-loop never shows a blank edge.
  let started = false;
  function centerFeatured() {
    if (sectionId !== 'experience' || started) return;
    const cards = container.querySelectorAll('.card:not([data-is-clone])');
    if (!cards.length) return;
    const viewWidth = container.parentElement.offsetWidth;
    const first = cards[0];
    const second = cards[1];
    const pairFits = second &&
      second.offsetLeft + second.offsetWidth - first.offsetLeft <= viewWidth - 32;
    const last = pairFits ? second : first;
    const middle = (first.offsetLeft + last.offsetLeft + last.offsetWidth) / 2;
    pos = wrap(middle - viewWidth / 2);
    render();
  }
  requestAnimationFrame(centerFeatured);
  window.addEventListener('load', centerFeatured);
  window.addEventListener('resize', centerFeatured);

  // Hold still until the section is on screen, so visitors land on the
  // newest card instead of wherever the marquee drifted to while off-screen.
  let inView = false;
  let holdUntil = 0;
  const HOLD_MS = sectionId === 'experience' ? 1200 : 600;
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView && holdUntil === 0) holdUntil = performance.now() + HOLD_MS;
  }, { threshold: 0.35 }).observe(container.parentElement);

  let dragging = false;

  function tick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (!dragging && !container._nudging) {
      if (Math.abs(fling) > 5) {
        pos = wrap(pos + fling * dt);
        fling *= Math.exp(-5 * dt);
        render();
      } else {
        fling = 0;
        const moving = !paused && !hovering && inView && holdUntil &&
          now >= holdUntil && now >= resumeAt;
        const target = moving ? SPEED : 0;
        const ease = target > velocity ? EASE_UP : EASE_DOWN;
        velocity += (target - velocity) * Math.min(1, dt * ease);
        if (velocity > 0.05) {
          started = true;
          pos = wrap(pos + velocity * dt);
          render();
        }
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  container.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse') hovering = true;
  });
  container.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse') hovering = false;
  });

  // Drag with the mouse or swipe on touch. The row only takes over once the
  // pointer has moved a few pixels, so plain clicks still open cards.
  const DRAG_THRESHOLD = 6;
  let startX = 0;
  let startPos = 0;
  let lastX = 0;
  let lastMoveTime = 0;
  let dragVelocity = 0;
  let pointerId = null;
  let suppressClick = false;

  container.addEventListener('pointerdown', e => {
    if (e.button !== 0 || container._nudging) return;
    pointerId = e.pointerId;
    startX = lastX = e.clientX;
    startPos = pos;
    lastMoveTime = performance.now();
    dragVelocity = 0;
    fling = 0;
  });
  container.addEventListener('pointermove', e => {
    if (e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    if (!dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      dragging = true;
      started = true;
      velocity = 0;
      container.classList.add('dragging');
      try { container.setPointerCapture(e.pointerId); } catch (_) { /* pointer already released */ }
    }
    const now = performance.now();
    const elapsed = Math.max(1, now - lastMoveTime) / 1000;
    dragVelocity = 0.8 * ((lastX - e.clientX) / elapsed) + 0.2 * dragVelocity;
    lastX = e.clientX;
    lastMoveTime = now;
    pos = wrap(startPos - dx);
    render();
  });
  function endDrag(e) {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (!dragging) return;
    dragging = false;
    suppressClick = true;
    container.classList.remove('dragging');
    const idle = performance.now() - lastMoveTime > 80;
    fling = idle ? 0 : Math.max(-1400, Math.min(1400, dragVelocity));
    resumeAt = performance.now() + (e.pointerType === 'mouse' ? 600 : 2000);
  }
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);
  // A drag ends with a click on the card under the pointer; swallow it so
  // dragging never opens a card by accident.
  container.addEventListener('click', e => {
    if (!suppressClick) return;
    suppressClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  container.addEventListener('dragstart', e => e.preventDefault());

  function cardStep() {
    const cards = container.children;
    if (cards.length < 2) return 400;
    return cards[1].offsetLeft - cards[0].offsetLeft;
  }

  scrollers[sectionId] = {
    pause()  { container._cardOpen = true;  paused = true; },
    resume() { container._cardOpen = false; paused = false; },
    step(direction) {
      // direction 1 = forward (right arrow), -1 = back (left arrow). Snap to
      // the nearest card edge first so each press moves exactly one card.
      started = true;
      velocity = 0;
      fling = 0;
      const stepSize = cardStep();
      const h = half();
      let target = (Math.round(pos / stepSize) + direction) * stepSize;
      // Shift into the duplicate half before animating across the loop seam.
      if (target < 0) { pos += h; target += h; render(); }
      if (target >= h) { pos -= h; target -= h; render(); }
      void container.offsetWidth;
      pos = target;
      container._nudging = true;
      container.style.transition = 'transform 0.55s cubic-bezier(0.22,1,0.36,1)';
      render();
      clearTimeout(container._stepTimer);
      container._stepTimer = setTimeout(() => {
        container._nudging = false;
        container.style.transition = 'none';
        resumeAt = performance.now() + 1500;
      }, 570);
    }
  };
}

// ============================================================
// CARD EXPAND / COLLAPSE
// ============================================================
function toggleCard(card) {
  if (!card) return;
  const body = card.querySelector('.card-body');
  const btn  = card.querySelector('.toggle-btn');
  if (!body) return;

  const isOpen = body.classList.contains('active');
  const section = card.closest('section') || card.closest('.certifications');
  const sectionId = section?.id;

  document.querySelectorAll('.card-body.active').forEach(openBody => {
    const other = openBody.closest('.card');
    if (other === card) return;
    openBody.classList.remove('active');
    other.classList.remove('card-expanded');
    other.querySelector('.toggle-btn')?.classList.remove('active');
    const otherSec = other.closest('section') || other.closest('.certifications');
    if (otherSec?.id && scrollers[otherSec.id]) scrollers[otherSec.id].resume();
  });

  if (isOpen) {
    body.classList.remove('active');
    card.classList.remove('card-expanded');
    if (btn) btn.classList.remove('active');
    if (sectionId && scrollers[sectionId]) scrollers[sectionId].resume();
  } else {
    body.classList.add('active');
    card.classList.add('card-expanded');
    if (btn) btn.classList.add('active');
    if (sectionId && scrollers[sectionId]) scrollers[sectionId].pause();
  }
}

function setupExpandableCards() {
  document.addEventListener('click', e => {
    if (e.target.tagName === 'A') return;
    const btn = e.target.closest('.toggle-btn');
    if (btn) { e.stopPropagation(); toggleCard(btn.closest('.card')); return; }
    const card = e.target.closest('.card');
    if (card) toggleCard(card);
  });
}

// ============================================================
// SCROLL ARROW BUTTONS
// ============================================================
function setupManualScroll() {
  document.querySelectorAll('.scroll-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      const s = scrollers[btn.dataset.section];
      if (s) s.step(btn.classList.contains('scroll-left') ? -1 : 1);
    });
  });
}

// ============================================================
// CONTACT FORM
// ============================================================
function setupContactForm() {
  const form = document.getElementById('contactForm');
  const msg  = document.getElementById('formMessage');
  if (!form) return;

  function showMessage(text, kind) {
    msg.textContent = text;
    msg.className = `form-message ${kind}`;
    msg.style.opacity = '1';
    setTimeout(() => { msg.style.opacity = '0'; }, 8000);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = new FormData(form);
    if (d.get('botcheck')) return;
    const accessKey = form.dataset.accessKey;

    if (!accessKey) {
      window.location.href = `mailto:g5gupta@uwaterloo.ca?subject=${encodeURIComponent(d.get('subject'))}&body=${encodeURIComponent(`Name: ${d.get('name')}\nEmail: ${d.get('email')}\n\n${d.get('message')}`)}`;
      showMessage('Opening your email app. If nothing opens, email g5gupta@uwaterloo.ca directly.', 'success');
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    const orig = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending…';
    btn.disabled = true;
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: accessKey,
          name: d.get('name'),
          email: d.get('email'),
          subject: `Portfolio: ${d.get('subject')}`,
          message: d.get('message'),
          from_name: 'Portfolio contact form',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Send failed');
      showMessage('Thanks! Your message was sent. I\'ll get back to you soon.', 'success');
      form.reset();
    } catch {
      showMessage('Sorry, that didn\'t send. Please email g5gupta@uwaterloo.ca directly.', 'error');
    } finally {
      btn.innerHTML = orig;
      btn.disabled = false;
    }
  });
}

// ============================================================
// MOBILE MENU
// ============================================================
function setupMobileMenu() {
  const hamburger = document.querySelector('.hamburger');
  const navMenu   = document.querySelector('.nav-menu');
  if (!hamburger || !navMenu) return;
  hamburger.setAttribute('aria-expanded', 'false');
  const close = () => { hamburger.classList.remove('active'); navMenu.classList.remove('active'); hamburger.setAttribute('aria-expanded', 'false'); };
  hamburger.addEventListener('click', () => {
    const open = navMenu.classList.toggle('active');
    hamburger.classList.toggle('active', open);
    hamburger.setAttribute('aria-expanded', String(open));
  });
  document.querySelectorAll('.nav-link').forEach(l => l.addEventListener('click', close));
}

// ============================================================
// SMOOTH SCROLL
// ============================================================
function setupSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      const t = document.querySelector(a.getAttribute('href'));
      if (t) window.scrollTo({ top: t.offsetTop - 80, behavior: 'smooth' });
    });
  });
}

// ============================================================
// NAVBAR
// ============================================================
function setupNavbar() {
  const nav = document.querySelector('.navbar');
  window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 80), { passive: true });
}

// ============================================================
// SCROLL-IN ANIMATIONS
// ============================================================
function setupScrollAnimations() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.style.opacity = '1'; e.target.style.transform = 'translateY(0)'; obs.unobserve(e.target); }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
  document.querySelectorAll('.section-title, .skills-column, .about-info, .about-grid > *, .horizontal-scroll-container, .contact-info, #contactForm').forEach(el => {
    el.style.opacity = '0'; el.style.transform = 'translateY(28px)';
    el.style.transition = 'opacity 0.8s cubic-bezier(0.22,1,0.36,1), transform 0.8s cubic-bezier(0.22,1,0.36,1)';
    obs.observe(el);
  });
}

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(typeEffect, 800);
  setupExpandableCards();
  setupManualScroll();
  setupContactForm();
  setupMobileMenu();
  setupSmoothScroll();
  setupNavbar();
  setupScrollAnimations();
  ['experience', 'projects', 'certifications'].forEach(id => setupAutoScroll(id));
});
