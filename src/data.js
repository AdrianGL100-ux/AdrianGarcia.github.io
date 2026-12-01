// ─────────────────────────────────────────────────────────────
//  CONTENIDO DEL CV — todo el texto de la web sale de aquí.
//  Lo marcado con [TODO] es de ejemplo y hay que sustituirlo.
// ─────────────────────────────────────────────────────────────

export const profile = {
  name: 'Adrián García',
  firstName: 'Adrián',
  lastName: 'García',
  role: 'Desarrollador de software & Game Dev',
  location: 'Alicante, España',
  tagline: 'Construyo aplicaciones web, backends y videojuegos. Me gusta que las cosas funcionen bien y se vean mejor.',
  about: [
    '[TODO] Estudiante de último curso de Ingeniería Informática. Combino desarrollo web full stack con desarrollo de videojuegos en Unity y Godot.',
    '[TODO] Me interesa la arquitectura de software, las interfaces cuidadas y automatizar todo lo que se repite.',
  ],
  stats: [
    { value: 4, suffix: 'º', label: 'curso de Ingeniería [TODO]' },
    { value: 10, suffix: '+', label: 'proyectos propios' },
    { value: 3, suffix: '', label: 'motores de juego' },
  ],
  links: {
    email: '', // [TODO] email público
    github: 'https://github.com/AdrianGL100-ux',
    linkedin: '', // [TODO]
    cv: '', // [TODO] ruta a un PDF en /public, p. ej. 'cv.pdf'
  },
};

export const experience = [
  {
    company: '[TODO] Empresa',
    role: '[TODO] Puesto',
    period: '[TODO] 2025 — Actualidad',
    description: '[TODO] He trabajdo con particulares actualizando sus entornos de trabajos antiguos y desfasados por entornos actuales limpios y seguros.',
    tags: ['SQL', 'Python','Html'],
  },
];

export const education = [
  {
    center: '[TODO] Universidad',
    title: '[TODO] Grado en Ingeniería Informática',
    period: '[TODO] 2022 — 2026',
  },
];

export const projects = [
  {
    name: 'Veridia',
    kind: 'Videojuego · TFG',
    description: 'JRPG por turnos estilo HD-2D desarrollado en Unity como Trabajo de Fin de Grado.',
    tech: ['Unity', 'C#'],
    link: '',
    accent: '#7c5cff',
  },
  {
    name: 'Defense of Ruin',
    kind: 'Videojuego',
    description: 'Juego de defensa con oleadas y combate, desarrollado en Unity por fases.',
    tech: ['Unity', 'C#'],
    link: '',
    accent: '#ff5c8a',
  },
  {
    name: 'Anime Fighter',
    kind: 'Videojuego',
    description: 'Juego de lucha 2D en pixel art con personajes, combos y habilidades especiales.',
    tech: ['Godot', 'GDScript'],
    link: '',
    accent: '#ffb347',
  },
  {
    name: 'Representaciones Web',
    kind: 'Aplicación de gestión',
    description: 'Migración de una aplicación de escritorio Delphi/Firebird a una web PHP con SQLite para un cliente real.',
    tech: ['PHP', 'SQLite', 'JavaScript'],
    link: '',
    accent: '#35d0ba',
  },
  {
    name: 'Opus OS',
    kind: 'Asistente personal',
    description: 'Panel personal con IA: tareas, notas, estudio de idiomas y automatizaciones en una sola app.',
    tech: ['Next.js', 'React', 'TypeScript'],
    link: '',
    accent: '#4da3ff',
  },
  {
    name: 'Backend APIs',
    kind: 'Serie de backends',
    description: 'Seis APIs en Python que cubren autenticación JWT, bases de datos, colas y despliegue.',
    tech: ['Python', 'FastAPI', 'Docker'],
    link: '',
    accent: '#a3e635',
  },
];

export const skills = [
  { group: 'Lenguajes', items: ['C#', 'Python', 'JavaScript', 'TypeScript', 'PHP', 'SQL', 'Java'] },
  { group: 'Web', items: ['React', 'Next.js', 'Node.js', 'FastAPI', 'Three.js', 'HTML / CSS'] },
  { group: 'Juegos', items: ['Unity', 'Godot', 'Unreal Engine', 'Pixel art'] },
  { group: 'Herramientas', items: ['Git', 'Docker', 'SQL Server', 'SQLite', 'Linux', 'Claude Code'] },
];

export const languages = [
  { name: 'Español', level: 'Nativo' },
  { name: 'Inglés', level: '[TODO] B2' },
  { name: 'Japonés', level: 'En aprendizaje' },
];

// ─────────────────────────────────────────────────────────────
//  DIÁLOGOS DE LOS NPCs de la isla (clic en un personaje).
//  Cada entrada es una conversación: una lista de frases.
// ─────────────────────────────────────────────────────────────
export const npcNames = ['Pixel', 'Byte', 'Lumen', 'Debug', 'Nova', 'Kernel', 'Sprite', 'Glitch', 'Root', 'Patch', 'Cache', 'Vertex'];

export const npcDialogues = [
  ['¡Eh, viajero! Esta isla la programó Adrián bloque a bloque.', 'Haz clic en el monitor gigante y se abre su terminal. Prueba a escribir help.'],
  ['Dicen que Adrián hizo un JRPG entero para su TFG...', 'Se llama Veridia. Lo tienes en uno de los portales del mar.'],
  ['Yo antes era un bug.', 'Adrián me arregló y ahora vivo aquí. No se lo cuentes a nadie.'],
  ['¿Buscas a alguien para tu equipo?', 'Baja hasta la hoguera del final y mándale un mensaje.'],
  ['Habla español, inglés... y está aprendiendo japonés.', 'がんばって！'],
  ['C#, Python, JavaScript, PHP, SQL...', 'Y cuando se aburre, abre Unity o Godot y se hace un juego.'],
  ['¿Ves las banderas del camino?', 'Cada una es un checkpoint de su trayectoria. Sube por la página para verlas.'],
  ['Shhh... estoy esperando a que compile.', '...', 'Vale, ya compiló. ¿Qué querías?'],
  ['El monitor nunca se apaga.', 'Adrián dice que es un faro: guía a los proyectos perdidos hasta la isla.'],
  ['Si escribes "sudo" en la terminal...', 'Bueno, tú pruébalo.'],
];
