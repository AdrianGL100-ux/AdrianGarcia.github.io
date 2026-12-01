import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createParticles } from './scene-particles.js';
import { initTerminal, createDialog, bindWorld } from './interactive.js';
import { profile, experience, education, projects, skills, languages } from './data.js';

gsap.registerPlugin(ScrollTrigger);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;

// ───────────── helpers ─────────────
const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const chars = (text) =>
  [...text].map((c) => `<span class="char">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');

const words = (text) =>
  text
    .split(' ')
    .map((w) => `<span class="word"><span class="word-in">${esc(w)}</span></span>`)
    .join(' ');

const pad = (n) => String(n).padStart(2, '0');

const ICONS = {
  github:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/></svg>',
  mail:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M3 5.5h18v13H3z M3 6l9 7 9-7"/></svg>',
  arrow:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M7 17 17 7M8 7h9v9"/></svg>',
};

// ───────────── render ─────────────
function render() {
  const allSkills = skills.flatMap((g) => g.items);
  const L = profile.links;

  const timeline = [
    ...experience.map((e) => ({ type: 'Experiencia', head: e.role, sub: e.company, period: e.period, desc: e.description, tags: e.tags || [] })),
    ...education.map((e) => ({ type: 'Formación', head: e.title, sub: e.center, period: e.period, desc: e.description || '', tags: [] })),
  ];

  document.getElementById('app').innerHTML = `
  <section class="section hero" id="top" data-scene="0">
    <div class="hero-meta reveal-up"><span class="dot"></span> Disponible para nuevas oportunidades</div>
    <h1 class="hero-title" aria-label="${esc(profile.name)}">
      <span class="line">${chars(profile.firstName)}</span>
      <span class="line outline">${chars(profile.lastName)}</span>
    </h1>
    <div class="hero-bottom">
      <p class="hero-role reveal-up"><span class="mono">//</span> ${esc(profile.role)}</p>
      <p class="hero-tagline reveal-up">${esc(profile.tagline)}</p>
      <div class="hero-ctas reveal-up">
        <a href="#projects" class="btn btn-primary" data-magnetic><span>Ver proyectos</span></a>
        ${L.cv ? `<a href="${esc(L.cv)}" class="btn btn-ghost" download data-magnetic><span>Descargar CV</span></a>` : `<a href="#contact" class="btn btn-ghost" data-magnetic><span>Contactar</span></a>`}
      </div>
    </div>
    <div class="hero-side mono reveal-up">
      <span>${esc(profile.location)}</span>
      <span class="local-time"></span>
    </div>
    <button class="world-hint mono" data-open-term><span>&gt;_</span> Explora mi CV desde la terminal · <kbd>Ctrl</kbd>+<kbd>K</kbd></button>
    <div class="scroll-hint mono" aria-hidden="true"><i></i>scroll</div>
  </section>

  <section class="section about" id="about" data-scene="1">
    <div class="label mono"><span>01</span> Sobre mí</div>
    <h2 class="statement split">${words(profile.tagline)}</h2>
    <div class="about-grid">
      <div class="about-text">
        ${profile.about.map((p) => `<p class="reveal-up">${esc(p)}</p>`).join('')}
        <ul class="langs reveal-up">
          ${languages.map((l) => `<li><strong>${esc(l.name)}</strong><span>${esc(l.level)}</span></li>`).join('')}
        </ul>
      </div>
      <div class="stats">
        ${profile.stats
          .map(
            (s) => `
          <div class="stat reveal-up">
            <div class="stat-value"><span class="counter" data-to="${s.value}">0</span>${esc(s.suffix)}</div>
            <div class="stat-label mono">${esc(s.label)}</div>
          </div>`,
          )
          .join('')}
      </div>
    </div>
  </section>

  <section class="section experience" id="experience" data-scene="2">
    <div class="label mono"><span>02</span> Trayectoria</div>
    <h2 class="section-title split">${words('Dónde he estado y qué he aprendido')}</h2>
    <ol class="timeline">
      <div class="timeline-line"><i></i></div>
      ${timeline
        .map(
          (t) => `
        <li class="tl-item">
          <div class="tl-dot"></div>
          <div class="tl-period mono">${esc(t.period)}</div>
          <div class="tl-card glass">
            <div class="tl-type mono">${esc(t.type)}</div>
            <h3>${esc(t.head)}</h3>
            <div class="tl-sub">${esc(t.sub)}</div>
            ${t.desc ? `<p>${esc(t.desc)}</p>` : ''}
            ${t.tags.length ? `<div class="chips">${t.tags.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
          </div>
        </li>`,
        )
        .join('')}
    </ol>
  </section>

  <section class="section projects" id="projects" data-scene="3">
    <div class="label mono"><span>03</span> Proyectos</div>
    <h2 class="section-title split">${words('Cosas que he construido')}</h2>
    <div class="project-grid">
      ${projects
        .map(
          (p, i) => `
        <article class="project" style="--accent:${esc(p.accent || '#7c5cff')}">
          <div class="project-inner glass">
            <div class="project-glow"></div>
            <div class="project-top mono">
              <span>${pad(i + 1)}</span>
              <span>${esc(p.kind)}</span>
            </div>
            <h3>${esc(p.name)}</h3>
            <p>${esc(p.description)}</p>
            <div class="chips">${p.tech.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
            ${p.link ? `<a class="project-link" href="${esc(p.link)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(p.name)}">${ICONS.arrow}</a>` : ''}
          </div>
        </article>`,
        )
        .join('')}
    </div>
  </section>

  <section class="section skills" id="skills" data-scene="4">
    <div class="label mono"><span>04</span> Skills</div>
    <div class="marquee" aria-hidden="true">
      <div class="marquee-track">
        ${[...allSkills, ...allSkills].map((s) => `<span>${esc(s)}</span><i>✦</i>`).join('')}
      </div>
    </div>
    <div class="marquee reverse" aria-hidden="true">
      <div class="marquee-track">
        ${[...allSkills].reverse().concat([...allSkills].reverse()).map((s) => `<span class="outline">${esc(s)}</span><i>✦</i>`).join('')}
      </div>
    </div>
    <div class="skill-groups">
      ${skills
        .map(
          (g) => `
        <div class="skill-group glass reveal-up">
          <h3 class="mono">${esc(g.group)}</h3>
          <ul>${g.items.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        </div>`,
        )
        .join('')}
    </div>
  </section>

  <section class="section contact" id="contact" data-scene="5">
    <div class="label mono"><span>05</span> Contacto</div>
    <h2 class="contact-title">
      <span class="line">${chars('¿Hablamos?')}</span>
    </h2>
    <p class="contact-sub reveal-up">Abierto a prácticas, empleo y proyectos interesantes.</p>
    <div class="contact-links reveal-up">
      ${L.email ? `<a href="mailto:${esc(L.email)}" class="btn btn-primary big" data-magnetic>${ICONS.mail}<span>${esc(L.email)}</span></a>` : ''}
      ${L.github ? `<a href="${esc(L.github)}" target="_blank" rel="noopener" class="icon-link" data-magnetic aria-label="GitHub">${ICONS.github}</a>` : ''}
      ${L.linkedin ? `<a href="${esc(L.linkedin)}" target="_blank" rel="noopener" class="icon-link" data-magnetic aria-label="LinkedIn">${ICONS.linkedin}</a>` : ''}
    </div>
    <button class="pixel-buddy" aria-label="Hablar con Byte" title="Hablar con Byte"><span class="pb-sprite"></span><span class="pb-hint mono">¡psst!</span></button>
    <footer class="footer mono">
      <span>© ${new Date().getFullYear()} ${esc(profile.name)}</span>
      <span>Hecho con Three.js + GSAP</span>
    </footer>
  </section>`;
}

// ───────────── animaciones ─────────────
function initScroll(scene) {
  let lenis = null;
  if (!reducedMotion) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on('scroll', (e) => {
      ScrollTrigger.update();
    });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // enlaces internos con scroll suave
  document.querySelectorAll('a[href^="#"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const el = id === '#top' ? document.body : document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(id === '#top' ? 0 : el, { duration: 1.6 });
      else el.scrollIntoView();
    }),
  );

  // barra de progreso
  gsap.to('.scroll-progress i', {
    scaleX: 1,
    ease: 'none',
    scrollTrigger: { start: 0, end: 'max', scrub: true },
  });

  // la cámara del mundo voxel avanza entre paradas según el scroll:
  // se queda quieta mientras lees una sección y viaja al pasar a la siguiente
  const sections = gsap.utils.toArray('[data-scene]');
  const updateCamera = () => {
    const probe = window.scrollY + window.innerHeight * 0.35;
    let i = 0;
    while (i < sections.length - 1 && sections[i + 1].offsetTop <= probe) i++;
    const top = sections[i].offsetTop;
    const next = i < sections.length - 1 ? sections[i + 1].offsetTop : top + sections[i].offsetHeight;
    const frac = Math.min(Math.max((probe - top) / Math.max(1, next - top), 0), 1);
    const travel = frac < 0.55 ? 0 : (frac - 0.55) / 0.45;
    scene?.setProgress(i + travel * travel * (3 - 2 * travel));
  };
  window.addEventListener('scroll', updateCamera, { passive: true });
  window.addEventListener('resize', updateCamera);
  updateCamera();

  sections.forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 55%',
      end: 'bottom 55%',
      onToggle: (self) => {
        if (self.isActive)
          document.querySelectorAll('.nav-links a').forEach((a) =>
            a.classList.toggle('active', a.getAttribute('href') === `#${sec.id}`),
          );
      },
    });
  });

  if (reducedMotion) return lenis;

  // texto que aparece palabra a palabra
  gsap.utils.toArray('.split').forEach((el) => {
    gsap.from(el.querySelectorAll('.word-in'), {
      yPercent: 110,
      rotate: 4,
      duration: 1,
      ease: 'expo.out',
      stagger: 0.035,
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });

  gsap.utils.toArray('.section:not(.hero) .reveal-up').forEach((el) => {
    gsap.from(el, {
      y: 50,
      opacity: 0,
      duration: 1.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
    });
  });

  gsap.utils.toArray('.label').forEach((el) => {
    gsap.from(el, { x: -30, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
  });

  // contadores
  gsap.utils.toArray('.counter').forEach((el) => {
    const to = Number(el.dataset.to);
    const o = { v: 0 };
    gsap.to(o, {
      v: to,
      duration: 2,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
      onUpdate: () => (el.textContent = Math.round(o.v)),
    });
  });

  // línea de la timeline que se dibuja con el scroll
  gsap.to('.timeline-line i', {
    scaleY: 1,
    ease: 'none',
    scrollTrigger: { trigger: '.timeline', start: 'top 70%', end: 'bottom 60%', scrub: true },
  });
  gsap.utils.toArray('.tl-item').forEach((el, i) => {
    gsap.from(el, {
      x: i % 2 ? 60 : -60,
      opacity: 0,
      duration: 1.2,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });

  // tarjetas de proyecto en cascada
  gsap.from('.project', {
    y: 120,
    opacity: 0,
    rotateX: -25,
    duration: 1.3,
    ease: 'expo.out',
    stagger: 0.1,
    scrollTrigger: { trigger: '.project-grid', start: 'top 85%' },
  });

  // marquees: velocidad ligada al scroll
  gsap.utils.toArray('.marquee').forEach((m) => {
    const dir = m.classList.contains('reverse') ? 1 : -1;
    gsap.fromTo(
      m.querySelector('.marquee-track'),
      { xPercent: dir === -1 ? 0 : -50 },
      { xPercent: dir === -1 ? -25 : -25, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: 0.6 } },
    );
  });

  // título de contacto
  gsap.from('.contact-title .char', {
    yPercent: 120,
    rotate: 10,
    duration: 1.2,
    ease: 'expo.out',
    stagger: 0.04,
    scrollTrigger: { trigger: '.contact-title', start: 'top 85%' },
  });
  return lenis;
}

function heroIntro() {
  if (reducedMotion) return;
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.hero-title .char', { yPercent: 120, rotate: 8, duration: 1.4, stagger: 0.045 })
    .from('.hero .reveal-up', { y: 30, opacity: 0, duration: 1.2, stagger: 0.08 }, '-=1')
    .from('.nav', { y: -40, opacity: 0, duration: 1 }, '-=1.1')
    .from('.scroll-hint', { opacity: 0, duration: 1 }, '-=0.6');

  // parallax del título al salir
  gsap.to('.hero-title', {
    yPercent: -30,
    opacity: 0.15,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
}

function initInteractions() {
  if (mobile || reducedMotion) return;

  // cursor personalizado
  const cursor = document.querySelector('.cursor');
  document.body.classList.add('has-cursor');
  const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
  const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
  window.addEventListener('pointermove', (e) => {
    xTo(e.clientX);
    yTo(e.clientY);
  });
  document.querySelectorAll('a, button, .project').forEach((el) => {
    el.addEventListener('pointerenter', () => cursor.classList.add('hover'));
    el.addEventListener('pointerleave', () => cursor.classList.remove('hover'));
  });

  // botones magnéticos
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const mx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
    const my = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      mx((e.clientX - r.left - r.width / 2) * 0.35);
      my((e.clientY - r.top - r.height / 2) * 0.35);
    });
    el.addEventListener('pointerleave', () => {
      mx(0);
      my(0);
    });
  });

  // tarjetas con inclinación 3D y brillo que sigue al ratón
  document.querySelectorAll('.project').forEach((card) => {
    const inner = card.querySelector('.project-inner');
    const rx = gsap.quickTo(inner, 'rotateX', { duration: 0.6, ease: 'power3' });
    const ry = gsap.quickTo(inner, 'rotateY', { duration: 0.6, ease: 'power3' });
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      ry((px - 0.5) * 14);
      rx((0.5 - py) * 14);
      inner.style.setProperty('--mx', `${px * 100}%`);
      inner.style.setProperty('--my', `${py * 100}%`);
    });
    card.addEventListener('pointerleave', () => {
      rx(0);
      ry(0);
    });
  });
}

