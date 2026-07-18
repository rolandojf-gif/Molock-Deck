# Moloch Deck · Intelligence Terminal

Terminal estratégico de la carrera IA global, leído como un único tablero de poder: frontier labs, compute, chips, energía, geopolítica y trabajo cognitivo. Sobre ese tablero, un mazo de cartas de conversación diseñado para generar prompts incómodos y pensamiento de primeros principios.

## Qué hay dentro

- **Intelligence terminal** — señal del día, ticker y vectores primarios/secundarios que rotan de forma determinista según la fecha (sin backend).
- **Conversation Deck** — 100+ cartas con idea central, por qué importa, pregunta incómoda y prompt listo para IA. Filtros por modo y categoría.
- **Carta del día** — una carta fijada 24h, determinista por fecha.
- **Cruce de cartas** — aplica la lógica de una carta al problema de otra y genera un prompt de intersección.
- **Modo adversario** — los prompts copiados exigen defender la tesis opuesta, sin straw man.
- **Dramatis personae** — dossier de actores (Altman, Amodei, Hassabis, Musk…) con sus cartas asociadas por texto.
- **Espejo de uso** — auditoría local de los últimos 30 días: qué activas y, sobre todo, qué evitas.
- **Capa de engagement** — racha diaria de visitas, progreso de exploración del mazo, logros desbloqueables y compartir carta. Todo en `localStorage`, sin cuentas ni tracking externo.

## Stack

React 19 + Vite. Sin backend: la rotación diaria es determinista por fecha y el estado personal (favoritas, notas, actividad, racha, cartas vistas) vive en `localStorage` del navegador.

## Desarrollo

```bash
npm install
npm run dev      # servidor local
npm run build    # build de producción en dist/
```

## Estructura

```
src/
  App.jsx               # UI completa del terminal y el deck
  data/cards.js         # el mazo (archivar con `retired`, no borrar)
  data/intelligence.js  # pools de señales con rotación diaria determinista
  data/personajes.js    # dramatis personae + matching por keywords
```
