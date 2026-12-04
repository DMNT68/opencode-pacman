# SPEC 01 — Cuatro fantasmas con personalidades propias

> **Estado:** Aprobada
> **Depende de:** Ninguna
> **Fecha:** 2026-12-04
> **Objetivo:** Sustituir los 2 fantasmas actuales por 4 con personalidades distintas —cazador agresivo, emboscador, flanqueador y errático— que salgan escalonados de la pen y no puedan volver a entrar.

## Alcance

**Dentro:**

- Cuatro fantasmas con `kind`: `hunter`, `ambusher`, `flanker` y `wanderer`.
- El `hunter` persigue a Pac-Man con la ruta más corta real (BFS) y velocidad de 1 celda cada 9 frames.
- El `ambusher` apunta 4 celdas por delante de la dirección de Pac-Man.
- El `flanker` calcula su objetivo como `2 * (Pac-Man + 2 celdas delante) - posición del hunter`.
- El `wanderer` persigue cuando está a más de 8 celdas y se retira a la esquina inferior izquierda cuando está a 8 o menos.
- Salida escalonada de la pen: 0, 120, 240 y 360 frames de espera.
- Sin reentrada a la pen: la puerta se cierra para los fantasmas que ya salieron.
- Colores clásicos por personalidad: rojo, rosa, cian y naranja.
- Balanceo cosmético de los fantasmas que esperan dentro de la pen.
- Reinicio de posiciones y de la salida escalonada al perder una vida.
- Actualización de `AGENTS.md` para reflejar los nuevos `kind` y velocidades.

**Fuera (para specs futuras):**

- Power pellets, modo asustado, comer fantasmas, ojos volviendo a la pen y puntuación por fantasma.
- Sonidos, niveles, dificultad progresiva y vidas extra.
- Colisiones entre fantasmas.
- Leyenda de nombres en el HUD o formas de dibujo distintas por personalidad.
- Persistencia en `localStorage` o en cualquier otro medio.
- Tests automatizados o tooling nuevo.

## Archivos afectados

| Archivo            | Cambio                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------- |
| `src/js/maze.js`   | `GHOST_STARTS` pasa de 2 a 4 entradas con `kind`, `color` y `releaseDelay`.            |
| `src/js/game.js`   | Velocidades por `kind`, objetivos por personalidad, BFS del cazador y ciclo de la pen. |
| `src/js/render.js` | Color tomado de cada fantasma y balanceo visual mientras espera en la pen.             |
| `AGENTS.md`        | Documentar los 4 `kind`, las velocidades y los estados de la pen.                      |

## Modelo de datos

```js
// maze.js — posiciones iniciales dentro de la pen (columnas 13-14, junto a la puerta)
const GHOST_STARTS = [
	{ x: 13, y: 14, kind: 'hunter', color: '#ff0000', releaseDelay: 0 },
	{ x: 14, y: 14, kind: 'ambusher', color: '#ffb8ff', releaseDelay: 120 },
	{ x: 13, y: 15, kind: 'flanker', color: '#00ffff', releaseDelay: 240 },
	{ x: 14, y: 15, kind: 'wanderer', color: '#ffb852', releaseDelay: 360 },
];
```

```js
// game.js — constantes nuevas
const GHOST_SPEED = 0.1; // 1 celda cada 10 frames
const HUNTER_SPEED = 1 / 9; // fracción exacta: 1 celda cada 9 frames
const CLYDE_SHY_DISTANCE = 8; // celdas
const CLYDE_CORNER = { x: 1, y: 29 };
const DIR_PRIORITY = ['up', 'left', 'down', 'right'];
```

```js
// game.js — objeto de cada fantasma creado por createGame()
{
  x, y,
  dir: 'up',
  speed: kind === 'hunter' ? HUNTER_SPEED : GHOST_SPEED,
  kind: 'hunter' | 'ambusher' | 'flanker' | 'wanderer',
  color: '#ff0000' | '#ffb8ff' | '#00ffff' | '#ffb852',
  releaseDelay: 0 | 120 | 240 | 360,
  penFrames: 0,
  pen: 'waiting' | 'leaving' | 'free',
}
```

```js
// Objetivo por personalidad (celdas, origen arriba-izquierda)
hunter   → celda actual de Pac-Man, con ruta BFS
ambusher → pacman + 4 * dirPacman
flanker  → 2 * (pacman + 2 * dirPacman) - posicionDelHunter
wanderer → pacman si distancia > 8; si no, CLYDE_CORNER
```