function clock() {
  const el = document.querySelector('.local-time');
  if (!el) return;
  const fmt = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
  const upd = () => (el.textContent = `${fmt.format(new Date())} CET`);
  upd();
  setInterval(upd, 30_000);
}

function loader() {
  return new Promise((resolve) => {
    const el = document.getElementById('loader');
    const count = el.querySelector('.loader-count');
    const bar = el.querySelector('.loader-bar i');
    if (reducedMotion) {
      el.remove();
      return resolve();
    }
    const o = { v: 0 };
    gsap
      .timeline({ onComplete: resolve })
      .to(o, {
        v: 100,
        duration: 1.4,
        ease: 'power2.inOut',
        onUpdate: () => {
          count.textContent = Math.round(o.v);
          bar.style.transform = `scaleX(${o.v / 100})`;
        },
      })
      .to(el, { yPercent: -100, duration: 0.9, ease: 'expo.inOut' })
      .add(() => el.remove());
  });
}

// tooltip al pasar el ratón por un nodo del diagrama
function initNodeHover() {
  if (!scene?.hover || mobile) return;
  const tip = document.createElement('div');
  tip.className = 'node-tip';
  tip.hidden = true;
  document.body.appendChild(tip);
  const UI = 'a, button, input, p, h1, h2, h3, li, .glass, .project, .term, .dialog, .chips, .stat, .label, .marquee, .hero-role, .nav, .contact-links, .pixel-buddy, .world';
  let last = 0;
  window.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - last < 60) return;
    last = now;
    const overUI = e.target instanceof Element && e.target.closest(UI);
    const n = overUI || document.documentElement.classList.contains('term-open') ? scene.hover(null) : scene.hover(e.clientX, e.clientY);
    if (n) {
      tip.hidden = false;
      tip.innerHTML = `<b>${n.name}</b><span>${n.tech}</span><p>${n.desc}</p>`;
      tip.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 18}px)`;
    } else tip.hidden = true;
  });
}

// ───────────── arranque ─────────────
render();
clock();

let scene = null;
try {
  scene = createParticles(document.getElementById('webgl'), { mobile, reducedMotion });
} catch (err) {
  console.warn('WebGL no disponible, se muestra sin escena 3D', err);
  document.body.classList.add('no-webgl');
}

document.fonts.ready.then(async () => {
  const lenis = initScroll(scene);
  const dialog = createDialog();
  const terminal = initTerminal({ scene, lenis, onPlay: () => openWorld(lenis, dialog) });
  document.querySelector('.pixel-buddy')?.addEventListener('click', () =>
    dialog.say('Byte', [
      '¡Hola! Soy Byte, el asistente de Adrián.',
      'Esta web es seria, lo prometo. Pero...',
      'Abre la terminal con Ctrl+K y escribe "jugar". Hay una isla entera escondida ahí dentro.',
    ]),
  );
  document.querySelectorAll('[data-open-term]').forEach((b) => b.addEventListener('click', () => terminal.open()));
  initInteractions();
  initNodeHover();
  await loader();
  heroIntro();
  ScrollTrigger.refresh();
});

// ───────────── easter egg: el mundo voxel ─────────────
let worldEl = null;
let world = null;
async function openWorld(lenis, dialog) {
  if (!worldEl) {
    worldEl = document.createElement('div');
    worldEl.className = 'world';
    worldEl.innerHTML = `
      <canvas></canvas>
      <div class="world-top">
        <span class="mono">isla.exe <span class="world-dim">— easter egg</span></span>
        <button class="world-close mono">✕ salir</button>
      </div>
      <div class="world-nav">
        <button class="world-prev mono" aria-label="Vista anterior">◀</button>
        <span class="world-label mono">Haz clic en los personajes para hablar</span>
        <button class="world-next mono" aria-label="Vista siguiente">▶</button>
      </div>`;
    document.body.appendChild(worldEl);
    const { createScene } = await import('./scene.js');
    world = createScene(worldEl.querySelector('canvas'), {
      mobile,
      reducedMotion,
      flagCount: experience.length + education.length,
      portalColors: projects.map((p) => p.accent || '#7c5cff'),
    });
    bindWorld(world, worldEl, dialog, { mobile });
    let view = 0;
    const go = (d) => {
      view = (view + d + 6) % 6;
      world.setProgress(view);
    };
    worldEl.querySelector('.world-prev').addEventListener('click', () => go(-1));
    worldEl.querySelector('.world-next').addEventListener('click', () => go(1));
    const close = () => {
      worldEl.hidden = true;
      world.setPaused(true);
      scene?.setPaused(false);
      dialog.close();
      lenis?.start();
    };
    worldEl.querySelector('.world-close').addEventListener('click', close);
    window.addEventListener('keydown', (e) => {
      if (worldEl.hidden || dialog.isOpen()) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    });
  }
  worldEl.hidden = false;
  world?.setPaused(false);
  scene?.setPaused(true);
  lenis?.stop();
}
