# SPEC 01 — Cuatro fantasmas con comportamientos diferenciados

> **Estado:** Aprobado  
> **Depende de:** Ninguna  
> **Fecha:** 2026-12-03  
> **Objetivo:** Agregar 4 fantasmas al Pac-Man, cada uno con una personalidad de movimiento distinta, incluyendo uno que persiga agresivamente a Pac-Man.

## Alcance

**Incluye:**

- Ampliar `window.GHOST_STARTS` en `src/js/maze.js` de 2 a 4 fantasmas, con `kind`, posición inicial y orden definidos.
- Implementar 4 comportamientos de decisión en `src/js/game.js`: `chaser`, `ambusher`, `random`, `shy`.
- Mantener la regla común actual: en intersecciones no se permite reversa, salvo callejón (si no hay opciones, permite `OPPOSITE[dir]`).
- Alinear `GHOST_COLORS` en `src/js/render.js` con el orden final de los 4 fantasmas.
- Conservar el comportamiento existente del juego: movimiento por grilla alineada, túnel fila 14, puerta `3` bloqueante solo para Pac-Man, colisión, vidas, reset, win/loss.

**Fuera de alcance (para futuras specs):**

- Power pellets / modo asustado (frightened).
- Timers globales de scatter/chase.
- Colisión entre fantasmas.
- Cola o escalonamiento de salida de la pen.
- Cambios de velocidad por fantasma, nivel o dificultad.
- Sonido, sprites nuevos o cambios de HUD/canvas/CSS.

## Modelo de datos

Estructuras concretas que cambian:

```js
// src/js/maze.js
const GHOST_STARTS = [
  { x: 13, y: 14, kind: 'chaser'   }, // 0: rojo, agresivo
  { x: 14, y: 14, kind: 'ambusher' }, // 1: rosa, emboscador
  { x: 11, y: 14, kind: 'random'   }, // 2: cian, impredecible
  { x: 16, y: 14, kind: 'shy'      }, // 3: naranja, tímido
];
```

```js
// src/js/game.js - fantasma en game.ghosts (createGame)
{
  x: number,        // celda/posición fraccionaria alineada
  y: number,
  dir: 'up' | 'down' | 'left' | 'right',
  speed: 0.1,       // GHOST_SPEED, igual para todos
  kind: 'chaser' | 'ambusher' | 'random' | 'shy',
}
```

```js
// src/js/render.js - colores por índice, alineados con GHOST_STARTS
const GHOST_COLORS = ['#ff0000', '#ffb8ff', '#00ffff', '#ffb852'];
```

Convenciones:

- Coordenadas de celda `(x,y)`, origen arriba-izquierda, `x` en `[0,27]`, `y` en `[0,30]`.
- `MAZE` sigue siendo pristina; `game.grid` es la copia mutable de la partida.
- Todos los fantasmas usan `GHOST_SPEED = 0.1`; la agresividad es por decisión, no por velocidad.
- El orden de `GHOST_STARTS` define índice, color y posición de reset.

## Plan de implementación

1. **Actualizar datos de fantasmas en `src/js/maze.js`.** Reemplazar `GHOST_STARTS` por las 4 entradas definidas. Verificación manual: la consola no muestra errores al cargar; `window.GHOST_STARTS.length === 4`.
2. **Alinear colores en `src/js/render.js`.** Cambiar `GHOST_COLORS` al orden `[rojo, rosa, cian, naranja]` para que coincida con los índices de `GHOST_STARTS`. Verificación manual: cada fantasma se dibuja con el color de su personalidad.
3. **Extraer helper de objetivo en `src/js/game.js`.** Crear una función pequeña (p. ej. `chooseDirToTarget`) que reciba `grid`, fantasma, `tx`, `ty` y `choices`, y retorne la dirección que minimiza distancia Manhattan al objetivo; en empate, conserva el orden de `choices` para comportamiento determinista. Verificación manual: el código actual de `hunter` puede reutilizarla sin cambiar resultado visible.
4. **Implementar `chaser` (agresivo).** En `decideGhost`, cuando `g.kind === 'chaser'`, el objetivo es la celda actual de Pac-Man (`Math.round(p.x)`, `Math.round(p.y)`). Siempre elige la dirección que minimiza Manhattan a ese objetivo. Verificación manual: el fantasma rojo persigue directamente a Pac-Man de forma consistente.
5. **Implementar `ambusher`.** Cuando `g.kind === 'ambusher'`, calcular objetivo = posición actual redondeada de Pac-Man + 4 celdas en `p.dir`; si sale del mapa, recortar `x` a `[0,W-1]` e `y` a `[0,H-1]`. Elegir dirección con el helper de objetivo. Verificación manual: el fantasma rosa tiende a adelantarse a Pac-Man en vez de seguirlo exactamente por detrás.
6. **Conservar `random`.** Cuando `g.kind === 'random'`, mantener elección aleatoria entre `choices` válidas. Verificación manual: el fantasma cian se mueve de forma impredecible.
7. **Implementar `shy`.** Cuando `g.kind === 'shy'`, calcular distancia Manhattan entre fantasma y Pac-Man. Si `dist > 8`, usar objetivo Pac-Man (perseguir); si `dist <= 8`, usar esquina fija `{x:1, y:29}` (huir). Verificación manual: el fantasma naranja se acerca cuando está lejos y se aleja hacia la esquina inferior izquierda cuando está cerca.
8. **Verificación de integración.** Confirmar que `createGame()` y `resetPositions()` funcionan con 4 fantasmas sin cambios estructurales adicionales. Verificación manual: iniciar, perder vida, reiniciar y ganar/perder partida sin errores en consola.

