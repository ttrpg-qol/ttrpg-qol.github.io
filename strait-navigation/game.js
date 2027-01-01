import { hexNeighbors } from '../hexcrawl-grid.js';

export const SIZE = 10;
export const CELLS = Array.from({length: SIZE * SIZE}, (_, i) => i);
export const coord = id => [id % SIZE + 1, Math.floor(id / SIZE) + 1];
export const idAt = (col, row) => col >= 1 && col <= SIZE && row >= 1 && row <= SIZE ? (row - 1) * SIZE + col - 1 : null;
export const neighbors = id => hexNeighbors(...coord(id)).map(([c,r]) => idAt(c,r));
export const edgeKey = (a,b) => a < b ? a * CELLS.length + b : b * CELLS.length + a;
const pick = (items,rng) => items[Math.floor(rng() * items.length)];
function shuffled(items,rng) {
  const copy = [...items];
  for (let i=copy.length-1;i>0;i--) { const j=Math.floor(rng()*(i+1)); [copy[i],copy[j]]=[copy[j],copy[i]]; }
  return copy;
}

export function reachable(open, start, finish, allowed = () => true) {
  if (!allowed(start) || !allowed(finish)) return false;
  const seen = new Set([start]), queue=[start];
  for (let i=0;i<queue.length;i++) {
    const cell=queue[i];
    if (cell===finish) return true;
    for (const next of neighbors(cell)) if (next!==null && allowed(next) && !seen.has(next) && open.has(edgeKey(cell,next))) {
      seen.add(next); queue.push(next);
    }
  }
  return false;
}

// Any path using fewer than three rows or columns must lie in an adjacent
// two-row or two-column strip, since each hex step changes either coordinate by at most one.
export function validMaze(open,start,finish) {
  if (!reachable(open,start,finish)) return false;
  for (const axis of [0,1]) for (let low=1;low<SIZE;low++) {
    if (reachable(open,start,finish,id => {const n=coord(id)[axis]; return n>=low && n<=low+1;})) return false;
  }
  return true;
}

function tree(rng,start) {
  const open=new Set(), visited=new Set([start]), stack=[start];
  while(stack.length) {
    const current=stack.at(-1), options=neighbors(current).filter(n=>n!==null&&!visited.has(n));
    if (!options.length) {stack.pop(); continue;}
    const next=pick(options,rng);
    open.add(edgeKey(current,next)); visited.add(next); stack.push(next);
  }
  return open;
}

function snake(horizontal) {
  const path=[];
  for(let outer=1;outer<=SIZE;outer++) for(let i=1;i<=SIZE;i++) {
    const inner=outer%2 ? i : SIZE+1-i;
    path.push(horizontal?idAt(outer,inner):idAt(inner,outer));
  }
  return new Set(path.slice(1).map((id,i)=>edgeKey(path[i],id)));
}

export function generateMaze(rng=Math.random) {
  const side=Math.floor(rng()*4);
  const a=1+Math.floor(rng()*SIZE), b=1+Math.floor(rng()*SIZE);
  const horizontal=side<2;
  const start=horizontal?idAt(side===0?1:SIZE,a):idAt(a,side===2?1:SIZE);
  const finish=horizontal?idAt(side===0?SIZE:1,b):idAt(b,side===2?SIZE:1);
  let open;
  for(let attempt=0;attempt<80;attempt++) {
    open=tree(rng,start);
    if(validMaze(open,start,finish)) break;
  }
  if(!validMaze(open,start,finish)) open=snake(horizontal);
  const allEdges=CELLS.flatMap(id=>neighbors(id).filter(n=>n!==null&&n>id).map(n=>edgeKey(id,n)));
  // Open additional walls until at least half the map contains genuine
  // junctions (3+ passages), rather than merely two-sided corridors.
  // Keep the all-routes constraint intact after every added passage.
  const degrees=CELLS.map(id=>neighbors(id).filter(n=>n!==null&&open.has(edgeKey(id,n))).length);
  let junctions=degrees.filter(n=>n>=3).length;
  let connectedTwice=degrees.filter(n=>n>=2).length;
  for(const key of shuffled(allEdges,rng)) {
    if(junctions>=CELLS.length/2 && connectedTwice>=CELLS.length*.8) break;
    if(open.has(key)) continue;
    const a=Math.floor(key/CELLS.length), b=key%CELLS.length;
    open.add(key);
    if(!validMaze(open,start,finish)) {open.delete(key);continue;}
    for(const id of [a,b]) {
      degrees[id]++;
      if(degrees[id]===2) connectedTwice++;
      if(degrees[id]===3) junctions++;
    }
  }
  return {start,finish,open,side};
}

