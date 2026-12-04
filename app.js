/* Интерактив и три анимационные сцены (GSAP + ScrollTrigger). */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const html = document.documentElement, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);
  if (!hasGsap || reduce) html.classList.add('no-anim');
  window.__anim = true;
  const page = document.body.dataset.page;

  /* Навигация: native details работает также без JavaScript. */
  const burger = $('.nav__burger'), menu = $('#menu');
  const groups = $$('.nav__group');
  const desktop = matchMedia('(min-width: 901px)');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const background = $$('main, .footer, .nav__logo', $('.page'));
  const closeGroups = except => groups.forEach(g => { if (g !== except) g.open = false; });
  const closeMenu = () => {
    closeGroups(); menu.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Открыть меню');
    document.body.style.overflow = ''; background.forEach(e => e.inert = false);
  };
  if (burger && menu) {
    burger.addEventListener('click', () => {
      if (menu.classList.contains('is-open')) { closeMenu(); burger.focus(); return; }
      menu.classList.add('is-open'); burger.setAttribute('aria-expanded', 'true');
      burger.setAttribute('aria-label', 'Закрыть меню'); document.body.style.overflow = 'hidden';
      background.forEach(e => e.inert = true); $('a', menu).focus();
    });
    groups.forEach(g => {
      let timer, openedByHover = false;
      g.addEventListener('pointerenter', () => {
        clearTimeout(timer);
        if (desktop.matches && hover.matches && !g.open) { closeGroups(g); openedByHover = true; g.open = true; }
      });
      $('summary', g).addEventListener('click', e => {
        if (e.detail > 0 && openedByHover && g.open) e.preventDefault();
        openedByHover = false;
      });
      g.addEventListener('pointerleave', () => {
        if (desktop.matches && hover.matches) timer = setTimeout(() => {
          if (!g.contains(document.activeElement)) g.open = false;
        }, 180);
      });
      g.addEventListener('toggle', () => { if (g.open) closeGroups(g); });
      g.addEventListener('focusout', () => setTimeout(() => {
        if (desktop.matches && !g.contains(document.activeElement) && !g.matches(':hover')) g.open = false;
      }, 0));
    });
    document.addEventListener('click', e => { if (!e.target.closest('.nav__group')) closeGroups(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const open = groups.find(g => g.open);
        if (open) { e.preventDefault(); open.open = false; $('summary', open).focus(); }
        else if (menu.classList.contains('is-open')) { closeMenu(); burger.focus(); }
      }
      if (e.key === 'Tab' && menu.classList.contains('is-open')) {
        const focusable = [burger, ...$$('a, summary', menu)].filter(el => el.checkVisibility());
        const index = focusable.indexOf(document.activeElement);
        if (e.shiftKey && index === 0) { e.preventDefault(); focusable.at(-1).focus(); }
        else if (!e.shiftKey && index === focusable.length - 1) { e.preventDefault(); burger.focus(); }
      }
    });
    $$('a', menu).forEach(a => a.addEventListener('click', closeMenu));
    desktop.addEventListener('change', closeMenu);
  }

  /* лайтбокс галереи */
  const lb = $('#lightbox'); let gallery = null, items = [], idx = 0, lastFocus = null;
  const media = $('.lightbox__media', lb), cap = $('.lightbox__cap', lb);
  let galleryRequest = 0;
  async function loadGallery() {
    if (gallery) return gallery;
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('gallery.json', { signal: controller.signal });
      if (!response.ok) throw new Error('Gallery unavailable');
      const data = await response.json();
      if (!data || typeof data !== 'object') throw new Error('Invalid gallery');
      gallery = data; return data;
    } finally { clearTimeout(timer); }
  }
  function galleryMessage(message, retry) {
    media.replaceChildren(); const box = document.createElement('div'), text = document.createElement('p');
    box.className = 'gallery-message'; text.setAttribute('role', retry ? 'alert' : 'status'); text.textContent = message; box.append(text);
    if (retry) { const button = document.createElement('button'); button.type = 'button'; button.className = 'btn btn--beige'; button.textContent = 'Повторить'; button.onclick = () => openLb(items, idx, true); box.append(button); }
    media.append(box);
  }
  function render(playVideo = false) {
    const it = items[idx], d = gallery[it.id]; media.innerHTML = '';
    if (d.video) { const v = document.createElement('video'); v.src = d.video; v.poster = d.poster; v.controls = true; v.playsInline = true; v.preload = 'none'; v.setAttribute('playsinline', ''); media.appendChild(v); if (playVideo) v.play().catch(() => {}); }
    else { const im = new Image(); im.src = d.webp || d.src; im.alt = d.alt || ''; im.width = d.w; im.height = d.h; im.onerror = () => { im.src = d.src; }; media.appendChild(im); }
    cap.textContent = it.cap || d.cap || '';
    if (hasGsap && !reduce) gsap.fromTo(media, { opacity: 0, scale: .96 }, { opacity: 1, scale: 1, duration: .4, ease: 'power2.out' });
  }
  async function openLb(list, i, retry = false) {
    items = list; idx = i; if (!retry) lastFocus = document.activeElement;
    const request = ++galleryRequest;
    lb.hidden = false; lb.classList.remove('has-error'); lb.classList.add('is-loading');
    media.setAttribute('aria-busy', 'true'); cap.textContent = ''; document.body.style.overflow = 'hidden';
    galleryMessage('Загружаем фото или видео…', false); $('.lightbox__close', lb).focus();
    try {
      await loadGallery(); if (request !== galleryRequest || lb.hidden) return;
      if (!gallery[items[idx].id]) throw new Error('Missing media');
      lb.classList.remove('is-loading'); render(true);
    } catch {
      if (request !== galleryRequest || lb.hidden) return;
      gallery = null; lb.classList.remove('is-loading'); lb.classList.add('has-error');
      galleryMessage('Не удалось загрузить галерею. Проверьте соединение и попробуйте ещё раз.', true);
    } finally { if (request === galleryRequest) media.removeAttribute('aria-busy'); }
  }
  function closeLb() { ++galleryRequest; lb.hidden = true; document.body.style.overflow = ''; media.innerHTML = ''; if (lastFocus) lastFocus.focus(); }
  const step = d => { if (!gallery || lb.classList.contains('is-loading') || lb.classList.contains('has-error')) return; idx = (idx + d + items.length) % items.length; render(); };
  if (lb) {
    $('.lightbox__close', lb).addEventListener('click', closeLb); $('.lightbox__nav--prev', lb).addEventListener('click', () => step(-1)); $('.lightbox__nav--next', lb).addEventListener('click', () => step(1));
    lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
    document.addEventListener('keydown', e => {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLb(); else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Tab') { const f = $$('button, video', lb).filter(e => e.checkVisibility({visibilityProperty:true})), first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    });
    const posters = $$('[data-lb], [data-video]');
    const list = posters.map(el => ({ id: el.dataset.lb || el.dataset.video, cap: el.dataset.cap || ($('figcaption', el) || {}).textContent }));
    posters.forEach((el, i) => {
      el.tabIndex = 0; el.setAttribute('role', 'button');
      if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', (el.dataset.video ? 'Смотреть видео: ' : 'Открыть: ') + (list[i].cap || '').trim());
      const go = () => { const visible = posters.map((node,j)=>({node,item:list[j]})).filter(x=>!x.node.closest('details:not([open])')); openLb(visible.map(x=>x.item),visible.findIndex(x=>x.node===el)); };
      el.addEventListener('click', go); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  $$('.media-more').forEach(details => details.addEventListener('toggle', () => {
    if (hasGsap && !reduce) {
      if (details.open) gsap.fromTo($$('.wall__item', details), {opacity:0}, {opacity:1,duration:.5,stagger:.035});
      ScrollTrigger.refresh();
    }
  }));

  /* FAQ */
  $$('.faq').forEach(f => f.addEventListener('toggle', e => { if (e.target.open) $$('details[open]', f).forEach(d => { if (d !== e.target) d.open = false; }); }, true));

  /* контакты: выбранная программа */
  const sel = $('[data-selected]');
  if (sel) { const slug = new URLSearchParams(location.search).get('program'); const names = { mozart: 'Моцарт на подушках', art: 'Воспитание искусством', children: 'Фортепиано для детей', teens: 'Фортепиано для подростков', adults: 'Фортепиано для взрослых', 'free-piano': 'Свободное фортепиано', solfeggio: 'Сольфеджио просто', masterclass: 'Музыкальный мастер-класс', marathon: 'Моя мама — лучший педагог' }; if (slug && names[slug]) { $('b', sel).textContent = names[slug]; sel.hidden = false; } }

  /* СЦЕНА 2: табло программ — фильтры и раскрытие строк */
  const filters = $('.filters');
  if (filters) {
    const marker = $('.filters__marker', filters), btns = $$('.filters__btn', filters), rows = $$('.row'), count = $('[data-count]');
    const moveMarker = b => { marker.style.width = b.offsetWidth + 'px'; marker.style.transform = `translate(${b.offsetLeft - 4}px, ${b.offsetTop - 4}px)`; };
    moveMarker(btns[0]); addEventListener('resize', () => moveMarker(btns.find(b => b.getAttribute('aria-selected') === 'true')));
    function apply(key) {
      btns.forEach(b => b.setAttribute('aria-selected', String(b.dataset.aud === key))); moveMarker(btns.find(b => b.dataset.aud === key));
      const show = rows.filter(r => key === 'all' || r.dataset.aud.split(' ').includes(key)), hide = rows.filter(r => !show.includes(r));
      const done = () => { hide.forEach(r => (r.hidden = true)); show.forEach(r => { r.hidden = false; r.classList.add('is-in'); }); count.textContent = show.length;
        if (hasGsap && !reduce) gsap.fromTo(show, { y: 16, opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { y: 0, opacity: 1, clipPath: 'inset(0 0 0% 0)', duration: .55, stagger: .06, ease: 'power3.out', overwrite: true, clearProps: 'all' });
        else if (hasGsap) gsap.set(show, { clearProps: 'all' }); };
      if (hasGsap && !reduce && hide.length) gsap.to(hide, { opacity: 0, y: -8, duration: .2, ease: 'power1.in', overwrite: true, onComplete: done }); else done();
    }
    btns.forEach(b => b.addEventListener('click', () => apply(b.dataset.aud)));
    filters.addEventListener('keydown', e => { const i = btns.indexOf(document.activeElement); if (i < 0) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = btns[(i + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length]; n.focus(); apply(n.dataset.aud); } });
    if (hasGsap && !reduce) ScrollTrigger.batch(rows, { start: 'top 90%', once: true, onEnter: els => { els.forEach(e => e.classList.add('is-in')); gsap.fromTo(els, { clipPath: 'inset(0 0 100% 0)', y: 20 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: .75, stagger: .1, ease: 'power3.out', clearProps: 'all' }); } });
    else rows.forEach(e => e.classList.add('is-in'));
  }

  if (!hasGsap || reduce) return;
  const mm = gsap.matchMedia();

  /* СЦЕНА 1: главная — живая афиша в геометрии референса */
  if (page === 'index.html') {
    const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
    tl.to('.hero__art', { opacity: 1, x: 0, duration: 1.1 }, 0)
      .to('.hero__title .line > span', { y: 0, duration: .9, stagger: .14 }, .1)
      .to('.hero__sub', { opacity: 1, duration: .5 }, .7)
      .to('.hero__cta', { opacity: 1, duration: .4 }, .8);
    mm.add({ isDesktop: '(min-width: 901px)', isMobile: '(max-width: 900px)' }, ctx => {
      const d = ctx.conditions.isDesktop, st = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('.hero__text', { y: d ? -50 : -20, ease: 'none', scrollTrigger: st });
      gsap.to('.hero__art img', { y: d ? 60 : 24, scale: 1.06, ease: 'none', scrollTrigger: st });
    });
    ScrollTrigger.batch('.tile', { start: 'top 85%', once: true, onEnter: els => { els.forEach(e => e.classList.add('is-in')); gsap.fromTo(els, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .75, stagger: .12, ease: 'power3.out', clearProps: 'clipPath' }); } });
    gsap.from('.pricing__head', { y: 20, opacity: 0, duration: .7, scrollTrigger: { trigger: '.pricing', start: 'top 80%', once: true } });
  }
  /* завершающая графическая композиция (карточка записи перед футером) — короткое раскрытие */
  $$('.tune__art').forEach(a => ScrollTrigger.create({ trigger: a, start: 'top 85%', once: true, onEnter: () => { a.classList.add('is-in'); gsap.fromTo(a, { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: .9, ease: 'power3.out', clearProps: 'clipPath' }); } }));

  /* СЦЕНА 3: stationary cards; motion stays inside their clipped images. */
  if (page === 'life.html') {
    mm.add({ isDesktop: '(min-width: 901px)', isMobile: '(max-width: 900px)' }, ctx => {
      const d = ctx.conditions.isDesktop;
      $$('.wall__grid').filter(grid => !grid.closest('.media-more')).forEach(grid => {
        const its = $$('.wall__item', grid), pictures = $$('img', grid);
        gsap.set(its, { opacity: 0 });
        gsap.set(pictures, { scale: 1.08, y: d ? 16 : 8 });
        ScrollTrigger.create({ trigger: grid, start: 'top 95%', once: true, onEnter: () => {
          gsap.to(its, { opacity: 1, duration: .65, stagger: .07 });
          gsap.to(pictures, { scale: 1, y: 0, duration: .9, stagger: .07, ease: 'power3.out' });
        }});
      });
    });
  }

  /* мягкие появления секций */
  $$('.why, .courses, .teacher, .pathcard, .quote, .stats, .who, .facts, .how, .next, .channels').forEach(s => gsap.from(s.children, { y: 22, opacity: 0, duration: .7, stagger: .07, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 85%', once: true } }));
  $$('.about__art img, .phero__art img').forEach(im => gsap.fromTo(im, { y: -16 }, { y: 16, ease: 'none', scrollTrigger: { trigger: im.closest('div'), start: 'top bottom', end: 'bottom top', scrub: true } }));
})();

/* Keep tel links native; copying provides an explicit desktop alternative. */
(() => {
 document.querySelectorAll('a[href="tel:+79821493631"]').forEach((link, index) => {
  const button = document.createElement('button'), status = document.createElement('span');
  button.type = 'button'; button.className = 'copy-phone'; button.textContent = 'Скопировать номер';
  status.className = 'copy-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  link.after(button); button.after(status);
  button.addEventListener('click', async () => {
   try { await navigator.clipboard.writeText('+79821493631'); status.textContent = 'Номер скопирован'; }
   catch {
    status.textContent = 'Копирование недоступно. Выделите номер и скопируйте вручную.';
    let input = status.querySelector('input');
    if (!input) { input = document.createElement('input'); input.className = 'copy-manual'; input.readOnly = true; input.value = '+79821493631'; input.setAttribute('aria-label', 'Номер телефона для ручного копирования'); status.append(input); }
    input.focus(); input.select();
   }
  });
 });
})();
