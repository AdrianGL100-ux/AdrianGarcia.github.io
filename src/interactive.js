import { profile, experience, education, projects, skills, languages, npcNames, npcDialogues } from './data.js';

// ─────────────────────────────────────────────────────────────
//  Terminal dentro del monitor + diálogos RPG con los NPCs
// ─────────────────────────────────────────────────────────────

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
const clean = (s = '') => String(s).replace(/\[TODO\]\s*/g, '');

// ───────── sistema de ficheros de la terminal ─────────
function buildFS() {
  const files = {
    'about.txt': () => [profile.name, profile.role, '', ...profile.about.map(clean)],
    'cv.txt': () => [
      `${profile.name} — ${profile.role}`,
      profile.location,
      '',
      '== EXPERIENCIA ==',
      ...experience.flatMap((e) => [`* ${clean(e.role)} @ ${clean(e.company)} (${clean(e.period)})`, `  ${clean(e.description)}`]),
      '',
      '== FORMACIÓN ==',
      ...education.map((e) => `* ${clean(e.title)} — ${clean(e.center)} (${clean(e.period)})`),
      '',
      '== IDIOMAS ==',
      ...languages.map((l) => `* ${l.name}: ${clean(l.level)}`),
    ],
    'skills.json': () => JSON.stringify(Object.fromEntries(skills.map((g) => [g.group, g.items])), null, 2).split('\n'),
    'contacto.txt': () => [
      profile.links.email ? `email:    ${profile.links.email}` : 'email:    (pronto)',
      profile.links.github ? `github:   ${profile.links.github}` : '',
      profile.links.linkedin ? `linkedin: ${profile.links.linkedin}` : '',
    ].filter(Boolean),
  };
  const dirs = {
    proyectos: Object.fromEntries(
      projects.map((p) => [
        `${slug(p.name)}.md`,
        () => [`# ${p.name}`, `> ${p.kind}`, '', p.description, '', `stack: ${p.tech.join(', ')}`, p.link ? `link:  ${p.link}` : ''].filter((l) => l !== ''),
      ]),
    ),
  };
  return { files, dirs };
}

const BANNER = [
  '    _       _      _                 ',
  '   /_\\   __| |_ __(_) __ _ _ __      ',
  "  //_\\\\ / _` | '__| |/ _` | '_ \\     ",
  ' /  _  \\ (_| | |  | | (_| | | | |    ',
  ' \\_/ \\_/\\__,_|_|  |_|\\__,_|_| |_|    ',
];

