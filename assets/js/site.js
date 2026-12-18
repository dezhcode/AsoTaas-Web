'use strict';

const one = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function setupNavigation() {
  const header = one('.bar');
  // CSS keeps the header pinned. Only change its surface when content passes underneath.
  function updateHeader() {
    header.classList.toggle('scrolled', window.scrollY > 8);
  }
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('pageshow', updateHeader);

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
    if (!menu.hidden) menu.querySelector('a').focus({preventScroll: true});
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && compact.matches && !menu.hidden) {
      setOpen(false);
      button.focus({preventScroll: true});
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
  const art = hero.querySelector('.hero-art');
  const dust = art.querySelector('.dust');
  const pointer = matchMedia('(hover:hover) and (pointer:fine)');
  let frame;

  function light(event) {
    if (motion.matches || !pointer.matches) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const rect = art.getBoundingClientRect();
      art.style.setProperty('--gx', (40 + 32 * (event.clientX - rect.left) / rect.width) + '%');
      art.style.setProperty('--gy', (10 + 27 * (event.clientY - rect.top) / rect.height) + '%');
    });
  }

  function ambience() {
    dust.replaceChildren();
    if (motion.matches) return;
    for (let i = 0; i < 15; i++) {
      const mote = document.createElement('i');
      mote.style.left = (9 + Math.random() * 82) + '%';
      mote.style.top = (18 + Math.random() * 79) + '%';
      mote.style.setProperty('--time', (6 + Math.random() * 6) + 's');
      mote.style.setProperty('--delay', -Math.random() * 12 + 's');
      mote.style.setProperty('--size', (1 + Math.random() * 1.8) + 'px');
      dust.append(mote);
    }
  }
  motion.addEventListener('change', ambience);
  ambience();
  hero.addEventListener('pointermove', light);
  hero.addEventListener('pointerleave', () => {
    art.style.removeProperty('--gx');
    art.style.removeProperty('--gy');
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      for (const move of art.getAnimations({subtree: true})) {
        if (move.effect.getTiming().iterations === Infinity) {
          if (entry.isIntersecting) move.play();
          else move.pause();
        }
      }
    }).observe(hero);
  }
}

function setupShowcase(showcase) {
  const button = showcase.querySelector('.toggle-preview');
  let paused = false;
  let visible = true;
  function update() {
    const playing = !motion.matches && !paused;
    button.hidden = motion.matches;
    button.classList.toggle('paused', !playing);
    button.setAttribute('aria-label', playing ? 'توقف پیش‌نمایش' : 'پخش پیش‌نمایش');
    showcase.classList.toggle('is-playing', playing && visible && !document.hidden);
  }
  button.addEventListener('click', () => {
    paused = !paused;
    update();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(showcase);
  }
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  update();
}

const savedKey = 'asotaas.saved.v1';
let saved = new Set();
let inMemory = false;
let notifyTimer;
function notify(message) {
  const toast = one('.toast');
  clearTimeout(notifyTimer);
  toast.textContent = message;
  notifyTimer = setTimeout(() => { toast.textContent = ''; }, 2500);
}

function setupBookmarks() {
  const buttons = document.querySelectorAll('[data-save]');
  const shortcut = one('.saved-link');
  shortcut.hidden = false;

  function sync() {
    shortcut.classList.toggle('has-saved', saved.size > 0);
    for (const button of buttons) {
      const marked = saved.has(button.dataset.save);
      button.hidden = false;
      button.setAttribute('aria-pressed', String(marked));
      button.title = marked ? 'حذف از نشان‌شده‌ها' : 'افزودن به نشان‌شده‌ها';
      button.setAttribute('aria-label', marked
        ? 'حذف ' + button.dataset.label + ' از نشان‌شده‌ها'
        : 'نشان کردن ' + button.dataset.label);
    }
    document.dispatchEvent(new Event('bookmarkschange'));
  }
  function read() {
    if (!inMemory) {
      try {
        const data = JSON.parse(localStorage.getItem(savedKey) || '[]');
        saved = new Set(Array.isArray(data) ? data : []);
      } catch { inMemory = true; }
    }
    sync();
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const key = button.dataset.save;
      if (saved.has(key)) saved.delete(key);
      else saved.add(key);
      try {
        localStorage.setItem(savedKey, JSON.stringify([...saved]));
      } catch { inMemory = true; }
      sync();
      const message = saved.has(key) ? ' به نشان‌شده‌ها اضافه شد.' : ' از نشان‌شده‌ها حذف شد.';
      notify(inMemory ? 'ذخیره‌سازی مرورگر غیرفعال است. تغییر فقط در همین صفحه می‌ماند.' : button.dataset.label + message);
    });
  }
  window.addEventListener('pageshow', read);
  window.addEventListener('storage', event => {
    if (event.key === savedKey || event.key === null) read();
  });
  read();
}