Convenciones:

- `pacman` y `posicionDelHunter` se redondean a celda entera antes de calcular el objetivo.
- Los objetivos del `ambusher` y del `flanker` pueden caer sobre una pared o fuera del mapa. Es válido: la elección de dirección usa distancia Manhattan al objetivo, no un camino navegable.
- El `hunter` es el único que usa BFS. Los otros tres usan la heurística de Manhattan.
- La BFS respeta la puerta: el tile `3` solo es transitable si `pen !== 'free'`.
- La BFS respeta el túnel de la fila 14: al salir por un borde, la coordenada `x` se envuelve al otro lado.
- El desempate entre direcciones con la misma distancia sigue `DIR_PRIORITY`.

## Plan de implementación

1. **Datos y color.** En `maze.js`, reemplazar `GHOST_STARTS` por las 4 entradas con `kind`, `color` y `releaseDelay`. En `game.js`, copiar esos campos en `createGame` y añadir `penFrames: 0` y `pen: 'waiting'`. En `render.js`, dibujar cada fantasma con `g.color`. Prueba manual: abrir `src/index.html` y ver 4 fantasmas de 4 colores, todos aún con la IA actual.
2. **Ciclo de la pen y sin reentrada.** En `game.js`, añadir `HUNTER_SPEED` y el manejo de `waiting`, `leaving` y `free` en `moveGhost`. Mientras espera, el fantasma no se mueve e incrementa `penFrames` hasta `releaseDelay`. Al salir, sube en línea recta hasta `y <= 11` y pasa a `free`. En `isWall`, tratar el tile `3` como muro para fantasmas `free`. En `resetPositions`, restaurar `pen`, `penFrames` y la posición inicial. Prueba manual: las salidas ocurren a los 0, 2, 4 y 6 segundos aproximados, y ningún fantasma vuelve a entrar.
3. **Objetivos de las personalidades.** En `game.js`, añadir los helpers `manhattan` y `chooseToward`, y repartir `decideGhost` por `kind`. Implementar `ambusher`, `flanker` y `wanderer`; eliminar la rama aleatoria. Prueba manual: el rosa apunta delante de Pac-Man, el cian converge desde otro flanco y el naranja se aleja al acercarse.
4. **BFS del cazador.** En `game.js`, implementar `bfsDistances` desde la celda de Pac-Man, con la puerta y el túnel tratados como se describe arriba. El `hunter` elige la dirección vecina con menor distancia; si no hay ruta, cae en `chooseToward`. Prueba manual: con Pac-Man quieto, el rojo lo alcanza siguiendo el camino más corto.
5. **Balanceo visual.** En `render.js`, pasar `frame` e índice a `drawGhost` y aplicar un offset vertical de ±2 px solo cuando `pen === 'waiting'`. El offset no toca `g.x` ni `g.y`. Prueba manual: los fantasmas esperan balanceándose y dejan de hacerlo al salir, sin saltos de posición.
6. **Documentación.** Actualizar `AGENTS.md` con los 4 `kind`, las velocidades, los estados de la pen y la regla de no reentrada. Prueba manual: la documentación coincide con el código.

## Criterios de aceptación

- [ ] `src/index.html` carga sin errores en la consola.
- [ ] Hay exactamente 4 fantasmas visibles: uno rojo, uno rosa, uno cian y uno naranja.
- [ ] El rojo sale de la pen de inmediato; el rosa, el cian y el naranja salen aproximadamente a los 2, 4 y 6 segundos.
- [ ] Tras salir, ningún fantasma vuelve a cruzar la puerta de la pen.
- [ ] Con Pac-Man quieto, el rojo lo alcanza siguiendo la ruta más corta.
- [ ] El rosa toma decisiones hacia la celda situada 4 posiciones por delante de Pac-Man.
- [ ] El cian calcula su objetivo con 2 celdas por delante de Pac-Man y la posición del rojo.
- [ ] El naranja persigue a más de 8 celdas y se dirige a `(1, 29)` a 8 celdas o menos.
- [ ] Los fantasmas no atraviesan paredes.
- [ ] El rojo avanza 1 celda cada 9 frames y el resto 1 celda cada 10, sin quedarse desalineados en las intersecciones.
- [ ] Al perder una vida, los 4 fantasmas vuelven a sus celdas iniciales y repiten la salida escalonada.
- [ ] Al comer el último dot se muestra `GANASTE`; al perder la tercera vida se muestra `PERDISTE`.
- [ ] El balanceo de los fantasmas que esperan no altera su celda lógica ni sus colisiones.

