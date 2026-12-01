/* Erick Cardoso · Portfólio — interações da página */

const root = document.documentElement;
const motion = root.classList.contains('motion');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Safari antigo (< 14) só tem addListener em matchMedia
const onMedia = (mq, fn) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn));

/* ---------- Ano ---------- */
$$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

/* ---------- Progresso do herói + estado da nav ---------- */
const hero = $('[data-hero]');
const nav = $('[data-nav]');
const fillEl = $('[data-fill]');
let heroP = 0;
let ticking = false;
// celular: o herói não é rolado; o progresso vem da seta (ver "portão" abaixo)
let gate = false;
let gateP = 0;
let fillWords = [];
let lastLit = -1;

function readHero() {
  if (!motion || !hero) return 0;
  if (gate) return gateP;
  const r = hero.getBoundingClientRect();
  const total = r.height - window.innerHeight;
  return total > 0 ? clamp(-r.top / total, 0, 1) : 0;
}

function updateFill() {
  if (!fillWords.length) return;
  const r = fillEl.getBoundingClientRect();
  const vh = window.innerHeight;
  const progress = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
  const lit = Math.round(progress * fillWords.length * 1.1);
  if (lit === lastLit) return;
  lastLit = lit;
  fillWords.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
}

let lastP = '';
const pTargets = hero ? ['.hero__copy', '.hero__stackcopy', '.hero__portrait', '.hero__glow', '.hero__hint', '.hero__drop'].map((sel) => hero.querySelector(sel)).filter(Boolean) : [];
function onFrame() {
  ticking = false;
  heroP = readHero();
  if (hero) {
    // aplica o progresso só nos elementos que o usam (evita recalcular o estilo do herói inteiro)
    const pv = heroP.toFixed(4);
    if (pv !== lastP) { lastP = pv; pTargets.forEach((el) => el.style.setProperty('--p', pv)); }
    const phase = heroP > 0.3 ? 'stack' : 'intro';
    if (hero.dataset.phase !== phase) hero.dataset.phase = phase;
  }
  if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 24);
  // na tela inicial o cabeçalho fica escondido; aparece depois da seta
  root.classList.toggle('at-intro', gate && gateP < 0.98);
  updateFill();
}
function requestFrame() {
  if (!ticking) { ticking = true; requestAnimationFrame(onFrame); }
}
window.addEventListener('scroll', requestFrame, { passive: true });
window.addEventListener('resize', requestFrame);

/* Se o foco do teclado cair na apresentação já "rolada", volta ao topo do herói */
const intro = $('[data-intro]');
if (intro && motion) {
  intro.addEventListener('focusin', () => {
    if (!gate && hero.dataset.phase === 'stack') window.scrollTo({ top: hero.offsetTop, behavior: 'auto' });
  });
}

/* ---------- Texto que acende conforme a rolagem ---------- */
if (motion && fillEl) {
  const text = fillEl.textContent.trim().replace(/\s+/g, ' ');
  const frag = document.createDocumentFragment();
  text.split(' ').forEach((word, i, arr) => {
    const span = document.createElement('span');
    span.className = 'w';
    span.textContent = word;
    frag.appendChild(span);
    if (i < arr.length - 1) frag.appendChild(document.createTextNode(' '));
  });
  fillEl.textContent = '';
  fillEl.appendChild(frag);
  fillEl.setAttribute('data-split', '');
  fillWords = $$('.w', fillEl);
}

onFrame();

/* ---------- Menu mobile ---------- */
const toggle = $('.nav__toggle');
const sheet = $('#menu-mobile');
function setMenu(open, focusToggle) {
  if (!toggle || !sheet) return;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  sheet.hidden = !open;
  if (open) { const first = $('a', sheet); if (first) first.focus(); }
  else if (focusToggle) toggle.focus();
}
if (toggle && sheet) {
  toggle.addEventListener('click', () => setMenu(sheet.hidden));
  $$('a', sheet).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) setMenu(false, true);
  });
  document.addEventListener('click', (e) => {
    if (!sheet.hidden && !sheet.contains(e.target) && !toggle.contains(e.target)) setMenu(false);
  });
  onMedia(window.matchMedia('(min-width: 861px)'), (e) => { if (e.matches) setMenu(false); });
}

/* ---------- Celular: tela inicial fixa; a seta solta os cubos e libera a rolagem ---------- */
const mqGate = window.matchMedia('(max-width: 860px)');
const dropBtn = $('[data-drop]');
const introCopy = $('.hero__copy');
const stackTitle = $('.hero__stackcopy .h2');
let locked = false;
let tweening = false;
let gateInit = false;