export function initTerminal({ scene, lenis }) {
  const fs = buildFS();
  const el = document.createElement('div');
  el.className = 'term';
  el.hidden = true;
  el.innerHTML = `
    <div class="term-frame" role="dialog" aria-label="Terminal">
      <div class="term-bar">
        <span class="term-dots"><i></i><i></i><i></i></span>
        <span class="term-title">adrian@portfolio: ~</span>
        <button class="term-close" aria-label="Cerrar terminal">✕</button>
      </div>
      <div class="term-body">
        <div class="term-out" aria-live="polite"></div>
        <label class="term-line"><span class="term-prompt">adrian@portfolio:~$</span><input class="term-input" autocomplete="off" spellcheck="false" autocapitalize="off" /></label>
      </div>
    </div>`;
  document.body.appendChild(el);
  const out = el.querySelector('.term-out');
  const input = el.querySelector('.term-input');
  const body = el.querySelector('.term-body');
  const history = [];
  let hIdx = 0;
  let open = false;
  let booted = false;

  const print = (lines, cls = '') => {
    (Array.isArray(lines) ? lines : [lines]).forEach((l) => {
      const d = document.createElement('div');
      d.className = `tl ${cls}`;
      d.innerHTML = l === '' ? '&nbsp;' : l;
      out.appendChild(d);
    });
    body.scrollTop = body.scrollHeight;
  };
  const printText = (lines, cls) => print((Array.isArray(lines) ? lines : [lines]).map(esc), cls);

  const COMMANDS = {
    help: () =>
      print([
        '<span class="t-acc">Comandos disponibles:</span>',
        '  <b>whoami</b>            quién soy',
        '  <b>ls</b> [carpeta]       lista ficheros  (prueba: ls proyectos)',
        '  <b>cat</b> &lt;fichero&gt;      muestra un fichero (cv.txt, about.txt...)',
        '  <b>proyectos</b>         lista de proyectos',
        '  <b>open</b> &lt;n|nombre&gt;    abre un proyecto',
        '  <b>skills</b>            stack técnico',
        '  <b>experiencia</b>       trayectoria',
        '  <b>contacto</b>          cómo hablar conmigo',
        '  <b>neofetch</b>          info del sistema',
        '  <b>clear</b>             limpia la pantalla',
        '  <b>exit</b>              volver a la isla  (o Esc)',
        '',
        '<span class="t-dim">Tab autocompleta · ↑↓ historial</span>',
      ]),
    whoami: () => printText([`${profile.name} — ${profile.role}`, clean(profile.tagline)]),
    ls: (args) => {
      const dir = (args[0] || '').replace(/\/$/, '');
      if (!dir) return print([...Object.keys(fs.dirs).map((d) => `<span class="t-dir">${d}/</span>`), ...Object.keys(fs.files).map(esc)].join('   '));
      if (fs.dirs[dir]) return print(Object.keys(fs.dirs[dir]).map(esc).join('   '));
      printText(`ls: no existe '${dir}'`, 't-err');
    },
    cat: (args) => {
      const f = args[0];
      if (!f) return printText('uso: cat <fichero>', 't-err');
      const [d, name] = f.includes('/') ? f.split('/') : [null, f];
      const fn = d ? fs.dirs[d]?.[name] : fs.files[name];
      if (!fn) return printText(`cat: ${f}: no existe el fichero`, 't-err');
      printText(fn());
    },
    proyectos: () =>
      print(projects.map((p, i) => `  <span class="t-acc">[${i + 1}]</span> <b>${esc(p.name)}</b> <span class="t-dim">— ${esc(p.kind)}</span>`).concat(['', '<span class="t-dim">open &lt;n&gt; para ver uno</span>'])),
    open: (args) => {
      const q = (args.join(' ') || '').toLowerCase();
      const p = projects[Number(q) - 1] || projects.find((x) => slug(x.name).includes(slug(q)));
      if (!q || !p) return printText('open: proyecto no encontrado. Usa "proyectos".', 't-err');
      printText(fs.dirs.proyectos[`${slug(p.name)}.md`]());
      if (p.link) {
        window.open(p.link, '_blank', 'noopener');
        printText('→ abriendo enlace...', 't-ok');
      }
    },
    skills: () => skills.forEach((g) => print(`<span class="t-acc">${esc(g.group.padEnd(13))}</span>${g.items.map(esc).join(' · ')}`)),
    experiencia: () => COMMANDS.cat(['cv.txt']),
    contacto: () => COMMANDS.cat(['contacto.txt']),
    neofetch: () => {
      const info = [
        `<span class="t-acc">${esc(profile.firstName.toLowerCase())}</span>@<span class="t-acc">portfolio</span>`,
        '-----------------',
        `<b>OS</b>:       IslaOS 1.0 voxel`,
        `<b>Host</b>:     ${esc(profile.location)}`,
        `<b>Rol</b>:      ${esc(profile.role)}`,
        `<b>Shell</b>:    adrish 2.0`,
        `<b>Motores</b>:  Unity, Godot, Three.js`,
        `<b>Idiomas</b>:  ${languages.map((l) => esc(l.name)).join(', ')}`,
        `<b>Uptime</b>:   ${Math.floor(performance.now() / 1000)}s en la isla`,
      ];
      const art = BANNER.map((l) => `<span class="t-art">${esc(l)}</span>`);
      print(art.map((a, i) => `${a}  ${info[i] || ''}`).concat(info.slice(art.length).map((x) => `${' '.repeat(38)}${x}`)));
    },
    clear: () => (out.innerHTML = ''),
    exit: () => close(),
    sudo: () => printText(['[sudo] contraseña para visitante: ********', 'visitante no está en el fichero sudoers. Este incidente será reportado... a los NPCs.'], 't-err'),
    'rm': (args) => (args.join(' ').includes('-rf') ? printText('Buen intento. La isla tiene backups.', 't-err') : printText('rm: operación no permitida', 't-err')),
    contratar: () => {
      printText('Excelente decisión. Abriendo contacto...', 't-ok');
      setTimeout(() => {
        close();
        document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' });
      }, 900);
    },
    jugar: () => {
      scene?.cheer();
      printText('Los NPCs de la isla están saltando de alegría. Cierra la terminal para verlos.', 't-ok');
    },
    date: () => printText(new Date().toLocaleString('es-ES')),
    echo: (args) => printText(args.join(' ')),
    history: () => printText(history.map((h, i) => `${String(i + 1).padStart(3)}  ${h}`)),
  };
  const ALIASES = { projects: 'proyectos', exp: 'experiencia', contact: 'contacto', cls: 'clear', quit: 'exit', hire: 'contratar', play: 'jugar', dir: 'ls', type: 'cat' };

  function run(raw) {
    const line = raw.trim();
    print(`<span class="term-prompt">adrian@portfolio:~$</span> ${esc(line)}`, 't-cmd');
    if (!line) return;
    history.push(line);
    hIdx = history.length;
    const [cmd0, ...args] = line.split(/\s+/);
    const cmd = ALIASES[cmd0.toLowerCase()] || cmd0.toLowerCase();
    const fn = COMMANDS[cmd];
    if (fn) fn(args);
    else printText(`${cmd0}: comando no encontrado. Escribe "help".`, 't-err');
  }

  function complete() {
    const v = input.value;
    const parts = v.split(/\s+/);
    let pool;
    if (parts.length === 1) pool = Object.keys(COMMANDS);
    else pool = [...Object.keys(fs.files), ...Object.keys(fs.dirs).map((d) => `${d}/`), ...Object.keys(fs.dirs.proyectos).map((f) => `proyectos/${f}`)];
    const last = parts[parts.length - 1];
    const m = pool.filter((x) => x.startsWith(last));
    if (m.length === 1) {
      parts[parts.length - 1] = m[0];
      input.value = parts.join(' ') + (parts.length === 1 ? ' ' : '');
    } else if (m.length > 1) print(m.map(esc).join('   '), 't-dim');
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      run(input.value);
      input.value = '';
    } else if (e.key === 'Tab') {
      e.preventDefault();
      complete();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (hIdx > 0) input.value = history[--hIdx];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      hIdx = Math.min(history.length, hIdx + 1);
      input.value = history[hIdx] || '';
    } else if (e.key === 'Escape') close();
  });
  el.addEventListener('pointerdown', (e) => {
    if (e.target === el) close();
  });
  el.querySelector('.term-close').addEventListener('click', close);
  body.addEventListener('click', () => input.focus());

  function openTerm() {
    if (open) return;
    open = true;
    lenis?.stop();
    document.documentElement.classList.add('term-open');
    scene?.focusScreen(true);
    setTimeout(() => {
      el.hidden = false;
      requestAnimationFrame(() => el.classList.add('on'));
      if (!booted) {
        booted = true;
        print(BANNER.map((l) => `<span class="t-art">${esc(l)}</span>`));
        print(['', `Bienvenido a la terminal de <b>${esc(profile.name)}</b>.`, 'Escribe <span class="t-acc">help</span> para ver los comandos.', '']);
      }
      input.focus({ preventScroll: true });
    }, 650);
  }
  function close() {
    if (!open) return;
    open = false;
    el.classList.remove('on');
    setTimeout(() => (el.hidden = true), 250);
    scene?.focusScreen(false);
    document.documentElement.classList.remove('term-open');
    lenis?.start();
  }

  window.addEventListener('keydown', (e) => {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (!typing && (e.key === '`' || e.key === 'º' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))) {
      e.preventDefault();
      open ? close() : openTerm();
    }
  });

  return { open: openTerm, close, isOpen: () => open };
}