## Decisiones tomadas y descartadas

- **Sí:** 4 personalidades clásicas (cazador, emboscador, flanqueador y errático). Son distinguibles sin inventar mecánicas nuevas.
- **No:** cuatro variantes de movimiento aleatorio. No cumplen el requisito de que cada uno actúe distinto.
- **Sí:** BFS solo para el cazador. Da persecución real con un coste acotado.
- **No:** BFS para los 4. Haría el juego casi injugable y borraría las diferencias de personalidad.
- **Sí:** velocidad `1 / 9` para el cazador. Se percibe agresivo y conserva la alineación de rejilla; Pac-Man con `1 / 8` sigue siendo más rápido.
- **No:** velocidad `0.111`. No es una fracción exacta y rompe la tolerancia de `aligned`.
- **Sí:** salida escalonada de 0, 120, 240 y 360 frames. Evita que los 4 se apilen en la puerta.
- **No:** salida simultánea. Agrupa a todos en la salida y oculta las personalidades al inicio.
- **Sí:** salida en línea recta hacia arriba. Las 4 posiciones iniciales están en las columnas 13-14, así que no hace falta BFS para abandonar la pen.
- **Sí:** no reentrada mediante `pen: 'free'`. Evita que la IA meta a los fantasmas otra vez en la pen.
- **No:** puerta abierta en ambos sentidos. Provoca que algunos comportamientos terminen encerrados.
- **Sí:** desempate determinista `up → left → down → right`. Evita oscilaciones causadas por el orden de `Object.keys`.
- **Sí:** objetivos del emboscador y del flanqueador pueden caer en pared o fuera del mapa. Es el comportamiento clásico; se elige la dirección legal más cercana por Manhattan.
- **Sí:** balanceo solo en `render.js`. No contamina la lógica ni las colisiones.
- **Sí:** colores clásicos por personalidad. **No:** leyenda en el HUD o formas de dibujo extra.
- **Sí:** reiniciar la salida escalonada en cada muerte. Da respiro al jugador y evita reapariciones encimadas.
- **No:** power pellets, modo asustado o comer fantasmas. Quedan fuera de esta spec.
- **Sí:** actualizar `AGENTS.md`. Es la memoria del proyecto y hoy solo documenta `hunter` y `random`.

## Riesgos identificados

| Riesgo                                                         | Mitigación                                                                                              |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| El cazador con BFS y velocidad `1 / 9` resulta demasiado duro. | Pac-Man es más rápido (`1 / 8`). Si se confirma injusto, se ajusta la velocidad en una spec de balance. |
| Las personalidades codiciosas pueden oscilar en bucles.        | Sin retroceso salvo en callejones y desempate fijo. El cazador no depende de la heurística.             |
| La BFS se recalcula en cada cruce del cazador.                 | Una BFS de 868 celdas como máximo cada 9 frames. El coste es despreciable.                              |
| Cambiar `isWall` puede romper el bloqueo de Pac-Man.           | Pac-Man sigue bloqueado por el tile `3`; el flag de puerta solo aplica a fantasmas en estado `free`.    |
| El balanceo visual puede desincronizar la celda lógica.        | El offset se aplica solo al dibujar; `x`, `y` y las colisiones no cambian.                              |
| Los fantasmas pueden solaparse entre sí.                       | Aceptado: no hay colisión fantasma-fantasma. La salida escalonada reduce el efecto.                     |
| La paleta por índice de `render.js` queda desincronizada.      | `drawGhost` usa `g.color`. La paleta por índice queda solo como fallback.                               |

## Lo que **no** entra en esta spec

- Power pellets, modo asustado, comer fantasmas, ojos volviendo a la pen y puntuación por fantasma.
- Sonidos, niveles, dificultad progresiva y vidas extra.
- Colisiones entre fantasmas.
- Leyenda de nombres o formas de dibujo distintas por personalidad.
- Persistencia de partida.
- Tests automatizados o tooling nuevo.

Cada uno de esos puntos, si llega, va en su propia spec.
