# AGENTS.md

Juego Pac-Man estático (HTML + CSS + Vanilla JS). No hay `package.json`, npm,
build, tests ni linter. Repo de curso sobre Spec Driven Development.

## Ejecutar / verificar

- Abrir `src/index.html` directamente en el navegador (o servirlo con un
  servidor estático). No hay paso de build.
- Verificación es manual: abrir la página y revisar la consola por errores.
  No inventes `npm test`/`npm run` ni añadas tooling sin que se pida.

## Skills

- Skill local del repo: `.agents/skills/spec/SKILL.md` (método spec-driven),
  fijada en `skills-lock.json` (`source: Klerith/fernando-skills`).
- Invócala al **empezar una feature grande, antes de escribir código**. Tiene
  `disable-model-invocation: true`, así que se lanza explícitamente (`/spec`),
  no se autodispara.
- Genera specs en `specs/NN-slug.md` y siembra `specs/.spec-config.yml`.
  Durante la fase de spec no se escribe código: solo el `.md` final.
- Al añadir o actualizar skills, mantén `skills-lock.json` coherente con el
  contenido de `.agents/skills/`.

## Wiring entre archivos (crítico)

- Los scripts son clásicos (NO módulos), cargados en este orden en
  `index.html`: `maze.js` → `game.js` → `render.js` → `main.js`. El orden
  importa por el intercambio de globals.
- La comunicación entre archivos es por globals (`window.*`): `MAZE`,
  `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS` (maze.js), `createGame`,
  `update`, `DIRS` (game.js), `draw` (render.js). Si algo nuevo debe verse
  desde otro archivo, expórtalo con `window.X` o respeta el orden de carga.
- `game.js` y `render.js` consumen globals de otros archivos; no los pases a
  `import`/`export` salvo que se migre todo el proyecto a módulos.

## Mapa / geometría

- `MAZE_STR` en `maze.js`: 31 filas × 28 chars. Tiles: `#`=1 pared, `.`=2 dot,
  ` `=0 vacío transitable, `-`=3 puerta de la pen, `o`=4 power pellet.
- Coordenadas de celda `(x,y)` con origen arriba-izquierda.
- `MAZE` es la matriz prístina: NUNCA mutarla. `createGame()` copia fila por
  fila a `game.grid`; comer dots o pellets solo modifica `game.grid`.
- Datos clave: `PACMAN_START { x:13, y:23 }`, `TUNNEL_ROW 14` (wrap lateral),
  puerta de la pen en fila 12 cols 13-14, `PEN_CELL { x:13, y:14 }` (destino
  de los ojos). `GHOST_STARTS` fija `kind`, `color` y `releaseDelay` de cada
  fantasma.
- Power pellets en `(1,3)`, `(26,3)`, `(1,23)` y `(26,23)`. `dotsRemaining`
  cuenta tiles `2` y `4`, así que comerlos también es necesario para ganar.

## Movimiento / render

- Movimiento por rejilla: los actores se alinean a celdas enteras antes de
  decidir giros y colisiones (`aligned`, tolerancia 1e-3). Velocidades
  fraccionarias: Pac-Man 0.125 (1 celda/8 frames), fantasmas `1/12`
  (1 celda/12 frames) y cazador `1/11` (1 celda/11 frames). Mantén
  velocidades compatibles con esa alineación o el movimiento se desincroniza.
- El modo asustado no cambia velocidades. La inversión de dirección se aplica
  solo en la siguiente celda alineada; invertir a mitad de celda rompe
  `aligned` y deja al fantasma desincronizado.
- `TILE = 20` en `render.js`. El canvas es 560×620 = 28×20 × 31×20, valor
  hardcodeado en `index.html` (`width`/`height`) y en `#game-wrap` de
  `style.css`. Si cambias `TILE` o el tamaño del mapa, actualiza esos tres
  sitios.

## Fantasmas / comportamiento

- Cuatro personalidades en `game.js` según `kind`: `hunter` (BFS a Pac-Man),
  `ambusher` (4 celdas por delante), `flanker`
  (`2 × (Pac-Man + 2 delante) − hunter`) y `wanderer` (persigue a más de 8
  celdas; si no, se retira a la esquina `(1,29)`).
- El `hunter` y los ojos de un fantasma comido usan `bfsDistances`; el resto
  usa `chooseToward` (Manhattan). La BFS respeta la puerta y el túnel. El
  desempate de direcciones es `DIR_PRIORITY = up → left → down → right`.
- Ciclo de la pen: `waiting` (inmóvil, suma `penFrames` hasta `waitFrames`),
  `leaving` (sube recto hasta `y <= 11`) y `free` (IA normal). `waitFrames`
  vale el `releaseDelay` original o `RESPAWN_DELAY = 360` tras ser comido.
  Los retardos normales son 120/360/600/840 frames (2/6/10/14 s a 60 fps).
- Estado `eaten`: los ojos vuelven a `PEN_CELL { x:13, y:14 }` y al llegar
  pasan a `waiting` con 360 frames de espera.
- Sin reentrada: el tile `3` es muro para fantasmas `free` no comidos. Solo
  los ojos (`eaten`) pueden cruzar la puerta.
- `resetPositions` devuelve a los 4 a `waiting` con `penFrames: 0`, limpia
  `powerFrames`, `ghostsEaten`, `eaten` y `reversePending`.
- `render.js` balancea visualmente a los `waiting`; el offset no altera `g.x`
  ni `g.y`. Los pellets se dibujan grandes y pulsantes; los asustados en azul
  (parpadeo blanco en los últimos 120 frames); los comidos, solo ojos.

## Power pellets / modo asustado

- Comer un tile `4` da 50 puntos y activa `powerFrames = 480` (~8 s a 60 fps).
- Solo los fantasmas `free` y no comidos se asustan: se dibujan azules y
  parpadean entre azul y blanco en los últimos 120 frames.
- Los asustados invierten en la siguiente celda alineada y después usan
  `chooseAway`, que maximiza la distancia Manhattan respecto a Pac-Man.
- Comer un fantasma asustado da 200/400/800/1600 según `ghostsEaten`. El
  fantasma pasa a `eaten`: se dibujan solo ojos y no hace daño a Pac-Man.
- Los ojos usan BFS a `PEN_CELL`, pueden cruzar la puerta, esperan
  `RESPAWN_DELAY = 360` frames en la pen y vuelven a salir.
- Otro pellet reinicia `powerFrames` y la cadena de puntos. Perder una vida
  limpia `powerFrames`, `ghostsEaten` y devuelve a los 4 a `waiting`.
- Los pellets ya comidos no reaparecen al morir; `game.grid` persiste igual
  que con los dots.
