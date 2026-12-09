(() => {
  'use strict';
  const config = window.ADVENT_CONFIG || {};
  const $ = id => document.getElementById(id);
  const TOTAL = 31;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const key = config.storageKey || 'winter-advent-v1';
  const storage = {
    get(k, fallback) { try { const v = localStorage.getItem(k); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* Safari private mode: calendar still works. */ } }
  };
  const saved = storage.get(key, []);
  const opened = new Set((Array.isArray(saved) ? saved : []).filter(n => Number.isInteger(n) && n >= 1 && n <= TOTAL));
  let soundEnabled = storage.get(key + '-sound', true) !== false;
  let audioContext;
  let currentDay = 0;
  let loadController;
  let generation = 0;
  let returnFocus;
  const mediaCache = new Map();
  const dialog = $('gift-dialog');
  const messages = [
    'Пусть сегодня найдётся ещё один повод улыбнуться.',
    'Немного тепла, которое можно взять с собой.',
    'Для хорошего настроения. Просто так.',
    'Пусть всё самое хорошее обязательно случится.',
    'У каждой зимы есть свои тёплые моменты.',
    'Ещё один маленький повод порадоваться.',
    'Пусть рядом будут те, с кем хорошо молчать и смеяться.',
    'Хорошие воспоминания согревают даже в декабре.',
    'Пусть завтра будет что-то, чего ждёшь с нетерпением.',
    'Байслан, с днём рождения! Пусть сбудется самое заветное.',
    'Здесь немного счастья. Оно всё твоё.',
    'Пусть обычный день станет любимым воспоминанием.',
    'За новые места, новые истории и старые добрые шутки.',
    'Иногда лучший подарок — знать, что о тебе подумали.',
    'Пусть хватает времени на то, что любишь.',
    'Тёплый привет посреди зимы.',
    'Пусть поводов для радости будет больше, чем снежинок.',
    'Для дня, которому не хватало маленького чуда.',
    'Пусть рядом всегда найдётся немного света.',
    'Самые хорошие истории ещё впереди.',
    'Пусть у мечты появится подходящий момент.',
    'Желаю уютных вечеров и по-настоящему добрых новостей.',
    'Немного праздничного настроения — лично для тебя.',
    'Пусть будет кому сказать: «А помнишь?»',
    'Желаю находить радость в самых простых вещах.',
    'Пусть этот год оставит после себя что-то хорошее.',
    'Ещё один подарок. И ещё одно тёплое пожелание.',
    'Пусть впереди будет больше встреч, чем расставаний.',
    'За всё, что уже получилось. И за всё, что получится.',
    'Скоро новая глава. Пусть она будет счастливой.',
    'С Новым годом! Пусть в нём будет много твоего счастья.'
  ];
  const paths = {
    gift: '<path d="M5 17h38v10H5zM9 27v18h30V27M24 17v28M24 17C8 17 10 2 17 5c5 2 7 12 7 12Zm0 0C40 17 38 2 31 5c-5 2-7 12-7 12Z"/>',
    tree: '<path d="M24 4 12 19h6L9 31h9L7 41h34L30 31h9l-9-12h6L24 4ZM24 41v6"/><path d="m18 27 3 2m4 7 3-2m-5-17 3 2"/>',
    star: '<path d="m24 3 5.7 13.7 14.8 1.1-11.3 9.6 3.5 14.4L24 34l-12.7 7.8 3.5-14.4L3.5 17.8l14.8-1.1Z"/><path d="m24 11 3.7 9 9.7.7-7.4 6.3 2.3 9.4L24 31.3l-8.3 5.1 2.3-9.4-7.4-6.3 9.7-.7Z" opacity=".4"/>',
    snow: '<path d="M24 3v42M6 13l36 22M6 35l36-22M18 7l6 5 6-5M18 41l6-5 6 5M7 20l8-1-2-8M41 28l-8 1 2 8M7 28l8 1-2 8M41 20l-8-1 2-8"/>',
    bauble: '<path d="M19 11V5h10v6M24 5V1"/><circle cx="24" cy="28" r="17"/><path d="M9 20c9 8 21 8 30 0M7 28c10 9 24 9 34 0M14 37c6 4 14 4 20 0"/>',
    candle: '<path d="M16 20h16v23H16zM12 43h24M24 20v-5M24 15c-9-2-4-10 0-13 0 6 8 9 0 13Z"/><path d="M20 24v9c0 3 4 3 4 0v-4c0-2 4-2 4 0v3"/>',
    heart: '<path d="M24 42 6 24C-7 9 13-2 24 12 35-2 55 9 42 24Z"/><path d="m16 13-4 4"/>',
    cake: '<path d="M6 27h36v17H6zM4 44h40M10 27V17h28v10M17 17V9M24 17V9M31 17V9M6 32c3 5 6-5 9 0s6-5 9 0 6-5 9 0 6-5 9 0"/><path d="M17 5V3M24 5V1M31 5V3"/>'
  };
  function icon(name, cls = '') {
    return `<svg class="${cls}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.gift}</svg>`;
  }
  const closeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>';
  $('close-gift').innerHTML = closeIcon;
  if (config.recipient) {
    $('recipient').textContent = config.recipient + ',';
    document.title = config.recipient + ', это всё для тебя ✦';
    messages[9] = config.recipient + ', с днём рождения! Пусть сбудется самое заветное.';
  }
  if (config.intro) $('intro').textContent = config.intro;
  if (config.outro) $('outro').textContent = config.outro;
  const designs = ['gift', 'snow', 'tree', 'star', 'bauble', 'candle', 'heart'];
  const calendar = $('calendar');
  for (let day = 1; day <= TOTAL; day++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day' + (day === 10 ? ' birthday' : day % 3 === 0 ? ' sparse' : '');
    button.dataset.day = day;
    button.innerHTML = '<span class="day-check" aria-hidden="true">✓</span><span class="door-face"><span class="day-number">' + String(day).padStart(2, '0') + '</span>' + icon(day === 10 ? 'cake' : day === 31 ? 'gift' : designs[(day - 1) % designs.length], 'day-icon') + (day === 10 ? '<span class="birthday-caption">С днём рождения!</span>' : '') + '</span>';
    button.addEventListener('click', () => openGift(day, button));
    calendar.append(button);
  }
  function updateProgress() {
    $('progress-label').textContent = `Открыто ${opened.size} из ${TOTAL}`;
    $('progress').setAttribute('aria-valuenow', opened.size);
    $('progress-fill').style.width = (opened.size / TOTAL * 100) + '%';
    for (const button of calendar.children) {
      const day = Number(button.dataset.day);
      button.classList.toggle('opened', opened.has(day));
      button.setAttribute('aria-label', `${day === 10 ? '10 декабря, с днём рождения' : 'Подарок ' + day}${opened.has(day) ? ', уже открытый' : ''}. Открыть`);
    }
  }
  updateProgress();
  function updateSound() {
    $('sound-toggle').setAttribute('aria-pressed', String(soundEnabled));
    $('sound-label').textContent = soundEnabled ? 'Звук включён' : 'Без звука';
    $('sound-icon').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="m11 5-6 4H2v6h3l6 4Z"/>' + (soundEnabled ? '<path d="M15 8c3 2 3 6 0 8M18 4c6 4 6 12 0 16"/>' : '<path d="m16 9 6 6m-6 0 6-6"/>') + '</svg>';
  }
  function chime(birthday = false) {
    if (!soundEnabled) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      audioContext ||= new Audio();
      // Called during the tap, so iOS can unlock Web Audio.
      const resumed = audioContext.resume();
      const play = () => {
        if (!soundEnabled) return;
        const notes = birthday ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [659.25, 880, 1108.73];
        notes.forEach((frequency, index) => {
          const time = audioContext.currentTime + index * .105;
          const oscillator = audioContext.createOscillator();
          const gain = audioContext.createGain();
          oscillator.type = 'sine'; oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0, time);
          gain.gain.linearRampToValueAtTime(.065, time + .008);
          gain.gain.exponentialRampToValueAtTime(.0001, time + 1.2);
          oscillator.connect(gain); gain.connect(audioContext.destination);
          oscillator.start(time); oscillator.stop(time + 1.3);
          oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
        });
      };
      if (resumed && typeof resumed.then === 'function') resumed.then(play).catch(() => {}); else play();
    } catch { /* A blocked audio device never blocks the gift. */ }
  }
  updateSound();
  $('sound-toggle').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    storage.set(key + '-sound', soundEnabled); updateSound();
    if (soundEnabled) chime();
    else if (audioContext?.state === 'running') audioContext.suspend().catch(() => {});
  });
  if (!reducedMotion.matches) {
    const flakes = document.createDocumentFragment();
    for (let i = 0; i < 32; i++) {
      const flake = document.createElement('i');
      flake.style.cssText = `--x:${Math.random() * 100}%;--size:${1 + Math.random() * 2}px;--duration:${14 + Math.random() * 16}s;--delay:-${Math.random() * 30}s;--opacity:${.12 + Math.random() * .28}`;
      flakes.append(flake);
    }
    $('snow').append(flakes);
  }
  function celebrate() {
    if (reducedMotion.matches) return;
    const container = $('confetti');
    container.replaceChildren();
    for (let i = 0; i < 45; i++) {
      const piece = document.createElement('i');
      piece.style.cssText = `--color:${['#ddbc83','#f1e2c7','#ab7d98','#86a89b'][i % 4]};--dx:${(Math.random() - .5) * Math.min(innerWidth, 800)}px;--dy:${100 + Math.random() * 500}px;--spin:${Math.random() * 700 - 350}deg;--delay:${Math.random() * .12}s`;
      container.append(piece);
    }
    window.setTimeout(() => container.replaceChildren(), 1900);
  }
  function resetContent() {
    for (const video of $('gift-content').querySelectorAll('video')) {
      video.pause(); video.removeAttribute('src'); video.load();
    }
    $('gift-content').replaceChildren();
  }
  function placeholder(title, body, loading = false) {
    const wrap = document.createElement('div');
    wrap.className = 'placeholder' + (loading ? ' loading-gift' : '');
    wrap.innerHTML = icon('gift');
    const heading = document.createElement('strong'); heading.textContent = title;
    const text = document.createElement('p'); text.textContent = body;
    wrap.append(heading, text); $('gift-content').replaceChildren(wrap);
    return wrap;
  }
  const extensions = ['jpg', 'png', 'mp4', 'jpeg', 'webp', 'gif', 'avif', 'mov', 'm4v', 'webm', 'JPG', 'PNG', 'JPEG', 'MP4', 'WEBP', 'GIF', 'AVIF', 'MOV', 'M4V', 'WEBM'];
  const videoExtensions = /\.(mp4|mov|m4v|webm)(?:[?#]|$)/i;
  async function checkFile(path, parentSignal) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    parentSignal.addEventListener('abort', abort, { once: true });
    if (parentSignal.aborted) { parentSignal.removeEventListener('abort', abort); return false; }
    const timeout = setTimeout(abort, 5000);
    try {
      let response = await fetch(path, { method: 'HEAD', signal: controller.signal, cache: 'no-cache' });
      if (response.status === 405 || response.status === 501) {
        response = await fetch(path, { signal: controller.signal, cache: 'no-cache' });
        if (response.body) response.body.cancel().catch(() => {});
      }
      return response.ok && !/text\/html/i.test(response.headers.get('content-type') || '');
    } catch { return false; }
    finally { clearTimeout(timeout); parentSignal.removeEventListener('abort', abort); }
  }
  async function resolveMedia(day, signal) {
    if (mediaCache.has(day)) return mediaCache.get(day);
    const custom = config.files?.[day];
    if (custom) {
      if (typeof custom !== 'string') return null;
      const url = new URL(custom, location.href);
      if (!['http:', 'https:'].includes(url.protocol)) return null;
      return await checkFile(url.href, signal) ? url.href : null;
    }
    // Small parallel batches; no need to download the whole video to discover its name.
    for (let index = 0; index < extensions.length; index += 5) {
      if (signal.aborted) return null;
      const candidates = extensions.slice(index, index + 5).map(ext => `gifts/${day}.${ext}`);
      const found = await Promise.all(candidates.map(path => checkFile(path, signal)));
      const result = candidates.find((path, i) => found[i]);
      if (result) { mediaCache.set(day, result); return result; }
    }
    return null;
  }
  function showUnavailable(day, token, reason) {
    if (token !== generation || !dialog.open) return;
    $('gift-content').setAttribute('aria-busy', 'false');
    const wrap = placeholder(reason ? 'Подарок не загрузился' : 'Этот подарок ещё в пути', reason || 'Здесь скоро появится кое-что особенное. А пока — немного тепла и самые добрые пожелания.');
    const retry = document.createElement('button');
    retry.className = 'retry-button'; retry.type = 'button'; retry.textContent = 'Попробовать ещё раз';
    retry.addEventListener('click', () => { mediaCache.delete(day); openGift(day, null, false); });
    wrap.append(retry);
  }
  function renderMedia(path, day, token) {
    if (token !== generation || !dialog.open) return;
    const container = $('gift-content');
    resetContent(); container.setAttribute('aria-busy', 'true');
    const isVideo = videoExtensions.test(path);
    const media = document.createElement(isVideo ? 'video' : 'img');
    if (isVideo) {
      media.controls = true; media.playsInline = true; media.preload = 'metadata';
      media.setAttribute('playsinline', '');
      media.setAttribute('aria-label', `Видеоподарок ${day}`);
      // A native play button is reliable on iPhone; never autoplay with sound.
    } else { media.alt = `Подарок № ${day} для ${config.recipient || 'тебя'}`; media.decoding = 'async'; }
    media.addEventListener(isVideo ? 'loadedmetadata' : 'load', () => {
      if (token === generation) container.setAttribute('aria-busy', 'false');
    }, { once: true });
    media.addEventListener('error', () => {
      showUnavailable(day, token, isVideo ? 'Браузер не смог воспроизвести это видео. Лучше всего подходят MP4 с видео H.264 и звуком AAC.' : 'Не удалось открыть изображение. Проверь соединение и попробуй ещё раз.');
      if (isVideo && token === generation && dialog.open) {
        const help = document.createElement('p'); help.className = 'media-help';
        const link = document.createElement('a'); link.href = path; link.textContent = 'Открыть файл отдельно'; link.target = '_blank'; link.rel = 'noopener';
        help.append(link); container.querySelector('.placeholder')?.append(help);
      }
    }, { once: true });
    media.src = path; container.append(media);
  }
  async function openGift(day, source, withEffects = true) {
    if (!Number.isInteger(day) || day < 1 || day > TOTAL) return;
    if (source && dialog.open) return;
    const token = ++generation;
    loadController?.abort(); loadController = new AbortController();
    const signal = loadController.signal;
    currentDay = day;
    if (source) returnFocus = source;
    if (withEffects) { chime(day === 10); celebrate(); }
    if (source && !reducedMotion.matches) {
      source.classList.add('opening');
      setTimeout(() => source.classList.remove('opening'), 700);
    }
    resetContent();
    $('gift-title').textContent = day === 10 ? 'С днём рождения!' : day === 31 ? 'С Новым годом!' : `Подарок № ${day}`;
    $('gift-eyebrow').textContent = day === 10 ? '10 ДЕКАБРЯ · СЕГОДНЯ ВСЁ ДЛЯ ТЕБЯ' : day === 31 ? 'ПУСТЬ ХОРОШЕЕ ТОЛЬКО НАЧИНАЕТСЯ' : 'МАЛЕНЬКОЕ ЗИМНЕЕ ЧУДО';
    $('gift-message').textContent = config.messages?.[day] ?? messages[day - 1];
    $('gift-counter').textContent = `${day} / ${TOTAL}`;
    $('previous-gift').disabled = day === 1; $('next-gift').disabled = day === TOTAL;
    $('gift-content').setAttribute('aria-busy', 'true');
    placeholder('Развязываем ленточку…', 'Твой сюрприз уже совсем близко.', true);
    if (!dialog.open) {
      document.body.classList.add('modal-open'); dialog.showModal(); $('close-gift').focus({ preventScroll: true });
    }
    dialog.scrollTop = 0;
    opened.add(day); storage.set(key, [...opened]); updateProgress();
    $('announcer').textContent = `Открыт подарок ${day}. Всего открыто ${opened.size} из ${TOTAL}.`;
    const [path] = await Promise.all([resolveMedia(day, signal), new Promise(resolve => setTimeout(resolve, reducedMotion.matches || !withEffects ? 0 : 550))]);
    if (signal.aborted || token !== generation || !dialog.open) return;
    if (path) renderMedia(path, day, token); else showUnavailable(day, token);
  }
  function closeGift() { if (dialog.open) dialog.close(); }
  $('close-gift').addEventListener('click', closeGift);
  dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeGift(); } });
  dialog.addEventListener('close', () => {
    generation++; loadController?.abort(); resetContent();
    document.body.classList.remove('modal-open');
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  });
  $('previous-gift').addEventListener('click', () => openGift(currentDay - 1));
  $('next-gift').addEventListener('click', () => openGift(currentDay + 1));
  dialog.addEventListener('keydown', event => {
    if (event.target.closest('video')) return;
    if (event.key === 'ArrowLeft' && currentDay > 1) { event.preventDefault(); openGift(currentDay - 1); }
    if (event.key === 'ArrowRight' && currentDay < TOTAL) { event.preventDefault(); openGift(currentDay + 1); }
  });
})();
