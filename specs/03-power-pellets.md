# SPEC 03 — Power pellets y fantasmas comestibles

> **Estado:** Aprobada
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-04
> **Objetivo:** Añadir 4 power pellets en las esquinas que, durante 8 s, vuelven asustadizos y comestibles a los fantasmas libres, con cadena de puntos y retorno de los ojos a la pen.

## Alcance

**Dentro:**

- 4 power pellets en las esquinas `(1,3)`, `(26,3)`, `(1,23)` y `(26,23)`, sustituyendo los dots que ocupan esas celdas.
- Tile nuevo `4` representado por `o` en `MAZE_STR`.
- Consumo del pellet con 50 puntos y activación del modo asustado durante 480 frames (8 s a 60 fps).
- Los fantasmas con `pen === 'free'` se vuelven azules, huyen de Pac-Man y son comestibles.
- Inversión de dirección de los fantasmas libres al comer el pellet, aplicada en su siguiente celda alineada.
- Cadena de puntos por fantasma comido: 200, 400, 800 y 1600 dentro del mismo modo asustado.
- Fantasma comido reducido a ojos que vuelven a la pen, esperan 360 frames y se reincorporan.
- Reinicio completo del modo asustado y de la cadena al comer otro pellet.
- Limpieza del modo asustado, la cadena y los fantasmas comidos al perder una vida.
- Los power pellets cuentan para la condición de victoria junto con los dots.
- Dibujo pulsante de los power pellets y dibujo azul/parpadeante de los fantasmas asustados.
- Actualización de `AGENTS.md` con el tile `4`, las posiciones, el modo asustado y el ciclo de ojos.

**Fuera (para specs futuras):**

- Sonidos, música o vibración.
- Temporizador visible en el HUD, puntuación flotante o avisos en pantalla.
- Niveles, dificultad progresiva, vidas extra o cambios en la puntuación de dots.
- Modos alternativos de huida (aleatorio puro del arcade, dispersión, etc.).
- Cambios de velocidad de los fantasmas durante el modo asustado.
- Persistencia en `localStorage` o en cualquier otro medio.
- Tests automatizados o tooling nuevo.

## Archivos afectados

