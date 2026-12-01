import * as THREE from 'three';

// Escena de partículas que se transforma entre formas según la sección visible.
// Cada forma se guarda como un atributo del mismo BufferGeometry y el vertex
// shader interpola entre ellas con uMorph (0 = primera forma, 5 = última).

const SHAPE_COUNT = 6;

const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

function sphere(n) {
  const out = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const R = 1.55 + gauss() * 0.04;
    out.set([Math.cos(th) * r * R, y * R, Math.sin(th) * r * R], i * 3);
  }
  return out;
}

function torusKnot(n) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = rand(0, Math.PI * 2);
    const r = Math.cos(3 * t) + 2;
    const s = 0.52;
    out.set(
      [
        r * Math.cos(2 * t) * s + gauss() * 0.12,
        r * Math.sin(2 * t) * s + gauss() * 0.12,
        -Math.sin(3 * t) * s + gauss() * 0.12,
      ],
      i * 3,
    );
  }
  return out;
}

function galaxy(n) {
  const out = new Float32Array(n * 3);
  const arms = 3;
  for (let i = 0; i < n; i++) {
    const r = Math.pow(Math.random(), 1.4) * 2.7;
    const arm = ((i % arms) / arms) * Math.PI * 2;
    const a = arm + r * 1.7;
    const spread = Math.pow(Math.random(), 3) * 0.6 * (1 + r * 0.3);
    out.set(
      [
        Math.cos(a) * r + gauss() * spread,
        gauss() * 0.12 * (1.2 - r / 2.7),
        Math.sin(a) * r + gauss() * spread,
      ],
      i * 3,
    );
  }
  return out;
}

function wave(n) {
  const out = new Float32Array(n * 3);
  const side = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) {
    const gx = (i % side) / (side - 1) - 0.5;
    const gz = Math.floor(i / side) / (side - 1) - 0.5;
    const x = gx * 5.5;
    const z = gz * 5.5;
    const y = Math.sin(x * 1.4) * Math.cos(z * 1.2) * 0.35;
    out.set([x, y, z], i * 3);
  }
  return out;
}

function helix(n) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = rand(-2.2, 2.2);
    const a = y * 2.6;
    const R = 0.85;
    if (Math.random() < 0.78) {
      const off = i % 2 ? Math.PI : 0;
      out.set(
        [Math.cos(a + off) * R + gauss() * 0.06, y + gauss() * 0.03, Math.sin(a + off) * R + gauss() * 0.06],
        i * 3,
      );
    } else {
      // peldaños entre las dos hebras
      const yy = Math.round(y * 4) / 4;
      const aa = yy * 2.6;
      const k = rand(-1, 1);
      out.set([Math.cos(aa) * R * k, yy, Math.sin(aa) * R * k], i * 3);
    }
  }
  return out;
}

function ring(n) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const inner = Math.random() < 0.25;
    const R = inner ? 0.55 + gauss() * 0.05 : 1.75 + gauss() * 0.16;
    out.set([Math.cos(a) * R, gauss() * (inner ? 0.04 : 0.09), Math.sin(a) * R], i * 3);
  }
  return out;
}

const vertexShader = /* glsl */ `
  attribute vec3 aS1;
  attribute vec3 aS2;
  attribute vec3 aS3;
  attribute vec3 aS4;
  attribute vec3 aS5;
  attribute float aRand;

  uniform float uMorph;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec3 uMouse;
  uniform float uMouseStrength;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec3 vColor;
  varying float vAlpha;

  float stage(float m, float i) {
    // cada partícula empieza su viaje con un pequeño retraso propio
    float t = clamp((m - i) * 1.35 - aRand * 0.35, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  void main() {
    vec3 p = position;
    p = mix(p, aS1, stage(uMorph, 0.0));
    p = mix(p, aS2, stage(uMorph, 1.0));
    p = mix(p, aS3, stage(uMorph, 2.0));
    p = mix(p, aS4, stage(uMorph, 3.0));
    p = mix(p, aS5, stage(uMorph, 4.0));

    // turbulencia durante la transición
    float f = fract(uMorph);
    float turb = sin(f * 3.14159);
    p += normalize(p + 0.0001) * turb * 0.45 * aRand;

    // respiración continua
    float ph = aRand * 6.2831;
    p += 0.035 * vec3(
      sin(uTime * 0.7 + ph + p.y * 2.0),
      cos(uTime * 0.6 + ph + p.x * 2.0),
      sin(uTime * 0.5 + ph + p.z * 2.0)
    );

    vec4 world = modelMatrix * vec4(p, 1.0);

    // el ratón empuja las partículas
    vec3 d = world.xyz - uMouse;
    float dist = length(d);
    float push = smoothstep(1.3, 0.0, dist) * uMouseStrength;
    world.xyz += normalize(d + 0.0001) * push * 0.55;

    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (0.45 + aRand * 0.9) * (1.0 / -mv.z);

    vColor = mix(uColorA, uColorB, clamp(aRand * 0.7 + p.y * 0.25 + 0.15, 0.0, 1.0));
    vColor += push * 0.6;
    vAlpha = 0.55 + aRand * 0.45;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, 1.6);
    gl_FragColor = vec4(vColor, a * vAlpha * uOpacity);
  }
`;

