# Adrián García — Portfolio

Portfolio/CV personal con escena 3D de partículas (Three.js) que se transforma al hacer scroll, animaciones con GSAP y scroll suave con Lenis.

## Editar contenido

Todo el texto está en `src/data.js`. No hace falta tocar nada más para cambiar experiencia, proyectos o skills.

## Desarrollo

```bash
npm install
npm run dev      # servidor local
npm run build    # genera dist/
```

## Despliegue

Cada push a `main` publica la web en GitHub Pages mediante `.github/workflows/deploy.yml`.
En el repo: Settings → Pages → Source: **GitHub Actions**.