| Archivo                     | Cambio                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/js/maze.js`            | Filas 3 y 23 con `o` en las 4 esquinas y `parseTile` reconoce `o` como tile `4`.                              |
| `src/js/game.js`            | Constantes del modo asustado, consumo del pellet, huida, cadena de puntos, estado `eaten` y retorno a la pen. |
| `src/js/render.js`          | Dibujo pulsante de los pellets, color azul/parpadeo de los asustados y dibujo de solo ojos para los comidos.  |
| `AGENTS.md`                 | Documentar el tile `4`, las posiciones, el modo asustado y el ciclo de ojos.                                  |
| `specs/03-power-pellets.md` | Esta spec.                                                                                                    |

## Modelo de datos

```js
// maze.js — nuevo tile 'o' = 4
// '#' pared(1) · '.' dot(2) · ' ' vacio(0) · '-' puerta pen(3) · 'o' power pellet(4)
const MAZE_STR = [
	// ...
	'#o####.#####.##.#####.####o#', // 3  pellets en (1,3) y (26,3)
	// ...
	'#o..##................##..o#', // 23 pellets en (1,23) y (26,23)
	// ...
];
```

```js
// game.js — constantes nuevas
const POWER_FRAMES = 480; // 8 s a 60 fps
const POWER_PELLET_SCORE = 50;
const GHOST_CHAIN = [200, 400, 800, 1600];
const RESPAWN_DELAY = 360; // 6 s en la pen tras ser comido
const PEN_CELL = { x: 13, y: 14 }; // celda destino de los ojos
```

```js
// game.js — estado de partida creado por createGame()
{
  state: 'start' | 'playing' | 'won' | 'lost',
  score: 0,
  lives: 3,
  dotsRemaining,      // cuenta tiles 2 y 4
  powerFrames: 0,     // frames restantes de modo asustado
  ghostsEaten: 0,     // fantasmas comidos en el modo actual
  grid,
  pacman,
  ghosts,
}
```

```js
// game.js — cada fantasma creado por createGame()
{
  x, y, dir, speed, kind, color, releaseDelay,
  pen: 'waiting' | 'leaving' | 'free',
  penFrames: 0,
  waitFrames: releaseDelay,  // pasa a RESPAWN_DELAY al ser comido
  eaten: false,              // true = ojos volviendo a la pen
  reversePending: false,     // invertir en la proxima celda alineada
}
```

Convenciones:

- `powerFrames` es global: afecta a todos los fantasmas con `pen === 'free'` y `eaten === false`.
- `eaten` elimina el estado asustado del fantasma: los ojos no son comestibles y no hacen daño.
- La inversión nunca ocurre a mitad de celda. Se aplica en la siguiente celda alineada porque invertir con una posición fraccionaria rompe la tolerancia `1e-3` de `aligned`.
- Las velocidades no cambian: `1 / 11` para el `hunter` y `1 / 12` para el resto.
- El tile `3` (puerta) sigue siendo muro para Pac-Man y para fantasmas `free` no comidos. Solo es transitable para fantasmas con `eaten === true`.
- `dotsRemaining` conserva su nombre para no tocar la condición de victoria; ahora cuenta tiles `2` y `4`.
- Los pellets ya comidos no reaparecen al perder una vida: `game.grid` persiste igual que con los dots.
- El modo asustado se mide en frames de `requestAnimationFrame`, con referencia de 60 fps.
- `PEN_CELL` es la celda interior de la pen a la que apuntan los ojos; al llegar, el fantasma pasa a `waiting`.

## Plan de implementación

1. **Tile, estado y dibujo del pellet.** En `maze.js`, cambiar las 4 esquinas por `o` y devolver `4` desde `parseTile`. En `game.js`, contar tiles `2` y `4` en `dotsRemaining` y crear `powerFrames: 0` y `ghostsEaten: 0`. En `render.js`, añadir `drawPowerPellets` con radio pulsante `5 + sin(frame * 0.15)` y llamarlo desde `draw`. Prueba manual: aparecen 4 pellets grandes y pulsantes en las esquinas; el HUD y los dots no cambian; aún no ocurre nada al comerlos.
2. **Modo asustado.** En `game.js`, al comer un tile `4` sumar `POWER_PELLET_SCORE`, reiniciar `powerFrames` a `POWER_FRAMES` y `ghostsEaten` a `0`, y marcar `reversePending` en los fantasmas libres no comidos. En `moveGhost`, aplicar la inversión pendiente en la celda alineada antes de decidir. Añadir `chooseAway` para maximizar la distancia Manhattan a Pac-Man. En `decideGhost`, usar `chooseAway` cuando `powerFrames > 0`. En `update`, decrementar `powerFrames` una vez por frame y reiniciar la cadena al llegar a 0. En `resetPositions`, limpiar `powerFrames` y `ghostsEaten`. En `render.js`, pintar de azul los fantasmas libres asustados y parpadear con blanco en los últimos 120 frames. Prueba manual: comer un pellet tiñe de azul a los fantasmas libres, estos invierten en la siguiente celda, huyen, mantienen su velocidad y vuelven a la normalidad a los ~8 s; al perder una vida se limpia el modo.
3. **Fantasmas comidos y ojos.** En `game.js`, permitir el tile `3` a los fantasmas con `eaten === true` en `isWall`. Refactorizar `chooseByBfs` para aceptar un objetivo y reutilizarlo con Pac-Man (cazador) y con `PEN_CELL` (ojos). En `moveGhost`, si `eaten`, navegar por BFS hacia `PEN_CELL`; al llegar, pasar a `waiting` con `penFrames: 0`, `waitFrames: RESPAWN_DELAY`, `eaten: false` y `dir: 'up'`. En `update`, si Pac-Man choca con un fantasma asustado, sumar `GHOST_CHAIN` según `ghostsEaten`, marcar `eaten` y no quitar vidas; si el fantasma está comido, ignorar la colisión. En `render.js`, dibujar solo ojos cuando `eaten` sea verdadero. Prueba manual: comer varios fantasmas dentro de un modo asustado da 200/400/800/1600; los ojos cruzan la puerta, vuelven a la pen, esperan 6 s y salen de nuevo; Pac-Man puede atravesar unos ojos sin perder vida.
4. **Documentación.** En `AGENTS.md`, documentar el tile `4`, las 4 posiciones, la duración y la mecánica del modo asustado, la cadena de puntos, la inversión en celda alineada y el ciclo `eaten → waiting → leaving → free`. Prueba manual: la documentación coincide con el código.

## Criterios de aceptación

- [ ] `src/index.html` carga sin errores en la consola.
- [ ] Hay exactamente 4 power pellets visibles en `(1,3)`, `(26,3)`, `(1,23)` y `(26,23)`.
- [ ] Los power pellets se dibujan más grandes que los dots y pulsan con el frame.
- [ ] Comer un power pellet suma 50 puntos.
- [ ] Comer un power pellet inicia el modo asustado durante 480 frames (~8 s a 60 fps).
- [ ] Durante el modo asustado, los fantasmas con `pen === 'free'` se ven azules.
- [ ] En los últimos 120 frames del modo asustado, los fantasmas libres parpadean entre azul y blanco.
- [ ] Los fantasmas `waiting` y `leaving` conservan su color original.
- [ ] Los fantasmas libres invierten la dirección en su siguiente celda alineada, no a mitad de celda.
- [ ] Tras invertir, los fantasmas asustados eligen la dirección legal que maximiza la distancia Manhattan a Pac-Man.
- [ ] El `hunter` sigue avanzando 1 celda cada 11 frames y el resto 1 celda cada 12; ninguno se desalinea.
- [ ] Chocar con un fantasma asustado no quita vidas.
- [ ] El primer fantasma comido da 200 puntos; el segundo 400, el tercero 800 y el cuarto 1600.
- [ ] Un fantasma comido se dibuja solo como ojos y no hace daño a Pac-Man.
- [ ] Los ojos pueden cruzar el tile `3` de la puerta y volver a la pen.
- [ ] Los fantasmas libres no comidos siguen sin poder cruzar la puerta.
- [ ] El fantasma comido espera 360 frames en la pen antes de volver a salir.
- [ ] Comer un segundo power pellet reinicia el modo a 480 frames y la cadena a 200.
- [ ] Al perder una vida, el modo asustado y la cadena se limpian, y los 4 fantasmas vuelven a `waiting`.
- [ ] Los power pellets ya comidos siguen desaparecidos después de perder una vida.
- [ ] Al terminar el modo asustado, los fantasmas recuperan su personalidad y su comportamiento normal.
- [ ] Comer el último dot o power pellet muestra `GANASTE`.
- [ ] Al perder la tercera vida se muestra `PERDISTE`.
- [ ] El HUD sigue mostrando solo `SCORE` y `VIDAS`.
- [ ] `AGENTS.md` refleja el tile `4`, las posiciones y el ciclo del modo asustado.

## Decisiones tomadas y descartadas

- **Sí:** 4 pellets en las esquinas clásicas `(1,3)`, `(26,3)`, `(1,23)` y `(26,23)`. Reparten el efecto y sustituyen dots existentes sin agrandar el mapa.
- **No:** 2, 8 o pellets interiores. Cambian el equilibrio o se alejan del arcade sin aportar nada.
- **Sí:** tile `4` con el carácter `o`. Usa el mismo parser y la misma matriz que los dots; una sola fuente de verdad.
- **No:** un array `PELLETS` separado de `MAZE`. Duplicaría el estado y obligaría a sincronizar dos fuentes.
- **Sí:** 480 frames de modo asustado. Da margen para cruzar el mapa y comer algún fantasma sin sentirse eterno.
- **No:** 360, 600 o 240 frames. Menos margen, demasiado poder o muy poco tiempo para reaccionar.
- **Sí:** los pellets cuentan para ganar (`dotsRemaining`). Evita que la partida quede "ganada" con pellets sin comer.
- **No:** dejar los pellets como bonus opcional. El jugador podría ignorarlos y la condición de victoria quedaría ambigua.
- **Sí:** huida determinista maximizando la distancia Manhattan a Pac-Man. Encaja con `chooseToward` y no introduce azar en un juego que ya es determinista.
- **No:** giros aleatorios del arcade original. Impiden verificar el comportamiento en los criterios de aceptación.
- **Sí:** mantener las velocidades actuales (`1 / 11` y `1 / 12`). Pac-Man (`1 / 8`) sigue siendo más rápido y no se toca el núcleo de movimiento.
- **No:** bajar a `1 / 16` o `1 / 20` con un clamp de alineación. Exigiría modificar `moveGhost` y `movePacman` y añadiría riesgo de desincronización.
- **Sí:** aplicar la inversión en la siguiente celda alineada. Invertir a mitad de celda rompe `aligned` y deja al fantasma desalineado para siempre.
- **No:** inversión instantánea a mitad de celda. Es la opción clásica, pero incompatible con la acumulación fraccionaria actual.
- **Sí:** cadena 200/400/800/1600. Recompensa comer varios fantasmas seguidos y es fácil de comprobar.
- **No:** 200 fijo o una cadena más baja. Pierde el incentivo de arriesgar durante el modo asustado.
- **Sí:** los ojos vuelven a la pen y el fantasma renace. Deja claro que el fantasma no ha desaparecido y mantiene la presión del juego.
- **No:** desaparecer hasta el final del modo o hasta la siguiente vida. Deja el mapa demasiado vacío o permite limpiar el juego sin riesgo.
- **Sí:** 360 frames de espera en la pen tras ser comido. El usuario lo eligió; da tiempo a que el jugador respire tras una cadena.
- **No:** 120 frames o salida inmediata. Reincorporan al fantasma demasiado rápido.
- **Sí:** comer otro pellet reinicia el temporizador y la cadena. Es la regla más simple y evita acumular 16 s de ventaja.
- **No:** sumar tiempo o ignorar el segundo pellet. La primera opción rompe el equilibrio; la segunda frustra al jugador.
- **Sí:** azul con parpadeo blanco en los últimos 2 s. Avisa del final del efecto sin añadir HUD.
- **No:** azul fijo o solo ojos durante todo el modo. El primero no avisa del final; el segundo pierde el color clásico.
- **Sí:** solo los fantasmas `free` se asustan. Los de la pen no son alcanzables y mantienen su color.
- **No:** teñir también a los que esperan o salen. Añade ruido visual sin cambiar la jugabilidad.
- **Sí:** el pellet da 50 puntos. Es el valor clásico y se suma a los 10 de los dots.
- **No:** 10 puntos o 0. El pellet debe sentirse distinto de un dot normal.
- **Sí:** limpiar el modo asustado y la cadena al perder una vida. Evita reaparecer con fantasmas comidos o ventaja acumulada.
- **No:** conservar el modo tras morir. Regala una ventaja que el jugador no ha ganado.
- **Sí:** reutilizar la BFS con un objetivo parametrizado. Evita duplicar el algoritmo para los ojos.
- **No:** escribir una segunda BFS solo para la pen. Duplicaría código y reglas de puerta/túnel.
- **Sí:** actualizar `AGENTS.md`. Es la memoria del proyecto y hoy no menciona power pellets ni el tile `4`.

## Riesgos identificados

| Riesgo                                                                   | Mitigación                                                                                                                        |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| La inversión diferida no se siente instantánea como en el arcade.        | Se aplica como máximo en la siguiente celda; se documenta en la spec y en `AGENTS.md`.                                            |
| `chooseAway` puede oscilar en callejones sin salida.                     | Excluye el giro de 180 salvo cuando no hay otra opción, igual que `chooseToward`; el desempate es determinista.                   |
| Permitir la puerta a los ojos podría abrirla también a fantasmas libres. | `isWall` comprueba `ghost.eaten === true`, no `pen`; los criterios verifican que un fantasma libre sigue bloqueado.               |
| Un fantasma puede renacer mientras el modo asustado sigue activo.        | Aceptado: si queda tiempo, vuelve a estar azul al salir; el temporizador global manda.                                            |
| `dotsRemaining` ahora cuenta pellets pero conserva el nombre.            | Se documenta con un comentario en `createGame`; renombrarlo tocaría la condición de victoria sin beneficio funcional.             |
| La BFS se recalcula para los ojos en cada celda alineada.                | El mapa tiene 868 celdas y los ojos son como máximo 4; el coste es despreciable.                                                  |
| Los ojos y un fantasma `waiting` pueden solaparse en la pen.             | Aceptado: el juego no tiene colisión fantasma-fantasma desde la SPEC 01.                                                          |
| El parpadeo puede confundirse con el final real del modo.                | Parpadea solo en los últimos 120 frames; el temporizador se decrementa una vez por frame y vuelve a azul fijo fuera de ese tramo. |
| Cambiar `isWall` puede romper el bloqueo de Pac-Man.                     | Pac-Man sigue bloqueado por el tile `3` sin excepciones; la excepción solo aplica a fantasmas `eaten`.                            |
| El temporizador depende de la tasa de refresco.                          | Es el comportamiento actual del juego; se documenta la referencia a 60 fps y no se introduce delta time.                          |

## Lo que **no** entra en esta spec

- Sonidos, música o vibración.
- Temporizador visible, puntuación flotante o nuevos elementos de HUD.
- Niveles, dificultad progresiva, vidas extra o cambios en los dots.
- Huida aleatoria del arcade, dispersión o cambios de personalidad durante el modo asustado.
- Cambios de velocidad o clamp de alineación.
- Persistencia de partida.
- Colisiones entre fantasmas.
- Inversión instantánea a mitad de celda.
- Tests automatizados o tooling nuevo.

Cada uno de esos puntos, si llega, va en su propia spec.