export function visibleWithin(origin,range) {
  const seen=new Set([origin]), queue=[origin];
  for(let step=0;step<range;step++) {
    const count=queue.length;
    for(let i=0;i<count;i++) for(const n of neighbors(queue.shift())) if(n!==null&&!seen.has(n)) {seen.add(n);queue.push(n);}
  }
  return seen;
}

export function hexDistance(a,b) {
  function axial(id) {
    const [col,row]=coord(id), q=col-1;
    return [q,row-1-(q-(q&1))/2];
  }
  const [aq,ar]=axial(a),[bq,br]=axial(b),dq=aq-bq,dr=ar-br;
  return Math.max(Math.abs(dq),Math.abs(dr),Math.abs(dq+dr));
}

function pathDistances(open,origin) {
  const distances=new Map([[origin,0]]),queue=[origin];
  for(let i=0;i<queue.length;i++) for(const n of neighbors(queue[i])) {
    if(n===null||distances.has(n)||!open.has(edgeKey(queue[i],n))) continue;
    distances.set(n,distances.get(queue[i])+1);queue.push(n);
  }
  return distances;
}
export function restMonsterCandidates(state,eligible) {
  const fromShip=pathDistances(state.open,state.position),fromExit=pathDistances(state.open,state.finish);
  const journey=fromShip.get(state.finish);
  const onRoute=eligible.filter(id=>id!==state.finish&&journey!==undefined&&fromShip.has(id)&&fromExit.has(id)&&fromShip.get(id)+fromExit.get(id)===journey);
  if(onRoute.length) return onRoute;
  // Close to the exit, a five-hex separation may rule out every tile
  // on a direct route. Keep the safe distance and favor the exit side.
  const reachable=eligible.filter(id=>fromExit.has(id)&&fromShip.has(id));
  const options=reachable.length?reachable:eligible;
  const distance=id=>reachable.length?fromExit.get(id):hexDistance(id,state.finish);
  const best=Math.min(...options.map(distance));
  return options.filter(id=>distance(id)===best);
}
function spawnMonster(state,rng,afterRest=false) {
  const previous=state.monster?.position??state.lastMonsterPosition;
  const candidates=CELLS.filter(id=>id!==previous&&hexDistance(id,state.position)>=5);
  state.monster={position:pick(afterRest?restMonsterCandidates(state,candidates):candidates,rng),pursuing:false};
}

export function monsterVisible(state,dm=false) {
  if(!state.monster) return false;
  const id=state.monster.position,distance=hexDistance(state.position,id);
  return dm || distance===0 || (distance===1&&state.open.has(edgeKey(state.position,id))) ||
    (state.lookout&&distance<=2);
}

function spawnEnemyShip(state,ship,rng,afterRest=false) {
  const previous=ship.position??ship.lastPosition;
  const candidates=CELLS.filter(id=>id!==previous&&hexDistance(id,state.position)>=5);
  ship.position=pick(afterRest?restMonsterCandidates(state,candidates):candidates,rng);
  ship.pursuing=false;
}
export function addEnemyShip(state,rng=Math.random) {
  if(state.finished||state.enemyShips.length) return null;
  const ship={position:null,lastPosition:null,pursuing:false};
  spawnEnemyShip(state,ship,rng);
  state.enemyShips.push(ship);
  return ship;
}
export function enemyShipVisible(state,ship,dm=false) {
  if(ship.position===null) return false;
  const target=ship.position, distance=hexDistance(state.position,target);
  if(dm||distance===0) return true;
  if(distance===1) return state.open.has(edgeKey(state.position,target));
  if(!state.lookout||distance!==2) return false;
  // Unlike the monster, a ship needs an unobstructed passage within
  // the lookout range. A longer route around walls does not count.
  return neighbors(state.position).some(mid=>mid!==null&&
    state.open.has(edgeKey(state.position,mid))&&neighbors(mid).includes(target)&&state.open.has(edgeKey(mid,target)));
}

