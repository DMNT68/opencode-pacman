# SPEC 02 — Balance de los fantasmas

> **Estado:** Aprobada
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-04
> **Objetivo:** Reducir la presión de los 4 fantasmas retrasando su salida y bajando sus velocidades, sin cambiar sus personalidades ni añadir modos nuevos.

## Alcance

**Dentro:**

- Retrasar la salida de la pen a 120, 360, 600 y 840 frames (2, 6, 10 y 14 s a 60 fps).
- Bajar la velocidad del `hunter` de `1 / 9` a `1 / 11`.
- Bajar la velocidad de `ambusher`, `flanker` y `wanderer` de `0.1` a `1 / 12`.
- Mantener intactos el BFS del cazador y las fórmulas de objetivo de las 4 personalidades.
- Actualizar `AGENTS.md` con los nuevos tiempos y velocidades.

**Fuera (para specs futuras):**

- Cambiar las personalidades o sus fórmulas de objetivo.
- Fases de dispersión, persecución intermitente o gracia inicial.
- Temporizadores en tiempo real o lógica con delta time.
- Power pellets, modo asustado, comer fantasmas y puntuación por fantasma.
- Cambios visuales, sonidos, niveles o persistencia.

## Archivos afectados

| Archivo                         | Cambio                                                          |
| ------------------------------- | --------------------------------------------------------------- |
| `src/js/maze.js`                | Los 4 `releaseDelay` de `GHOST_STARTS` pasan a 120/360/600/840. |
| `src/js/game.js`                | `GHOST_SPEED` pasa a `1 / 12` y `HUNTER_SPEED` a `1 / 11`.      |
| `AGENTS.md`                     | Documentar los nuevos retardos y velocidades.                   |
| `specs/02-balance-fantasmas.md` | Esta spec.                                                      |

## Modelo de datos

No se introducen estructuras nuevas. Solo cambian valores existentes.

```js
// maze.js — solo cambian releaseDelay
const GHOST_STARTS = [
	{ x: 13, y: 14, kind: 'hunter', color: '#ff0000', releaseDelay: 120 },
	{ x: 14, y: 14, kind: 'ambusher', color: '#ffb8ff', releaseDelay: 360 },
	{ x: 13, y: 15, kind: 'flanker', color: '#00ffff', releaseDelay: 600 },
	{ x: 14, y: 15, kind: 'wanderer', color: '#ffb852', releaseDelay: 840 },
];
```

```js
// game.js — solo cambian las velocidades
const GHOST_SPEED = 1 / 12; // 1 celda cada 12 frames
const HUNTER_SPEED = 1 / 11; // 1 celda cada 11 frames
```

Convenciones:

- Los tiempos de salida se miden en frames a 60 fps de referencia.
- Las velocidades se expresan como fracciones exactas (`1 / 11`, `1 / 12`), no como decimales, para no romper `aligned`.
- `releaseDelay` se cuenta desde el inicio de la partida y se reinicia en `resetPositions`; ese comportamiento ya existe y no cambia.
- El BFS, la puerta, el túnel, los estados de la pen y el balanceo visual no se tocan.

## Plan de implementación

1. **Retardos de salida.** En `maze.js`, cambiar los 4 `releaseDelay` a `120`, `360`, `600` y `840`. Prueba manual: el rojo empieza a salir a los ~2 s, el rosa a los ~6 s, el cian a los ~10 s y el naranja a los ~14 s.
2. **Velocidades.** En `game.js`, cambiar `GHOST_SPEED` a `1 / 12` y `HUNTER_SPEED` a `1 / 11`. Prueba manual: el cazador sigue usando BFS, los 4 se mueven más lento y ninguno se queda desalineado en las intersecciones.
3. **Documentación.** En `AGENTS.md`, actualizar la sección **Fantasmas / comportamiento** y **Movimiento / render** con los nuevos retardos y velocidades. Prueba manual: la documentación coincide con el código.

## Criterios de aceptación

- [ ] `src/index.html` carga sin errores en la consola.
- [ ] El rojo empieza a salir de la pen a los ~2 s, el rosa a los ~6 s, el cian a los ~10 s y el naranja a los ~14 s.
- [ ] Ningún fantasma sale antes de su retardo.
- [ ] El cazador avanza 1 celda cada 11 frames y los otros tres 1 celda cada 12.
- [ ] Los fantasmas siguen sin desalinearse ni quedarse trabados en las intersecciones.
- [ ] El cazador sigue usando BFS (no se sustituye por Manhattan).
- [ ] Las fórmulas de objetivo no cambian: emboscada a 4 celdas, flanqueo con la posición del rojo y retirada del naranja a 8 celdas o menos.
- [ ] Tras salir, ningún fantasma vuelve a cruzar la puerta de la pen.
- [ ] Al perder una vida, los 4 vuelven a la pen y repiten los nuevos retardos.
- [ ] `GANASTE` y `PERDISTE` siguen funcionando.

## Decisiones tomadas y descartadas

- **Sí:** retardos `120/360/600/840` frames. El usuario eligió 2/6/10/14 s; a 60 fps son esos frames.
- **No:** `0/4/8/12` s. Se descartó por seguir sintiéndose rápido.
- **Sí:** cazador a `1 / 11` conservando BFS. Reduce su presión sin quitarle la persecución real.
- **No:** cazador a `0.1` o `1 / 9`. El primero apenas cambia; el segundo sigue siendo demasiado agresivo.
- **No:** quitar el BFS. La persecución perfecta se mantiene; la velocidad es la que la equilibra.
- **Sí:** resto a `1 / 12`. Reduce la presión de los otros tres de forma clara y mantiene la alineación.
- **No:** mantener `0.1`. El usuario pidió que los demás también cazaran menos.
- **No:** dispersión periódica, paseos o gracia inicial. Añaden estados y tiempo; con tiempos y velocidades basta para esta corrección.
- **Sí:** fracciones exactas. `1 / 11` y `1 / 12` preservan la tolerancia de `aligned`.
- **Sí:** crear la SPEC 02 en vez de editar la 01. La 01 ya está fusionada y esta es una corrección de balance posterior.
- **Sí:** actualizar `AGENTS.md`. Es la memoria del proyecto y quedaría con valores falsos.

## Riesgos identificados

| Riesgo                                                            | Mitigación                                                                                                                  |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Los tiempos dependen de la tasa de refresco (120 Hz los acorta).  | Es el comportamiento actual del juego, basado en frames. Se documenta la referencia a 60 fps.                               |
| El cazador a `1 / 11` con BFS sigue siendo eficaz en pasillos.    | Pac-Man (`1 / 8`) es claramente más rápido. Si aún resulta duro, se abre una spec de dispersión.                            |
| `1 / 11` y `1 / 12` acumulan error de coma flotante.              | Se usan fracciones exactas y la tolerancia `1e-3` de `aligned` absorbe el error.                                            |
| El cambio de `GHOST_SPEED` también ralentiza la salida de la pen. | Es coherente: los fantasmas tardan un poco más en cruzar la puerta. Los tiempos de aceptación miden el inicio de la salida. |
| La SPEC 01 queda desactualizada en sus valores de balance.        | La 01 se conserva como histórica; `AGENTS.md` y la 02 reflejan los valores vigentes.                                        |

## Lo que **no** entra en esta spec

- Cambiar las personalidades, sus fórmulas o el BFS.
- Dispersión, persecución intermitente o gracia inicial.
- Temporizadores reales o delta time.
- Power pellets, modo asustado, comer fantasmas y puntuación por fantasma.
- Cambios visuales, sonidos, niveles o persistencia.

Cada uno de esos puntos, si llega, va en su propia spec.