function setLocked(on) {
  locked = on;
  root.classList.toggle('locked', on);
}
function finishGate() {
  gateP = 1;
  setLocked(false);
  if (introCopy) introCopy.inert = true; // o texto inicial some: tira do foco do teclado
  onFrame();
}
function enterGate() {
  gate = true;
  root.classList.add('gate');
  const hash = location.hash.replace('#', '');
  const deepLink = hash && hash !== 'topo' && hash !== 'conteudo';
  if (!gateInit && !deepLink && 'scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }
  gateInit = true;
  if (deepLink || window.scrollY > 10) finishGate();
  else { gateP = 0; setLocked(true); onFrame(); }
}
function leaveGate() {
  gate = false;
  root.classList.remove('gate');
  setLocked(false);
  if (introCopy) introCopy.inert = false;
  onFrame();
}
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function dropToStack(instant) {
  if (!gate || gateP >= 1) return;
  if (instant) { finishGate(); return; }
  if (tweening) return;
  tweening = true;
  const from = gateP;
  const t0 = performance.now();
  const dur = 1500;
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    gateP = from + (1 - from) * easeInOut(t);
    onFrame();
    if (t < 1) { requestAnimationFrame(step); return; }
    tweening = false;
    finishGate();
    if (stackTitle) { stackTitle.setAttribute('tabindex', '-1'); stackTitle.focus({ preventScroll: true }); }
  };
  requestAnimationFrame(step);
}
function nudgeDrop() {
  if (!dropBtn) return;
  dropBtn.classList.remove('is-nudge');
  void dropBtn.offsetWidth;
  dropBtn.classList.add('is-nudge');
}
// caminho inverso: sobe a página, os cubos voltam a flutuar e a tela trava de novo
function riseToIntro() {
  if (!gate || tweening || gateP <= 0) return;
  const startTween = () => {
    window.scrollTo(0, 0);
    setLocked(true);
    if (introCopy) introCopy.inert = false;
    tweening = true;
    const from = gateP;
    const t0 = performance.now();
    const dur = 1300;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      gateP = from * (1 - easeInOut(t));
      onFrame();
      if (t < 1) { requestAnimationFrame(step); return; }
      tweening = false;
      gateP = 0;
      onFrame();
      if (dropBtn) dropBtn.focus({ preventScroll: true });
    };
    requestAnimationFrame(step);
  };
  if (window.scrollY > 2) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const t0 = performance.now();
    const wait = () => {
      if (window.scrollY <= 2 || performance.now() - t0 > 1500) startTween();
      else requestAnimationFrame(wait);
    };
    requestAnimationFrame(wait);
  } else {
    startTween();
  }
}

if (motion && hero) {
  const syncGate = () => {
    const want = true; // tela inicial travada em todas as larguras (celular e computador)
    if (want && !gate) enterGate();
    else if (!want && gate) leaveGate();
  };
  onMedia(mqGate, syncGate);
  syncGate();

  if (dropBtn) dropBtn.addEventListener('click', () => dropToStack(false));
  // logo "ec" e "Voltar ao topo" também voltam à primeira tela
  document.addEventListener('click', (e) => {
    if (!gate || gateP < 1) return;
    const a = e.target.closest && e.target.closest('a[href="#topo"]');
    if (!a) return;
    e.preventDefault();
    riseToIntro();
  }, true);

  // tela travada: arrastar não rola a página, só chama atenção para a seta
  const inSheet = (el) => sheet && !sheet.hidden && sheet.contains(el);
  let touchY = null;
  document.addEventListener('touchstart', (e) => { touchY = e.touches[0] ? e.touches[0].clientY : null; }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (locked && e.touches.length === 1 && !inSheet(e.target)) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchend', (e) => {
    if (locked && touchY !== null && e.changedTouches[0] && touchY - e.changedTouches[0].clientY > 30) nudgeDrop();
    touchY = null;
  }, { passive: true });
  window.addEventListener('wheel', (e) => {
    if (!locked) return;
    e.preventDefault();
    if (e.deltaY > 0) nudgeDrop();
  }, { passive: false });
  document.addEventListener('keydown', (e) => {
    if (!locked) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
    if (['ArrowDown', 'PageDown', ' ', 'End'].includes(e.key)) { e.preventDefault(); dropToStack(false); }
  });

  // links internos (menu, "Ver projetos"...) liberam a tela e vão direto à seção
  document.addEventListener('click', (e) => {
    if (!gate || gateP >= 1) return;
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    if (!id || id === 'topo' || id === 'conteudo') return;
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    dropToStack(true);
    requestAnimationFrame(() => {
      target.scrollIntoView({ block: 'start' });
      history.replaceState(null, '', '#' + id);
    });
  }, true);

  // foco do teclado fora do herói também libera a tela
  document.addEventListener('focusin', (e) => {
    if (!locked) return;
    const el = e.target;
    if (hero.contains(el) || (nav && nav.contains(el)) || inSheet(el) || el === document.querySelector('.skip')) return;
    dropToStack(true);
  });
}

/* ---------- Link ativo na navegação ---------- */
const navLinks = $$('[data-navlink]');
const sections = ['sobre', 'projetos', 'links', 'contato'].map((id) => document.getElementById(id)).filter(Boolean);
if ('IntersectionObserver' in window && sections.length) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = entry.target.id;
      navLinks.forEach((a) => {
        if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => io.observe(s));
  const heroIo = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) navLinks.forEach((a) => a.removeAttribute('aria-current'));
  }, { rootMargin: '-45% 0px -50% 0px' });
  if (hero) heroIo.observe(hero);
}

