// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 1 / 12;  // 1/12 celda/frame -> alinea cada 12 frames
const HUNTER_SPEED = 1 / 11; // 1/11 celda/frame -> alinea cada 11 frames
const CLYDE_SHY_DISTANCE = 8; // celdas
const CLYDE_CORNER = { x: 1, y: 29 };
const DIR_PRIORITY = [ 'up', 'left', 'down', 'right' ];

const POWER_FRAMES = 480;       // 8 s a 60 fps
const POWER_PELLET_SCORE = 50;
const GHOST_CHAIN = [ 200, 400, 800, 1600 ];
const RESPAWN_DELAY = 360;         // 6 s en la pen tras ser comido
const PEN_CELL = { x: 13, y: 14 }; // celda destino de los ojos

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  // dotsRemaining cuenta dots (2) y power pellets (4).
  for ( const row of grid ) for ( const v of row ) if ( v === 2 || v === 4 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    powerFrames: 0,
    ghostsEaten: 0,
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: g.kind === 'hunter' ? HUNTER_SPEED : GHOST_SPEED,
      kind: g.kind,
      color: g.color,
      releaseDelay: g.releaseDelay,
      penFrames: 0,
      pen: 'waiting',
      waitFrames: g.releaseDelay,
      eaten: false,
      reversePending: false,
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado por pared (1); la puerta (3) solo estorba si ya salio
function isWall( grid, x, y, actor, ghost ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 ) {
    if ( actor === 'pacman' ) return true;
    if ( ghost && ghost.eaten ) return false; // los ojos vuelven a la pen
    if ( ghost && ghost.pen === 'free' ) return true;
  }
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor, ghost ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor, ghost );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Comer power pellet: activa o reinicia el modo asustado.
    else if ( grid[ p.y ][ p.x ] === 4 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += POWER_PELLET_SCORE;
      game.dotsRemaining--;
      game.powerFrames = POWER_FRAMES;
      game.ghostsEaten = 0;
      game.ghosts.forEach( ( g ) => {
        if ( g.pen === 'free' && !g.eaten ) g.reversePending = true;
      } );
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

function manhattan( a, b ) {
  return Math.abs( a.x - b.x ) + Math.abs( a.y - b.y );
}

// Elige la direccion legal que mas acerque (Manhattan) al objetivo.
// El desempate sigue DIR_PRIORITY: up, left, down, right.
function chooseToward( game, g, target ) {
  const grid = game.grid;
  const options = DIR_PRIORITY.filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost', g )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ OPPOSITE[ g.dir ] ];

  let best = choices[ 0 ];
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    const dist = manhattan( { x: g.x + d.x, y: g.y + d.y }, target );
    if ( dist < bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  g.dir = best;
}

// Elige la direccion legal que mas aleje (Manhattan) de Pac-Man.
// Mismo desempate que chooseToward: up, left, down, right.
function chooseAway( game, g ) {
  const grid = game.grid;
  const px = Math.round( game.pacman.x );
  const py = Math.round( game.pacman.y );
  const options = DIR_PRIORITY.filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost', g )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ OPPOSITE[ g.dir ] ];

  let best = choices[ 0 ];
  let bestDist = -Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    const dist = manhattan( { x: g.x + d.x, y: g.y + d.y }, { x: px, y: py } );
    if ( dist > bestDist ) {
      bestDist = dist;
      best = dir;
    }
  }
  g.dir = best;
}

function targetFor( game, g ) {
  const p = game.pacman;
  const px = Math.round( p.x );
  const py = Math.round( p.y );
  const d = DIRS[ p.dir ] || { x: 0, y: 0 };

  if ( g.kind === 'ambusher' ) {
    return { x: px + d.x * 4, y: py + d.y * 4 };
  }

  if ( g.kind === 'flanker' ) {
    const hunter = game.ghosts.find( ( other ) => other.kind === 'hunter' );
    const ax = px + d.x * 2;
    const ay = py + d.y * 2;
    const hx = hunter ? Math.round( hunter.x ) : px;
    const hy = hunter ? Math.round( hunter.y ) : py;
    return { x: 2 * ax - hx, y: 2 * ay - hy };
  }

  // wanderer: persigue de lejos y se retira a la esquina cuando esta cerca.
  const near = manhattan( { x: Math.round( g.x ), y: Math.round( g.y ) }, { x: px, y: py } )
    <= CLYDE_SHY_DISTANCE;
  return near ? CLYDE_CORNER : { x: px, y: py };
}

function decideGhost( game, g ) {
  if ( g.eaten ) {
    chooseByBfs( game, g, PEN_CELL );
    return;
  }
  if ( game.powerFrames > 0 ) {
    chooseAway( game, g );
    return;
  }
  if ( g.kind === 'hunter' ) {
    const px = Math.round( game.pacman.x );
    const py = Math.round( game.pacman.y );
    chooseByBfs( game, g, { x: px, y: py } );
    return;
  }
  chooseToward( game, g, targetFor( game, g ) );
}

// Distancias minimas desde start a cada celda, con las mismas reglas de
// puerta y tunel que usa el movimiento del fantasma.
function bfsDistances( grid, start, ghost ) {
  const H = grid.length;
  const W = grid[ 0 ].length;
  const dist = grid.map( ( row ) => row.map( () => Infinity ) );
  dist[ start.y ][ start.x ] = 0;
  const queue = [ { x: start.x, y: start.y } ];

  for ( let head = 0; head < queue.length; head++ ) {
    const cur = queue[ head ];
    const base = dist[ cur.y ][ cur.x ];
    for ( const dir of Object.keys( DIRS ) ) {
      const step = DIRS[ dir ];
      let nx = cur.x + step.x;
      let ny = cur.y + step.y;
      // Tunel: envolver la x al otro lado de la fila 14.
      if ( ny === TUNNEL_ROW && ( nx < 0 || nx >= W ) ) {
        nx = ( nx + W ) % W;
      }
      if ( nx < 0 || nx >= W || ny < 0 || ny >= H ) continue;
      if ( isWall( grid, nx, ny, 'ghost', ghost ) ) continue;
      if ( dist[ ny ][ nx ] !== Infinity ) continue;
      dist[ ny ][ nx ] = base + 1;
      queue.push( { x: nx, y: ny } );
    }
  }
  return dist;
}

function chooseByBfs( game, g, target ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;
  const dist = bfsDistances( grid, target, g );

  const options = DIR_PRIORITY.filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost', g )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ OPPOSITE[ g.dir ] ];

  let best = null;
  let bestDist = Infinity;
  for ( const dir of choices ) {
    const d = DIRS[ dir ];
    let nx = Math.round( g.x ) + d.x;
    const ny = Math.round( g.y ) + d.y;
    if ( ny === TUNNEL_ROW ) nx = ( nx + width ) % width;
    const nd = dist[ ny ] ? dist[ ny ][ nx ] : Infinity;
    if ( nd < bestDist ) {
      bestDist = nd;
      best = dir;
    }
  }

  if ( best !== null && bestDist !== Infinity ) {
    g.dir = best;
  } else {
    chooseToward( game, g, target );
  }
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  // Espera en la pen hasta que le toca salir.
  if ( g.pen === 'waiting' ) {
    g.penFrames++;
    if ( g.penFrames < g.waitFrames ) return;
    g.pen = 'leaving';
  }

  // Sale en linea recta hacia arriba hasta quedar fuera de la pen.
  if ( g.pen === 'leaving' ) {
    g.y -= g.speed;
    if ( g.y <= 11 ) {
      g.y = Math.round( g.y );
      g.pen = 'free';
    }
    return;
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    // Los ojos llegan a la pen: reaparecen tras RESPAWN_DELAY.
    if ( g.eaten && g.x === PEN_CELL.x && g.y === PEN_CELL.y ) {
      g.pen = 'waiting';
      g.penFrames = 0;
      g.waitFrames = RESPAWN_DELAY;
      g.eaten = false;
      g.dir = 'up';
      return;
    }
    if ( g.reversePending ) {
      // Invertir solo aqui para no romper aligned a mitad de celda.
      g.reversePending = false;
      const back = OPPOSITE[ g.dir ];
      if ( canMove( grid, g.x, g.y, back, 'ghost', g ) ) g.dir = back;
    } else {
      decideGhost( game, g );
    }
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost', g ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.powerFrames = 0;
  game.ghostsEaten = 0;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
    g.penFrames = 0;
    g.pen = 'waiting';
    g.waitFrames = GHOST_STARTS[ i ].releaseDelay;
    g.eaten = false;
    g.reversePending = false;
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( const g of game.ghosts ) {
    if ( g.eaten ) continue;
    if ( !collides( game.pacman, g ) ) continue;
    if ( game.powerFrames > 0 && g.pen === 'free' ) {
      const points = GHOST_CHAIN[ Math.min( game.ghostsEaten, GHOST_CHAIN.length - 1 ) ];
      game.score += points;
      game.ghostsEaten++;
      g.eaten = true;
      g.reversePending = false;
      continue;
    }
    game.lives--;
    if ( game.lives <= 0 ) {
      game.state = 'lost';
      return;
    }
    resetPositions( game );
    break;
  }

  if ( game.powerFrames > 0 ) {
    game.powerFrames--;
    if ( game.powerFrames === 0 ) game.ghostsEaten = 0;
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