// Search from the ship over open edges. The parent of the monster's tile
// is the next step on a shortest navigable path toward the ship.
export function pursuitStep(open,from,to) {
  if(from===to) return from;
  const queue=[to],parent=new Map([[to,null]]);
  for(let i=0;i<queue.length;i++) {
    for(const n of neighbors(queue[i])) {
      if(n===null||parent.has(n)||!open.has(edgeKey(queue[i],n))) continue;
      parent.set(n,queue[i]);
      if(n===from) return queue[i];
      queue.push(n);
    }
  }
  return from;
}

function attack(state,rng) {
  state.lastAttack={target:rng()<.5?'ship':'crew',move:state.moves};
  state.events.push({type:"attack",target:state.lastAttack.target});
  state.lastMonsterPosition=state.monster.position;
  state.monster=null;
}
function advancePursuer(state,enemy,previousPosition) {
  if(enemy.position===state.position) return true;
  if(hexDistance(previousPosition,enemy.position)<=2 || hexDistance(state.position,enemy.position)<=2) enemy.pursuing=true;
  if(enemy.pursuing&&state.ticks>state.tackUntil) enemy.position=pursuitStep(state.open,enemy.position,state.position);
  return enemy.position===state.position;
}
function updateMonster(state,previousPosition,newDay,rng) {
  if(!state.monster) {
    if(newDay) spawnMonster(state,rng);
    return;
  }
  if(advancePursuer(state,state.monster,previousPosition)) attack(state,rng);
}
function updateEnemyShips(state,previousPosition,newDay,rng) {
  for(const ship of state.enemyShips) {
    if(ship.position===null) {
      if(newDay) spawnEnemyShip(state,ship,rng);
      continue;
    }
    if(advancePursuer(state,ship,previousPosition)) {
      const target=rng()<.5?'ship':'crew';
      state.events.push({type:'enemy-ship-attack',target});
      ship.lastPosition=ship.position;
      ship.position=null;
      ship.pursuing=false;
    }
  }
}