// Paleta por sección (A = base, B = brillo)
const PALETTES = [
  ['#7c5cff', '#4de2ff'],
  ['#ff5c8a', '#ffb36b'],
  ['#6c8cff', '#c38bff'],
  ['#35d0ba', '#8affc1'],
  ['#ffb347', '#ff5c8a'],
  ['#b9a6ff', '#ffffff'],
];

export function createScene(canvas, { mobile, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  const dpr = Math.min(window.devicePixelRatio, mobile ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 7);

  const N = mobile ? 7000 : 16000;
  const geometry = new THREE.BufferGeometry();
  const shapes = [sphere(N), torusKnot(N), galaxy(N), wave(N), helix(N), ring(N)];
  geometry.setAttribute('position', new THREE.BufferAttribute(shapes[0], 3));
  for (let s = 1; s < SHAPE_COUNT; s++) geometry.setAttribute(`aS${s}`, new THREE.BufferAttribute(shapes[s], 3));
  const r = new Float32Array(N);
  for (let i = 0; i < N; i++) r[i] = Math.random();
  geometry.setAttribute('aRand', new THREE.BufferAttribute(r, 1));
  // evita que se recorte el bounding sphere al morfear
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);

  const uniforms = {
    uMorph: { value: 0 },
    uTime: { value: 0 },
    uSize: { value: mobile ? 34 : 30 },
    uPixelRatio: { value: dpr },
    uMouse: { value: new THREE.Vector3(99, 99, 99) },
    uMouseStrength: { value: 0 },
    uColorA: { value: new THREE.Color(PALETTES[0][0]) },
    uColorB: { value: new THREE.Color(PALETTES[0][1]) },
    uOpacity: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  // Polvo de fondo
  const starCount = mobile ? 600 : 1400;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) starPos.set([rand(-14, 14), rand(-9, 9), rand(-12, -2)], i * 3);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 0.025, color: 0x9a8cff, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  scene.add(stars);

  // Estado objetivo (lo cambia main.js por sección) y estado suavizado
  const target = { morph: 0, offsetX: 0, offsetY: 0, palette: 0, opacity: 1, scale: 1 };
  const current = { morph: 0, offsetX: 0, offsetY: 0, scale: 1 };
  const colA = new THREE.Color();
  const colB = new THREE.Color();

  const mouse = new THREE.Vector2(9, 9);
  const mouseNdc = new THREE.Vector2();
  let mouseActive = 0;
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const raycaster = new THREE.Raycaster();
  const hit = new THREE.Vector3();

  window.addEventListener('pointermove', (e) => {
    mouseNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    mouseActive = 1;
  });
  document.addEventListener('pointerleave', () => (mouseActive = 0));

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let scrollVelocity = 0;

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.0015, dt); // suavizado independiente del framerate

    current.morph += (target.morph - current.morph) * k * 0.9;
    current.offsetX += (target.offsetX - current.offsetX) * k;
    current.offsetY += (target.offsetY - current.offsetY) * k;
    current.scale += (target.scale - current.scale) * k;

    uniforms.uMorph.value = current.morph;
    uniforms.uTime.value = reducedMotion ? 0 : t;
    uniforms.uOpacity.value += (target.opacity - uniforms.uOpacity.value) * k * 0.6;

    const pal = PALETTES[target.palette];
    colA.set(pal[0]);
    colB.set(pal[1]);
    uniforms.uColorA.value.lerp(colA, k * 0.5);
    uniforms.uColorB.value.lerp(colB, k * 0.5);

    group.position.set(current.offsetX, current.offsetY, 0);
    group.scale.setScalar(current.scale);
    if (!reducedMotion) {
      group.rotation.y += dt * (0.09 + Math.min(Math.abs(scrollVelocity) * 0.004, 0.6));
      group.rotation.x = Math.sin(t * 0.2) * 0.12 + current.morph * 0.18;
      stars.rotation.y = t * 0.01;
    }

    // cámara sigue un poco al ratón
    mouse.lerp(mouseNdc, k * 0.5);
    camera.position.x += (mouse.x * 0.35 - camera.position.x) * k * 0.4;
    camera.position.y += (mouse.y * 0.25 - camera.position.y) * k * 0.4;
    camera.lookAt(0, 0, 0);

    raycaster.setFromCamera(mouseNdc, camera);
    if (raycaster.ray.intersectPlane(plane, hit)) uniforms.uMouse.value.lerp(hit, k);
    uniforms.uMouseStrength.value += (mouseActive * (mobile ? 0 : 1) - uniforms.uMouseStrength.value) * k * 0.3;

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  return {
    setState(s) {
      Object.assign(target, s);
    },
    setVelocity(v) {
      scrollVelocity = v;
    },
  };
}