## Criterios de aceptación

- [ ] Al cargar `src/index.html` no hay errores en consola.
- [ ] Se muestran 4 fantasmas en el tablero al iniciar la partida.
- [ ] Cada fantasma tiene un color distinto y consistente con su personalidad: rojo `chaser`, rosa `ambusher`, cian `random`, naranja `shy`.
- [ ] El fantasma `chaser` persigue agresivamente a Pac-Man: en cada intersección elige una dirección que minimiza la distancia Manhattan a la celda actual de Pac-Man.
- [ ] El fantasma `ambusher` usa como objetivo la celda de Pac-Man adelantada 4 celdas en la dirección actual de Pac-Man.
- [ ] El fantasma `random` elige aleatoriamente entre direcciones válidas, sin reversa salvo callejón.
- [ ] El fantasma `shy` persigue a Pac-Man cuando la distancia Manhattan es mayor a 8 y huye hacia `(1,29)` cuando es menor o igual a 8.
- [ ] Ningún fantasma hace reversa en intersección normal; la reversa solo ocurre en callejón.
- [ ] Al colisionar Pac-Man con cualquier fantasma, se descuenta una vida y las posiciones se resetean correctamente.
- [ ] El flujo de partida sigue funcionando: inicio, juego, ganar al comer todos los dots, perder al llegar a 0 vidas, reinicio.

## Decisiones

- **Sí:** agresividad por decisión, no por velocidad. Mantiene el balance y la alineación de grilla actual (`GHOST_SPEED = 0.1`).
- **Sí:** 4 comportamientos por `kind` (`chaser`, `ambusher`, `random`, `shy`). Cubre el requisito de personalidades distintas con lógica simple.
- **Sí:** `chaser` como fantasma agresivo. Es el más directo y cumple explícitamente “perseguir agresivamente a Pac-Man”.
- **Sí:** `ambusher` con objetivo 4 celdas adelante y recorte a límites del mapa. Da anticipación sin depender de reglas clásicas complejas.
- **Sí:** `shy` con umbral Manhattan `> 8` / `<= 8` y esquina fija `(1,29)`. Comportamiento fácil de verificar y visible.
- **Sí:** helper de selección por objetivo Manhattan con desempate determinista por orden de `choices`. Evita duplicación y jitter.
- **Sí:** 4 fantasmas en fila 14 de la pen (`x=11,13,14,16`). Usa celdas transitables conocidas y minimiza cambios.
- **No:** power pellets/modo asustado. Requiere estado temporal, sprites y reglas adicionales; va en otra spec.
- **No:** scatter/chase por timers. Agrega máquina de estados global; fuera del MVP pedido.
- **No:** colisión entre fantasmas o cola de salida de pen. Añade complejidad de coordinación; se difiere.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Fantasmas se superponen visualmente al salir de la pen | Aceptable en este alcance; no hay colisión entre fantasmas. Si afecta jugabilidad, se trata en spec futura de salida escalonada. |
| El objetivo del `ambusher` cae fuera del mapa | Recortar a `[0,W-1]`/`[0,H-1]` antes de calcular distancia. |
| Empates en Manhattan generan oscilación | Usar desempate determinista por el orden estable de `choices`. |
| El cambio de orden de colores rompe la identidad visual previa | Alinear explícitamente `GHOST_COLORS` con el orden final de `GHOST_STARTS`. |

## Qué **no** incluye esta spec

- Power pellets ni modo asustado.
- Timers scatter/chase.
- Colisión entre fantasmas.
- Cola/escalonamiento de salida de la pen.
- Ajustes de velocidad, dificultad, audio o rediseño visual.

Cada uno de esos puntos, si se implementa, va en su propia spec.