// ───────── diálogos RPG ─────────
export function initDialogs({ scene, terminal, mobile }) {
  const box = document.createElement('div');
  box.className = 'dialog';
  box.hidden = true;
  box.innerHTML = `<div class="dialog-name"></div><p class="dialog-text"></p><span class="dialog-next">▼</span>`;
  document.body.appendChild(box);
  const nameEl = box.querySelector('.dialog-name');
  const textEl = box.querySelector('.dialog-text');

  const bubble = document.createElement('button');
  bubble.className = 'npc-bubble';
  bubble.hidden = true;
  bubble.setAttribute('aria-label', 'Hablar con el personaje');
  bubble.textContent = '!';
  document.body.appendChild(bubble);

  const tip = document.createElement('div');
  tip.className = 'pick-tip';
  tip.hidden = true;
  document.body.appendChild(tip);

  let lines = [];
  let idx = 0;
  let typing = null;
  let full = '';

  function typeLine(t) {
    clearInterval(typing);
    full = t;
    let n = 0;
    textEl.textContent = '';
    box.classList.remove('ready');
    typing = setInterval(() => {
      n += 1;
      textEl.textContent = full.slice(0, n);
      if (n >= full.length) {
        clearInterval(typing);
        typing = null;
        box.classList.add('ready');
      }
    }, 22);
  }
  function talk(i) {
    scene?.talk(i);
    lines = npcDialogues[i % npcDialogues.length];
    idx = 0;
    nameEl.textContent = npcNames[i % npcNames.length];
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('on'));
    typeLine(lines[0]);
  }
  function advance() {
    if (typing) {
      clearInterval(typing);
      typing = null;
      textEl.textContent = full;
      box.classList.add('ready');
      return;
    }
    idx++;
    if (idx < lines.length) typeLine(lines[idx]);
    else closeDialog();
  }
  function closeDialog() {
    box.classList.remove('on');
    setTimeout(() => (box.hidden = true), 200);
  }
  box.addEventListener('click', advance);
  window.addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      advance();
    } else if (e.key === 'Escape') closeDialog();
  });

  // ¿el puntero está sobre UI (texto, tarjetas, botones) o sobre el mundo?
  const UI = 'a, button, input, p, h1, h2, h3, li, .glass, .project, .term, .dialog, .chips, .stat, .label, .marquee, .hero-role, .nav, .contact-links';
  const overWorld = (e) => !(e.target instanceof Element && e.target.closest(UI));

  let last = 0;
  window.addEventListener('pointermove', (e) => {
    if (mobile || terminal?.isOpen()) return;
    const now = performance.now();
    if (now - last < 90) return;
    last = now;
    const hit = overWorld(e) ? scene?.pick(e.clientX, e.clientY) : null;
    document.body.classList.toggle('can-pick', !!hit);
    if (hit) {
      tip.hidden = false;
      tip.textContent = hit.type === 'monitor' ? '> abrir terminal' : `hablar con ${npcNames[hit.index % npcNames.length]}`;
      tip.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 18}px)`;
    } else tip.hidden = true;
  });
  window.addEventListener('click', (e) => {
    if (terminal?.isOpen() || !overWorld(e)) return;
    const hit = scene?.pick(e.clientX, e.clientY);
    if (!hit) return;
    tip.hidden = true;
    if (hit.type === 'monitor') terminal?.open();
    else talk(hit.index);
  });

  // bocadillo "!" sobre un NPC visible cada pocos segundos
  let bubbleNpc = -1;
  let bubbleUntil = 0;
  bubble.addEventListener('click', (e) => {
    e.stopPropagation();
    if (bubbleNpc >= 0) talk(bubbleNpc);
    bubble.hidden = true;
  });
  function loop(t) {
    if (scene && !terminal?.isOpen()) {
      if (t > bubbleUntil) {
        bubble.hidden = true;
        bubbleNpc = -1;
        if (t > bubbleUntil + 2500) {
          const tries = 12;
          for (let k = 0; k < tries; k++) {
            const i = Math.floor(Math.random() * scene.npcCount);
            const p = scene.npcScreenPos(i);
            if (p?.visible) {
              bubbleNpc = i;
              bubbleUntil = t + 4500;
              break;
            }
          }
          if (bubbleNpc < 0) bubbleUntil = t;
        }
      }
      if (bubbleNpc >= 0) {
        const p = scene.npcScreenPos(bubbleNpc);
        if (p?.visible) {
          bubble.hidden = false;
          bubble.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
        } else bubble.hidden = true;
      }
    } else bubble.hidden = true;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return { talk };
}