function setupShelf(shelf) {
  const controls = one('.slider-buttons');
  const [prev, next] = controls.querySelectorAll('button');
  controls.hidden = false;

  // Measure the cards, so RTL scroll offsets work at every breakpoint.
  function edges() {
    const area = shelf.getBoundingClientRect();
    shelf.tabIndex = shelf.scrollWidth > shelf.clientWidth + 1 ? 0 : -1;
    prev.disabled = shelf.firstElementChild.getBoundingClientRect().right <= area.right + 2;
    next.disabled = shelf.lastElementChild.getBoundingClientRect().left >= area.left - 2;
  }
  function move(step) {
    const [first, second] = shelf.children;
    const gapAndWidth = first.getBoundingClientRect().left - second.getBoundingClientRect().left;
    if (gapAndWidth < 1) return;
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
  const people = filters.querySelector('select');
  const tiles = [...directory.querySelectorAll('.tile')];
  const random = directory.querySelector('.lucky');
  const empty = directory.querySelector('.empty');
  const count = directory.querySelector('#count');
  const dialog = one('#pick');
  const numbers = new Intl.NumberFormat('fa-IR');
  let category = new URLSearchParams(location.search).get('saved') === '1' ? 'saved' : '';
  let matches = [];
  let previous;

  function update() {
    const query = normalizeName(search.value);
    for (const chip of chips) {
      chip.setAttribute('aria-pressed', String(chip.dataset.filter === category));
    }
    matches = tiles.filter(tile => {
      const {game, name, seats, kind} = tile.dataset;
      const inCategory = category === 'saved' ? saved.has(game) : (!category || category === kind);
      tile.hidden = !inCategory || (people.value && !seats.split(' ').includes(people.value)) ||
        !normalizeName(name + ' ' + game).includes(query);
      return !tile.hidden;
    });
    count.textContent = numbers.format(matches.length) + ' بازی';
    empty.hidden = matches.length !== 0;
    const noSaves = category === 'saved' && !tiles.some(tile => saved.has(tile.dataset.game));
    empty.querySelector('h2').textContent = noSaves ? 'هنوز بازی‌ای نشان نکرده‌اید' : 'بازی پیدا نشد';
    empty.querySelector('p').textContent = noSaves
      ? 'روی نشان گوشهٔ هر بازی بزنید تا در این فهرست ذخیره شود.'
      : 'نام بازی، دسته‌بندی یا تعداد نفرات را تغییر دهید.';
    random.disabled = matches.length === 0;
    random.hidden = !dialog.showModal;
    if (!matches.length && dialog.open) dialog.close();
  }

  function select(value) {
    category = value;
    const url = new URL(location.href);
    if (category === 'saved') url.searchParams.set('saved','1');
    else url.searchParams.delete('saved');
    if (url.href !== location.href) history.replaceState(null, '', url);
    update();
  }

  function pick() {
    const options = matches.length > 1 ? matches.filter(tile => tile !== previous) : matches;
    const game = options[Math.floor(Math.random() * options.length)];
    if (!game) return;
    previous = game;
    const scene = game.querySelector('.scene').cloneNode(true);
    scene.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
    dialog.querySelector('.pick-art').replaceChildren(scene);
    dialog.querySelector('h2').textContent = game.dataset.name;
    dialog.querySelector('.pick-result span').textContent = game.querySelector('.player-count').textContent;
    dialog.querySelector('a').href = game.querySelector('.tile-link').href;
    dialog.querySelector('#reroll').hidden = matches.length < 2;
  }

  for (const chip of chips) chip.addEventListener('click', () => select(chip.dataset.filter));
  search.addEventListener('input', update);
  people.addEventListener('change', update);
  document.addEventListener('bookmarkschange', update);
  empty.querySelector('button').addEventListener('click', () => {
    people.value = search.value = '';
    select('');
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
  filters.hidden = false;
  window.addEventListener('pageshow', update);
  update();
  if (category === 'saved') {
    const chip = filters.querySelector('[data-filter="saved"]');
    if (chip.offsetParent && chip.getBoundingClientRect().left < 0) {
      chip.parentElement.scrollLeft = -chip.parentElement.scrollWidth;
    }
  }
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
setupBookmarks();
if (one('.hero')) setupHero(one('.hero'));
if (one('#rack')) setupShelf(one('#rack'));
if (one('.catalogue')) setupDirectory(one('.catalogue'));
if (one('.share')) setupShare(one('.share'));
if (one('.showcase')) setupShowcase(one('.showcase'));

if ('IntersectionObserver' in window && !motion.matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('appeared');
      reveal.unobserve(entry.target);
    }
  }, {threshold: .07});
  for (const section of document.querySelectorAll('.reveal')) reveal.observe(section);

  // Run the short entrance when the piece comes into view. Keep idle motion off-screen paused.
  const pieces = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle('in-view', entry.isIntersecting);
    }
  }, {threshold: .12});
  for (const tile of document.querySelectorAll('.tile')) pieces.observe(tile);
}
