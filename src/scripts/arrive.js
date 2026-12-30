// Landing on a section: its heading types itself in, like the opening, and the rest settles into place.
// Everything is hidden from here, so without this script the page is simply all visible.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const LETTER = 32; // ms

// A heading that can be typed again and again. It is only split into letters while it is being typed;
// words are kept whole so lines break where they did before, and the plain heading is put back after.
const typed = (heading) => {
  const plain = [...heading.childNodes].map((node) => node.cloneNode(true));
  let timer;

  const stop = () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    heading.replaceChildren(...plain.map((node) => node.cloneNode(true)));
    heading.removeAttribute('aria-label');
  };
  const split = () => {
    heading.setAttribute('aria-label', heading.innerText.replace(/\s+/g, ' '));
    const letters = [], texts = [], walk = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) texts.push(walk.currentNode);
    for (const text of texts) {
      text.replaceWith(...text.data.split(/(\s+)/).filter(Boolean).map((part) => {
        if (!part.trim()) return ' ';
        const word = document.createElement('span');
        word.className = 'w';
        word.setAttribute('aria-hidden', 'true');
        word.append(...[...part].map((c) => {
          const letter = document.createElement('i');
          letter.textContent = c;
          letters.push(letter);
          return letter;
        }));
        return word;
      }));
    }
    return letters.filter((l) => l.offsetParent);
  };
  const type = () => {
    stop();
    const letters = split(), started = performance.now();
    let done = 0;
    const next = () => {
      const upTo = Math.min(letters.length, Math.floor((performance.now() - started) / LETTER) + 1);
      if (upTo > done) {
        letters[done - 1]?.classList.remove('at');
        while (done < upTo) letters[done++].classList.add('on');
        letters[done - 1].classList.add('at');
      }
      timer = done < letters.length ? setTimeout(next, LETTER) : setTimeout(stop, 700); // the cursor waits a moment at the end
    };
    next();
  };
  return { stop, type };
};
const headings = new WeakMap();

// Every section has its own way in. Only opacity, position, size and clipping change, so nothing around it moves.
const SOFT = 'cubic-bezier(.2, .7, .2, 1)';
const entrance = (el, above) => {
  const near = (px) => `0 ${above ? -px : px}px`, wide = innerWidth > 820;
  // The room comes closer, as if you were walking in.
  if (el.id === 'room') return [{ opacity: [0, 1], scale: [.93, 1], translate: [near(20), '0 0'] }, 1000, 0];
  // School is written across, line by line.
  if (el.closest('#education')) return [{ opacity: [0, 1], clipPath: ['inset(0 100% 0 0)', 'inset(0 0 0 0)'] }, 900, 200];
  // The two halves of the page come in from their own sides.
  const side = wide && (el.closest('.dark, .cols > div:first-child') ? -1 : el.closest('.lit, .cols > div:last-child') ? 1 : 0);
  if (el.closest('#questions') && side) return [{ opacity: [0, 1], translate: [`${side * 24}px 0`, '0 0'] }, 600, 70];
  if (side) return [{ opacity: [0, 1], translate: [`${side * 46}px 0`, '0 0'] }, 850, 100];
  return [{ opacity: [0, 1], translate: [near(28), '0 0'] }, 750, 90];
};

// One section at a time: the next one stays out of sight until its top has passed the middle of the screen,
// so it never sits under the end of the one you are still reading.
const LINE = 0.52; // of the way down the screen
const sections = [...document.querySelectorAll('main section, #contact')];
const sectionOf = (el) => el.closest('main section, #contact');
const isLater = (section) => section.classList.contains('later');
let opened = () => {};
const turn = () => {
  for (const section of sections) {
    const later = section.getBoundingClientRect().top > innerHeight * LINE;
    if (later === isLater(section)) continue;
    section.classList.toggle('later', later);
    if (!later) opened(section);
  }
};
let turning = false;
const soon = () => { if (!turning) { turning = true; requestAnimationFrame(() => { turning = false; turn(); }); } };
addEventListener('scroll', soon, { passive: true });
addEventListener('resize', soon);
turn();

const hide = (el) => {
  headings.get(el)?.stop();
  el.classList.add('waiting');
};
const show = (el, order, above) => {
  el.classList.remove('waiting');
  if (headings.has(el)) return headings.get(el).type();
  const [frames, duration, gap] = entrance(el, above);
  el.animate(frames, { duration, delay: order * gap, easing: SOFT, fill: 'backwards' });
};

if (!calm.matches) {
  const parts = document.querySelectorAll('main h2, #contact h2, #room, .prose p, #education li, #work article .inner, .lead, .record .item, #questions .cols h3, #questions .cols li, #contact .half > p, #contact li, #again');
  // Ready again as soon as something has left the screen, so it arrives every time you come back.
  const gone = new IntersectionObserver((entries) => {
    for (const e of entries) if (!e.isIntersecting) hide(e.target);
  });
  const here = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting && e.target.classList.contains('waiting') && !isLater(sectionOf(e.target)))
      .forEach((e, i) => show(e.target, Math.min(i, 6), e.boundingClientRect.top < 0));
  }, { rootMargin: '0px 0px -10% 0px' });
  // A section that has just had its turn brings in whatever part of it is already on screen.
  opened = (section) => {
    const own = [...parts].filter((el) => section.contains(el));
    own.forEach((el) => { here.unobserve(el); hide(el); here.observe(el); });
  };
  for (const el of parts) {
    if (el.matches('h2')) headings.set(el, typed(el));
    if (el.getBoundingClientRect().top >= innerHeight) hide(el);
    gone.observe(el);
    here.observe(el);
  }
  // A link to a section always plays it, even if part of it was already on screen.
  document.addEventListener('click', (event) => {
    const target = event.target.closest?.('a[href^="#"]')?.getAttribute('href');
    const section = target && target !== '#top' && document.querySelector(target);
    if (!section) return;
    const own = [...parts].filter((el) => section.contains(el));
    own.forEach((el) => { here.unobserve(el); hide(el); });
    setTimeout(() => own.forEach((el) => here.observe(el)), 350); // once the page is on its way
  });
}

// The room holds still while nobody can see it. The sky does the same (see weather.js).
const rest = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('resting', !e.isIntersecting)));
document.querySelectorAll('#room').forEach((el) => rest.observe(el));