/* ---------- Revelar ao rolar ---------- */
const reveals = $$('[data-reveal]');
if (motion && 'IntersectionObserver' in window) {
  // escalonamento dentro de grupos
  $$('.bento, .projects__grid').forEach((group) => {
    $$('[data-reveal]', group).forEach((el, i) => el.style.setProperty('--d', (i * 0.07).toFixed(2) + 's'));
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-in'); io.unobserve(entry.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add('is-in'));
}

/* ---------- Spotlight nos cards ---------- */
if (finePointer) {
  $$('.spot').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
    });
  });
}

/* ---------- Botões magnéticos ---------- */
if (finePointer && motion) {
  $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + 'px');
      el.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + 'px');
    });
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--mx', '0px');
      el.style.setProperty('--my', '0px');
    });
  });
}

/* ---------- Copiar e-mail ---------- */
const toast = $('[data-toast]');
let toastTimer;
function showToast(msg) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2400);
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }
}
$$('[data-copy]').forEach((btn) => {
  const label = $('[data-copy-label]', btn);
  const icon = $('[data-copy-icon] use', btn);
  btn.addEventListener('click', async () => {
    const ok = await copyText(btn.getAttribute('data-copy'));
    showToast(ok ? 'E-mail copiado!' : 'Não foi possível copiar. Selecione o texto.');
    if (!ok) return;
    if (label) label.textContent = 'Copiado';
    if (icon) icon.setAttribute('href', '#i-check');
    setTimeout(() => {
      if (label) label.textContent = 'Copiar';
      if (icon) icon.setAttribute('href', '#i-copy');
    }, 2000);
  });
});

/* ---------- Relógio de Brasília ---------- */
const clockEls = $$('[data-clock]');
if (clockEls.length) {
  const fmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
  const tick = () => {
    const now = new Date();
    clockEls.forEach((el) => { el.textContent = fmt.format(now); el.setAttribute('datetime', now.toISOString()); });
  };
  tick();
  setInterval(tick, 20000);
}

/* ---------- Easter eggs ---------- */
let sceneApi = null;

// 1) Passar o mouse no logo embaralha as letras em pixel e faz os objetos pularem
const mark = $('.nav__mark');
if (mark) {
  const GLYPHS = '#$%&*+=?@01<>/\\';
  let scrambling = false;
  const scramble = () => {
    if (scrambling) return;
    scrambling = true;
    if (sceneApi && heroP < 0.95) sceneApi.jump();
    if (!motion) { scrambling = false; return; }
    let n = 0;
    const id = setInterval(() => {
      n++;
      mark.textContent = n > 9 ? 'ec' : GLYPHS[(Math.random() * GLYPHS.length) | 0] + GLYPHS[(Math.random() * GLYPHS.length) | 0];
      if (n > 9) { clearInterval(id); setTimeout(() => { scrambling = false; }, 600); }
    }, 45);
  };
  $('.nav__brand').addEventListener('pointerenter', scramble);
}

// 2) Digitar "gravidade" inverte a gravidade · código Konami faz tudo saltar
const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
let keyBuf = [];
let typed = '';
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
  const k = (e.key || '').toLowerCase();
  keyBuf = keyBuf.concat(k).slice(-KONAMI.length);
  if (KONAMI.every((v, i) => keyBuf[i] === v)) {
    keyBuf = [];
    if (sceneApi) sceneApi.jump();
    showToast('↑↑↓↓←→←→BA · modo turbo ativado');
  }
  if (k.length === 1) {
    typed = (typed + k).slice(-12);
    if (typed.endsWith('gravidade') || typed.endsWith('gravity')) {
      typed = '';
      if (sceneApi) {
        sceneApi.flipGravity(4);
        showToast('Gravidade invertida por 4 segundos');
      }
    }
  }
});

/* ---------- Cena 3D (carregada depois do conteúdo) ---------- */
function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) {
    return false;
  }
}

async function loadScene() {
  const stage = $('[data-stage]');
  if (!stage || !supportsWebGL()) return;
  try {
    const mod = await import('./scene.js?v=20261201e');
    const api = await mod.initScene({
      stage,
      canvas: $('[data-canvas]'),
      portrait: $('[data-portrait] img'),
      avoid: $('[data-avoid]'),
      tip: $('[data-tip]'),
      getProgress: () => heroP,
      reduced: !motion,
    });
    if (api) {
      root.classList.add('has-3d');
      sceneApi = api;
    }
  } catch (err) {
    console.warn('Cena 3D indisponível:', err);
  }
}

function startScene() {
  if ('requestIdleCallback' in window) window.requestIdleCallback(loadScene, { timeout: 1200 });
  else setTimeout(loadScene, 250);
}
if (document.readyState === 'complete') startScene();
else window.addEventListener('load', startScene, { once: true });