function reveal(state,range) {
  for(const id of visibleWithin(state.position,range)) state.seen.add(id);
}
export function generateWindSchedule(rng=Math.random) {
  const dayCount=Math.floor(rng()*3), nightCount=Math.floor(rng()*2);
  return new Set([...shuffled([0,1,2,3],rng).slice(0,dayCount),...shuffled([4,5,6,7],rng).slice(0,nightCount)]);
}
const rolls=['disadvantage','regular','advantage'];
export const DIFFICULTY_BY_PHASE=['Hard','Regular','Regular','Hard','Harder','Harder','Harder','Harder'];
function improveRoll(base,steps) {
  return rolls[Math.min(2,rolls.indexOf(base)+steps)];
}
function windEvent(state) {
  if(state.windSchedule.delete(state.time)) state.events.push({type:'wind',advantage:improveRoll('disadvantage',(state.ticks<=state.windsUntil?2:0)+(state.ticks<=state.rigUntil?1:0))});
}
export function narrowVisible(state,id,dm=false) {
  return state.narrow.has(id)&&(dm||(state.seen.has(id)&&state.knownNarrow.has(id)));
}
function discoverNarrow(state,id) {
  if(state.narrow.has(id)) state.knownNarrow.add(id);
}
export function canRest(state) {
  return !state.finished&&state.moves-state.lastRestMove>=4;
}
export const DAMAGEABLE_CHECKS=['wheel','rig','lookout','winds','plot','tack'];
export function toggleCheckDamage(state,id) {
  if(state.finished||!DAMAGEABLE_CHECKS.includes(id)) return false;
  if(state.damagedChecks.has(id)) state.damagedChecks.delete(id);
  else state.damagedChecks.add(id);
  return true;
}
export function manWheel(state) {
  if(state.finished) return false;
  state.wheelUntil=state.ticks+2;
  windEvent(state);
  return true;
}
export function readWinds(state) {
  if(state.finished) return false;
  state.windsUntil=state.ticks+4;
  windEvent(state);
  return true;
}
export function plotNavigation(state) {
  if(state.finished) return false;
  state.plotUntil=state.ticks+4;
  windEvent(state);
  return true;
}
export function rigLines(state) {
  if(state.finished) return false;
  state.rigUntil=state.ticks+4;
  windEvent(state);
  return true;
}
export function tackWind(state) {
  if(state.finished) return false;
  state.tackUntil=state.ticks+1;
  windEvent(state);
  return true;
}
function forgetDistant(state) {
  for(const id of state.seen) if(hexDistance(id,state.position)>=4) {
    state.seen.delete(id);
    state.knownNarrow.delete(id);
  }
}
export function newGame(rng=Math.random) {
  const maze=generateMaze(rng);
  const state={...maze,position:maze.start,visited:new Set([maze.start]),seen:new Set(),time:0,moves:0,ticks:0,rests:0,lookout:false,finished:false,monster:null,lastAttack:null,lastMonsterPosition:null,lastRestMove:0,
    narrow:new Set(shuffled(CELLS.filter(id=>id!==maze.start),rng).slice(0,CELLS.length*.2)),knownNarrow:new Set(),
    wheelUntil:-1,windsUntil:-1,plotUntil:-1,rigUntil:-1,tackUntil:-1,windSchedule:generateWindSchedule(rng),events:[],enemyShips:[],damagedChecks:new Set()};
  reveal(state,1);
  spawnMonster(state,rng);
  return state;
}
function beginTick(state) {
  state.events=[];
  // An unplayed sunrise wind must wait for an action. If the first
  // action advances time, defer it to an unused daytime slot.
  if(state.ticks===0&&state.windSchedule.delete(0)) {
    state.windSchedule.add([1,2,3].find(phase=>!state.windSchedule.has(phase)));
  }
  state.ticks++; state.time=(state.time+1)%8;
}
function finishTick(state,previousPosition,rng) {
  updateMonster(state,previousPosition,state.time===0,rng);
  updateEnemyShips(state,previousPosition,state.time===0,rng);
  if(state.time===0) state.windSchedule=generateWindSchedule(rng);
  windEvent(state);
}
export function move(state,target,rng=Math.random) {
  if(state.finished || target===null || !neighbors(state.position).includes(target)) return 'not-adjacent';
  if(!state.open.has(edgeKey(state.position,target))) return 'blocked';
  beginTick(state);
  const previousPosition=state.position;
  state.position=target; state.moves++;
  state.visited.add(target); state.lookout=false; forgetDistant(state); reveal(state,1);
  discoverNarrow(state,target);
  if(state.narrow.has(target)) {
    if(state.ticks<=state.wheelUntil) state.events.push({type:'narrow-success'});
    else state.events.push({type:'narrow',advantage:improveRoll('disadvantage',state.ticks<=state.plotUntil?1:0)});
  }
  finishTick(state,previousPosition,rng);
  state.finished=target===state.finish;
  return state.finished?'finished':'moved';
}
export function waitTurn(state,rng=Math.random) {
  if(state.finished) return false;
  beginTick(state);
  finishTick(state,state.position,rng);
  return true;
}
export function lookout(state) {
  if(state.finished||state.lookout) return false;
  state.lookout=true; reveal(state,2);
  for(const id of visibleWithin(state.position,2)) discoverNarrow(state,id);
  windEvent(state);
  return true;
}
export function rest(state,rng=Math.random) {
  if(!canRest(state)) return false;
  state.time=0; state.rests++; state.lastRestMove=state.moves;
  state.wheelUntil=-1; state.windsUntil=-1; state.plotUntil=-1; state.rigUntil=-1; state.tackUntil=-1;
  state.events=[]; state.windSchedule=generateWindSchedule(rng);
  spawnMonster(state,rng,true);
  for(const ship of state.enemyShips) spawnEnemyShip(state,ship,rng,true);
  windEvent(state);
  return true;
}
