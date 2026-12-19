/* یک فهرست مشترک برای طرح میز در لابی و بازی */
(() => {
  const LIST = [{ id: 'arg', name: 'ارگ شب', preview: 'static/divar/arg/preview.webp' }];
  const KEY = 'dvTheme';
  function get() {
    const saved = GC.store.get(KEY, null);
    if (LIST.some(t => t.id === saved)) return saved;
    GC.store.set(KEY, LIST[0].id);
    return LIST[0].id;
  }
  function apply() { document.body.dataset.dvTheme = get(); }
  function picker() {
    const id = get();
    return '<div class="dv-looks">' + LIST.map(t =>
      `<button type="button" class="dv-look" data-look="${t.id}" aria-pressed="${id === t.id}">
        <img src="${t.preview}" alt=""><b>${t.name}</b><small>${id === t.id ? '✓ انتخاب شده' : 'انتخاب'}</small>
      </button>`).join('') + '</div>';
  }
  function select(e) {
    const b = e.target.closest('[data-look]');
    if (!b || !LIST.some(t => t.id === b.dataset.look)) return false;
    GC.store.set(KEY, b.dataset.look);
    apply();
    return true;
  }
  window.DVThemes = { LIST, get, apply, picker, select };
})();
