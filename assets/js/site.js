'use strict';

const one = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function setupNavigation() {
  const button = one('.menu-toggle');
  const menu = one('#menu');
  const compact = matchMedia('(max-width: 760px)');

  function setOpen(open) {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
    menu.hidden = compact.matches && !open;
  }

  function resize() {
    button.hidden = !compact.matches;
    setOpen(false);
  }

  button.parentElement.classList.add('enhanced');
  resize();
  compact.addEventListener('change', resize);
  button.addEventListener('click', () => {
    setOpen(menu.hidden);
    if (!menu.hidden) menu.querySelector('a').focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && compact.matches && !menu.hidden) {
      setOpen(false);
      button.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!button.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!button.contains(event.target) && !menu.contains(event.target)) setOpen(false);
  });
  window.addEventListener('pageshow', resize);
}

function setupHero(hero) {
  const poster = hero.querySelector('.poster');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  let frame;
  function shift(x, y) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      poster.style.setProperty('--mx', x + 'px');
      poster.style.setProperty('--my', y + 'px');
    });
  }
  hero.addEventListener('pointermove', event => {
    if (!pointer.matches || motion.matches) return;
    const area = hero.getBoundingClientRect();
    shift((event.clientX / area.width - .5) * 22, ((event.clientY - area.top) / area.height - .5) * 16);
  });
  hero.addEventListener('pointerleave', () => shift(0, 0));
}

function setupShelf(shelf) {
  const controls = one('.slider-buttons');
  const [prev, next] = controls.querySelectorAll('button');
  controls.hidden = false;

  // Measure the cards, so RTL scroll offsets work at every breakpoint.
  function edges() {
    const area = shelf.getBoundingClientRect();
    prev.disabled = shelf.firstElementChild.getBoundingClientRect().right <= area.right + 2;
    next.disabled = shelf.lastElementChild.getBoundingClientRect().left >= area.left - 2;
  }
  function move(step) {
    const [first, second] = shelf.children;
    const gapAndWidth = first.getBoundingClientRect().left - second.getBoundingClientRect().left;
    const page = Math.max(1, Math.round(shelf.clientWidth / gapAndWidth));
    shelf.scrollBy({ left: -step * gapAndWidth * page, behavior: motion.matches ? 'instant' : 'smooth' });
  }
  for (const button of [prev, next]) {
    button.addEventListener('click', () => move(Number(button.dataset.step)));
  }
  shelf.addEventListener('scroll', edges, { passive: true });
  new ResizeObserver(edges).observe(shelf);
  edges();
}

function normalizeName(text) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/ك/g, 'ک').replace(/[يى]/g, 'ی')
    .replace(/[آأإ]/g, 'ا')
    .replace(/[\s\u200c\u200d\u064b-\u065fـ-]+/g, '');
}

function setupDirectory(directory) {
  const filters = directory.querySelector('.filters');
  const chips = filters.querySelectorAll('[data-filter]');
  const search = filters.querySelector('input');
  const tiles = [...directory.querySelectorAll('.tile')];
  const random = directory.querySelector('.lucky');
  const empty = directory.querySelector('.empty');
  const count = directory.querySelector('#count');
  const dialog = one('#pick');
  const numbers = new Intl.NumberFormat('fa-IR');
  let category = '';
  let matches = [];
  let previous;

  function update() {
    const query = normalizeName(search.value);
    for (const chip of chips) {
      chip.setAttribute('aria-pressed', String(chip.dataset.filter === category));
    }
    matches = tiles.filter(tile => {
      tile.hidden = (category && tile.dataset.kind !== category) ||
        !normalizeName(tile.dataset.name + ' ' + tile.dataset.game).includes(query);
      return !tile.hidden;
    });
    count.textContent = numbers.format(matches.length) + ' بازی';
    empty.hidden = matches.length !== 0;
    random.hidden = matches.length === 0 || !dialog.showModal;
  }

  function pick() {
    const options = matches.length > 1 ? matches.filter(tile => tile !== previous) : matches;
    const game = options[Math.floor(Math.random() * options.length)];
    if (!game) return;
    previous = game;
    const image = game.querySelector('img').cloneNode();
    image.loading = 'eager';
    dialog.querySelector('.pick-art').replaceChildren(image);
    dialog.querySelector('h2').textContent = game.dataset.name;
    dialog.querySelector('.pick-result span').textContent = game.querySelector('.tile-body div span').textContent;
    dialog.querySelector('a').href = game.href;
    dialog.querySelector('#reroll').hidden = matches.length < 2;
  }

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      category = chip.dataset.filter;
      update();
    });
  }
  search.addEventListener('input', update);
  empty.querySelector('button').addEventListener('click', () => {
    category = search.value = '';
    update();
    search.focus();
  });
  random.addEventListener('click', () => {
    pick();
    dialog.showModal();
  });
  dialog.querySelector('#reroll').addEventListener('click', pick);
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  filters.hidden = directory.querySelector('.results').hidden = false;
  window.addEventListener('pageshow', update);
  update();
}

function setupShare(button) {
  const output = one('.share-msg');
  let timer;
  button.hidden = false;
  button.addEventListener('click', async () => {
    const url = location.href.split('#')[0];
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(url);
      output.textContent = 'لینک بازی کپی شد.';
      timer = setTimeout(() => { output.textContent = ''; }, 3000);
    } catch {
      output.textContent = url;
    }
  });
}

setupNavigation();
if (one('.hero')) setupHero(one('.hero'));
if (one('#rack')) setupShelf(one('#rack'));
if (one('.catalogue')) setupDirectory(one('.catalogue'));
if (one('.share')) setupShare(one('.share'));
