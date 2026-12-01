// ─────────────────────────────────────────────────────────────
//  CONTENIDO DEL CV — todo el texto de la web sale de aquí.
// ─────────────────────────────────────────────────────────────

export const profile = {
  name: 'Adrián García',
  firstName: 'Adrián',
  lastName: 'García',
  role: 'Desarrollador de software & Game Dev',
  location: 'Alicante, España',
  tagline: 'Construyo aplicaciones web, backends y videojuegos. Me gusta que las cosas funcionen bien y se vean mejor.',
  about: [
    'Soy una persona seria y constante: cuando empiezo algo, lo termino. Estoy en el último curso de Ingeniería Informática y combino el desarrollo backend y web con el desarrollo de videojuegos.',
    'Me gusta entender cómo funcionan las cosas por dentro, escribir código limpio y trabajar con método. Busco mi primera oportunidad profesional para aportar a un equipo y seguir aprendiendo.',
  ],
  stats: [
    { value: 4, suffix: 'º', label: 'curso de Ingeniería Informática' },
    { value: 10, suffix: '+', label: 'proyectos propios' },
    { value: 3, suffix: '', label: 'motores de juego' },
  ],
  links: {
    email: 'jgeali.adriangl@gmail.com',
    github: 'https://github.com/AdrianGL100-ux',
    linkedin: '',
    cv: '', // ruta a un PDF en /public, p. ej. 'cv.pdf'
  },
};

// Sin experiencia laboral todavía: cuando la haya, añadir entradas
// { company, role, period, description, tags: [] }
export const experience = [];

export const education = [
  {
    center: 'Último curso',
    title: 'Grado en Ingeniería Informática',
    period: 'En curso',
    description: 'Bases de datos, ingeniería del software, redes, sistemas y desarrollo web. Trabajo de Fin de Grado: Veridia, un JRPG en Unity.',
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
  { name: 'Inglés', level: 'B2' },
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
  ['Habla español nativo e inglés B2.', 'Y escribe commits en los dos.'],
  ['C#, Python, JavaScript, PHP, SQL...', 'Y cuando se aburre, abre Unity o Godot y se hace un juego.'],
  ['¿Ves la bandera del camino?', 'Es un checkpoint de su trayectoria: el último curso de Ingeniería Informática.'],
  ['Shhh... estoy esperando a que compile.', '...', 'Vale, ya compiló. ¿Qué querías?'],
  ['El monitor nunca se apaga.', 'Adrián dice que es un faro: guía a los proyectos perdidos hasta la isla.'],
  ['Si escribes "sudo" en la terminal...', 'Bueno, tú pruébalo.'],
];
