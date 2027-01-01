import {test} from 'node:test';
import assert from 'node:assert/strict';
import {waitTurn,toggleCheckDamage,DAMAGEABLE_CHECKS} from './strait-navigation/game.js';
import {hexCenter,hexPoints} from './hexcrawl-grid.js';
import {SIZE,CELLS,coord,idAt,neighbors,edgeKey,generateMaze,validMaze,reachable,visibleWithin,hexDistance,pursuitStep,monsterVisible,addEnemyShip,enemyShipVisible,newGame,move,lookout,rest,narrowVisible,canRest,manWheel,readWinds,generateWindSchedule,plotNavigation,rigLines,tackWind,DIFFICULTY_BY_PHASE,restMonsterCandidates} from './strait-navigation/game.js';

function random(seed) {return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};}
function route(game) {
  const q=[game.start],prev=new Map([[game.start,null]]);
  for(let i=0;i<q.length;i++) {
    const id=q[i];if(id===game.finish)break;
    for(const n of neighbors(id))if(n!==null&&!prev.has(n)&&game.open.has(edgeKey(id,n))){q.push(n);prev.set(n,id);}
  }
  const path=[];for(let n=game.finish;n!==null;n=prev.get(n))path.unshift(n);
  return path;
}
test('hex neighbor edges agree exactly with the existing hexcrawl geometry',()=>{
  for(const id of CELLS) {
    const pts=hexPoints(...hexCenter(...coord(id)));
    neighbors(id).forEach((n,edge)=>{
      if(n===null)return;
      const opposite=neighbors(n).indexOf(id);
      assert.equal(opposite,(edge+3)%6);
      const npts=hexPoints(...hexCenter(...coord(n)));
      assert.deepEqual(pts[edge],npts[(opposite+1)%6]);
      assert.deepEqual(pts[(edge+1)%6],npts[opposite]);
    });
  }
});
test('500 generated mazes are connected, random, opposite-sided and require at least three rows and columns on ALL routes',()=>{
  const rng=random(12345), starts=new Set(), finishes=new Set(), signatures=new Set();
  for(let i=0;i<500;i++){
    const maze=generateMaze(rng),{start,finish,open,side}=maze;
    const axis=side<2?0:1;
    assert.equal(Math.abs(coord(start)[axis]-coord(finish)[axis]),SIZE-1);
    assert.ok(validMaze(open,start,finish));
    assert.ok(CELLS.every(id=>reachable(open,start,id)));
    assert.ok(open.size>=CELLS.length-1);
    const degrees=CELLS.map(id=>neighbors(id).filter(n=>n!==null&&open.has(edgeKey(id,n))).length);
    assert.ok(degrees.filter(n=>n>=2).length>=50);
    assert.ok(degrees.filter(n=>n>=3).length>=50);
    starts.add(start);finishes.add(finish);signatures.add([...open].sort().join(','));
  }
  assert.equal(starts.size,36);assert.equal(finishes.size,36);assert.equal(signatures.size,500);
});
test('lookout reveals radius 2 without time advancement, cannot stack, and retains discovered hexes',()=>{
  const game=newGame(random(42));
  assert.deepEqual(game.seen,visibleWithin(game.start,1));
  assert.equal(lookout(game),true);assert.equal(lookout(game),false);
  assert.deepEqual(game.seen,visibleWithin(game.start,2));
  assert.equal(game.time,0);
  const known=[...game.seen],next=route(game)[1];
  assert.equal(move(game,next),'moved');
  assert.equal(game.lookout,false);assert.equal(game.time,1);
  assert.ok(known.every(id=>game.seen.has(id)));
});
test('walls and nonadjacent hexes prevent movement without advancing time',()=>{
  const game=newGame(random(4)),far=CELLS.find(id=>id!==game.start&&!neighbors(game.start).includes(id));
  assert.equal(move(game,far),'not-adjacent');
  const next=route(game)[1];game.open.delete(edgeKey(game.start,next));
  assert.equal(move(game,next),'blocked');assert.equal(game.time,0);assert.equal(game.position,game.start);
});
test('dial cycles, rest resets it, and reaching exit ends the level',()=>{
  const game=newGame(random(9)),path=route(game);
  for(let i=0;i<4;i++){move(game,path[1]);move(game,path[0]);}
  assert.equal(game.time,0);
  move(game,path[1]);assert.equal(game.time,1);
  rest(game);assert.equal(game.time,0);assert.equal(game.rests,1);
  for(const id of path.slice(2))move(game,id);
  assert.equal(game.finished,true);assert.equal(game.position,game.finish);
  assert.equal(move(game,path.at(-2)),'not-adjacent');assert.equal(rest(game),false);assert.equal(lookout(game),false);
});


test('geometric distance agrees with hex-radius exploration and initial monsters always spawn far away',()=>{
  for(const origin of CELLS) for(let radius=0;radius<=5;radius++) {
    const expected=CELLS.filter(id=>hexDistance(origin,id)<=radius);
    assert.deepEqual([...visibleWithin(origin,radius)].sort((a,b)=>a-b),expected);
  }
  const rng=random(803);
  for(let i=0;i<100;i++){
    const game=newGame(rng);
    assert.ok(hexDistance(game.position,game.monster.position)>=5);
    assert.equal(game.monster.pursuing,false);
    assert.equal(monsterVisible(game),false);
    assert.equal(monsterVisible(game,true),true);
  }
});

test('monster visibility depends on open adjacency, lookout and DM mode, not old exploration',()=>{
  const game=newGame(random(56)),a=idAt(5,5),b=idAt(5,6),c=idAt(5,7),d=idAt(5,8);
  game.position=a;game.monster={position:b,pursuing:false};game.seen=new Set(CELLS);game.open=new Set();
  assert.equal(monsterVisible(game),false);
  game.open.add(edgeKey(a,b));assert.equal(monsterVisible(game),true);
  game.open.clear();assert.equal(monsterVisible(game,true),true);assert.equal(monsterVisible(game),false);
  game.lookout=true;assert.equal(monsterVisible(game),true);
  game.monster.position=c;assert.equal(monsterVisible(game),true);
  game.lookout=false;assert.equal(monsterVisible(game),false);
  game.monster.position=d;game.lookout=true;assert.equal(monsterVisible(game),false);
  game.monster.position=a;game.lookout=false;assert.equal(monsterVisible(game),true);
  game.monster=null;assert.equal(monsterVisible(game,true),false);
});
function scenario() {
  const game=newGame(random(45));
  game.position=idAt(5,4);game.finish=idAt(10,10);game.open=new Set();
  game.time=0;game.moves=0;game.lastAttack=null;
  return game;
}
function connect(game,...path) {for(let i=1;i<path.length;i++)game.open.add(edgeKey(path[i-1],path[i]));}

test('monster triggers at range two despite walls, routes around them, and keeps pursuing outside that range',()=>{
  const game=scenario();
  const a=game.position,b=idAt(5,5),c=idAt(5,6),d=idAt(6,5),e=idAt(7,5),f=idAt(6,4);
  game.monster={position:c,pursuing:false};
  connect(game,a,b);connect(game,c,d,e);connect(game,e,f,b);
  assert.equal(hexDistance(a,c),2);
  assert.equal(pursuitStep(game.open,c,b),d);
  move(game,b);
  assert.equal(game.monster.pursuing,true);
  assert.equal(game.monster.position,d);
  assert.equal(game.lastAttack,null);
  move(game,a);
  assert.equal(game.monster.position,e);
  assert.equal(game.monster.pursuing,true);
  // A pursuer still moves when the boat is more than two hexes away.
  const h=scenario(), far=idAt(5,9), next=idAt(5,8);
  h.monster={position:far,pursuing:true};connect(h,h.position,b,c,idAt(5,7),next,far);
  move(h,b);
  assert.equal(h.monster.position,next);
});

test('unprovoked monster waits; blocked clicks and lookout never cause a monster turn',()=>{
  const game=scenario(),b=idAt(5,5),far=idAt(5,10);
  game.monster={position:far,pursuing:false};connect(game,game.position,b);
  lookout(game);assert.equal(game.monster.position,far);
  assert.equal(move(game,idAt(6,4)),'blocked');
  move(game,b);assert.equal(game.monster.position,far);assert.equal(game.monster.pursuing,false);
});

test('both collision directions attack, randomly choose a target, then disappear until sunrise',()=>{
  const shipAttack=scenario(),b=idAt(5,5),c=idAt(5,6);
  connect(shipAttack,shipAttack.position,b,c);shipAttack.monster={position:b,pursuing:false};
  move(shipAttack,b,()=>.1);
  assert.deepEqual(shipAttack.lastAttack,{target:'ship',move:1});
  assert.equal(shipAttack.monster,null);
  move(shipAttack,c,()=>.1);assert.equal(shipAttack.monster,null);
  shipAttack.time=7;move(shipAttack,b,()=>.1);
  assert.equal(shipAttack.time,0);
  assert.ok(hexDistance(shipAttack.position,shipAttack.monster.position)>=5);

  const crewAttack=scenario();connect(crewAttack,crewAttack.position,b,c);
  crewAttack.monster={position:c,pursuing:false};crewAttack.time=7;
  move(crewAttack,b,()=>.9);
  assert.deepEqual(crewAttack.lastAttack,{target:'crew',move:1});
  assert.equal(crewAttack.time,0);assert.equal(crewAttack.monster,null);
  assert.equal(rest(crewAttack,()=>.9),false);
  move(crewAttack,c);move(crewAttack,b);move(crewAttack,c);
  assert.equal(rest(crewAttack,()=>.9),true);
  assert.ok(hexDistance(crewAttack.position,crewAttack.monster.position)>=5);
  assert.equal(crewAttack.monster.pursuing,false);
});

test('rest requires four successful moves each time and relocates an existing monster to a different distant tile',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5);
  connect(game,a,b);
  game.monster={position:idAt(10,10),pursuing:false};
  const original=game.monster.position;
  assert.equal(canRest(game),false);assert.equal(rest(game),false);
  for(let i=0;i<3;i++) move(game,i%2===0?b:a);
  assert.equal(canRest(game),false);
  assert.equal(move(game,idAt(10,1)),'not-adjacent');
  assert.equal(rest(game),false);
  move(game,a);
  assert.equal(canRest(game),true);
  manWheel(game);readWinds(game);
  assert.equal(rest(game,()=>.2),true);
  assert.notEqual(game.monster.position,original);
  assert.ok(hexDistance(game.position,game.monster.position)>=5);
  assert.equal(game.monster.pursuing,false);
  assert.equal(game.wheelUntil,-1);assert.equal(game.windsUntil,-1);
  assert.equal(canRest(game),false);assert.equal(rest(game),false);
  for(let i=0;i<4;i++)move(game,i%2===0?b:a);
  const old=game.monster.position;assert.equal(rest(game,()=>.2),true);assert.notEqual(game.monster.position,old);
});

test('exactly 20 randomly chosen narrow tiles stay hidden until entered or spotted by lookout',()=>{
  const rng=random(33);
  for(let i=0;i<100;i++) {
    const game=newGame(rng);assert.equal(game.narrow.size,20);
    assert.ok(!game.narrow.has(game.start));assert.equal(game.knownNarrow.size,0);
  }
  const game=scenario(),a=game.position,b=idAt(5,5),c=idAt(5,6),d=idAt(5,7);
  game.narrow=new Set([b,c,d]);game.knownNarrow=new Set();connect(game,a,b,c,d);
  game.monster={position:idAt(10,10),pursuing:false};
  assert.equal(narrowVisible(game,b),false);
  assert.equal(narrowVisible(game,d,true),true);assert.equal(narrowVisible(game,d),false);
  lookout(game);assert.equal(narrowVisible(game,b),true);assert.equal(narrowVisible(game,c),true);assert.equal(narrowVisible(game,d),false);
  move(game,b);assert.ok(game.events.some(e=>e.type==='narrow'));
  move(game,c);assert.ok(narrowVisible(game,b));assert.ok(!narrowVisible(game,d));
  move(game,d);assert.ok(narrowVisible(game,d));assert.ok(game.events.some(e=>e.type==='narrow'));
});

test('successful wheel check prevents narrow-water notices for exactly two successful moves',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5),c=idAt(5,6),d=idAt(5,7);
  game.narrow=new Set([b,c,d]);game.knownNarrow=new Set();connect(game,a,b,c,d);
  game.monster={position:idAt(10,10),pursuing:false};
  manWheel(game);assert.equal(game.wheelUntil,2);
  assert.equal(move(game,idAt(10,1)),'not-adjacent');
  move(game,b);assert.ok(narrowVisible(game,b));assert.ok(!game.events.some(e=>e.type==='narrow'));assert.ok(game.events.some(e=>e.type==='narrow-success'));
  move(game,c);assert.ok(!game.events.some(e=>e.type==='narrow'));assert.ok(game.events.some(e=>e.type==='narrow-success'));
  move(game,d);assert.ok(game.events.some(e=>e.type==='narrow'));
});

test('random wind schedule permits up to two daytime and one nighttime events',()=>{
  const rng=random(343),days=new Set(),nights=new Set();
  for(let i=0;i<1000;i++){
    const schedule=generateWindSchedule(rng),day=[...schedule].filter(n=>n<4).length,night=[...schedule].filter(n=>n>=4).length;
    assert.ok(day<=2&&night<=1);days.add(day);nights.add(night);
  }
  assert.deepEqual([...days].sort(),[0,1,2]);assert.deepEqual([...nights].sort(),[0,1]);
});

test('wind events are consumed once per phase and wind-reading advantage expires after four moves',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5);
  connect(game,a,b);game.monster={position:idAt(10,10),pursuing:false};
  game.windSchedule=new Set([1,4,5]);readWinds(game);
  for(let i=1;i<=5;i++){
    move(game,i%2===1?b:a);
    const event=game.events.find(e=>e.type==='wind');
    if([1,4,5].includes(i)) {
      assert.equal(event.advantage,i<=4?'advantage':'disadvantage');
      assert.ok(!game.windSchedule.has(i));
    } else assert.equal(event,undefined);
  }
  assert.equal(game.windSchedule.size,0);
});

test('simultaneous narrow, attack and wind events are all retained for the board notices',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5);
  connect(game,a,b);game.monster={position:b,pursuing:false};game.narrow=new Set([b]);game.windSchedule=new Set([1]);
  move(game,b,()=>.1);
  assert.deepEqual(game.events,[{type:'narrow',advantage:'disadvantage'},{type:'attack',target:'ship'},{type:'wind',advantage:'disadvantage'}]);
});

test('plotting improves narrow checks for four moves and wheel success still bypasses the roll',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5);
  game.narrow=new Set([a,b]);game.knownNarrow=new Set();connect(game,a,b);
  game.monster={position:idAt(10,10),pursuing:false};
  plotNavigation(game);manWheel(game);
  for(let i=1;i<=5;i++){
    move(game,i%2===1?b:a);
    const event=game.events.find(e=>e.type.startsWith('narrow'));
    if(i<=2) assert.equal(event.type,'narrow-success');
    else assert.equal(event.advantage,i<=4?'regular':'disadvantage');
  }
});

test('rigging improves sailing by one step, combines with wind reading and expires after four moves',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5);
  connect(game,a,b);game.monster={position:idAt(10,10),pursuing:false};
  game.windSchedule=new Set([1,2,4,5]);rigLines(game);
  move(game,b);assert.equal(game.events.find(e=>e.type==='wind').advantage,'regular');
  readWinds(game);move(game,a);assert.equal(game.events.find(e=>e.type==='wind').advantage,'advantage');
  move(game,b);move(game,a);assert.equal(game.events.find(e=>e.type==='wind').advantage,'advantage');
  move(game,b);assert.equal(game.events.find(e=>e.type==='wind').advantage,'advantage');
  game.windSchedule.add(6);move(game,a);assert.equal(game.events.find(e=>e.type==='wind').advantage,'disadvantage');
});

test('tacking stops a pursuer only on the next successful move and does not prevent ship collision',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5),c=idAt(5,6),d=idAt(5,7);
  connect(game,a,b,c,d);game.monster={position:d,pursuing:true};tackWind(game);
  move(game,idAt(10,1));assert.equal(game.monster.position,d);
  move(game,b);assert.equal(game.monster.position,d);
  move(game,a);assert.equal(game.monster.position,c);
  game.monster={position:b,pursuing:false};tackWind(game);move(game,b,()=>.1);
  assert.equal(game.monster,null);assert.equal(game.lastAttack.target,'ship');
});

test('rest favors hexes on navigable paths ahead while maintaining the minimum separation',()=>{
  const game=scenario();
  game.position=idAt(1,5);game.finish=idAt(10,5);
  connect(game,...Array.from({length:10},(_,i)=>idAt(i+1,5)));
  game.monster={position:idAt(6,5),pursuing:false};game.moves=4;
  const eligible=CELLS.filter(id=>id!==game.monster.position&&hexDistance(game.position,id)>=5);
  const ahead=restMonsterCandidates(game,eligible);
  assert.deepEqual(ahead,[idAt(7,5),idAt(8,5),idAt(9,5)]);
  rest(game,()=>.1);assert.ok(ahead.includes(game.monster.position));
  assert.ok(hexDistance(game.position,game.monster.position)>=5);
  // If the ship is too close to the exit, separation remains the hard constraint.
  game.position=idAt(9,5);game.moves+=4;
  rest(game,()=>.1);assert.ok(hexDistance(game.position,game.monster.position)>=5);
});

test('fog returns exactly four hexes away, including previously visited and spotted narrow hexes',()=>{
  const game=scenario(),a=game.position;
  const path=[a,...[5,6,7,8].map(row=>idAt(5,row))];
  connect(game,...path);
  game.seen=new Set([a]);game.visited=new Set([a]);game.narrow=new Set([a]);game.knownNarrow=new Set([a]);
  game.monster={position:idAt(10,10),pursuing:false};
  for(let i=1;i<=3;i++)move(game,path[i]);
  assert.ok(game.seen.has(a));assert.ok(narrowVisible(game,a));
  move(game,path[4]);assert.ok(!game.seen.has(a));assert.ok(!narrowVisible(game,a));assert.ok(narrowVisible(game,a,true));assert.ok(game.visited.has(a));
  for(let i=3;i>=1;i--)move(game,path[i]);
  assert.ok(game.seen.has(a));assert.ok(!narrowVisible(game,a));
  lookout(game);assert.ok(narrowVisible(game,a));
});

test('Difficulty labels distinguish sunrise and sunset, daylight and night',()=>{
  assert.deepEqual(DIFFICULTY_BY_PHASE,['Hard','Regular','Regular','Hard','Harder','Harder','Harder','Harder']);
});

test('new levels and every successful skill check leave sunrise winds pending until sailing',()=>{
  const rng=random(129);
  let game;
  for(let i=0;i<100;i++) {
    game=newGame(rng);
    assert.deepEqual(game.events,[]);
    if(game.windSchedule.has(0)) break;
  }
  assert.ok(game.windSchedule.has(0));
  assert.equal(move(game,null),'not-adjacent');
  assert.deepEqual(game.events,[]);
  for(const action of [readWinds,manWheel,plotNavigation,rigLines,lookout,tackWind]) {
    assert.ok(action(game));assert.deepEqual(game.events,[]);assert.ok(game.windSchedule.has(0));
  }
  const next=route(game)[1];
  move(game,next);
  assert.deepEqual(game.events.filter(e=>e.type==='wind'),[{type:'wind',advantage:'advantage'}]);
  assert.ok(!game.windSchedule.has(0));
});

test('first sailing action defers sunrise winds without losing a second daytime event',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5);
  connect(game,a,b);game.windSchedule=new Set([0,1,6]);
  move(game,b);
  assert.equal(game.events.filter(e=>e.type==='wind').length,1);
  assert.deepEqual([...game.windSchedule].sort(),[1,6]);
  move(game,a);
  assert.equal(game.events.filter(e=>e.type==='wind').length,1);
});

test('only one enemy ship can be added, at least five hexes away without advancing time',()=>{
  const game=newGame(random(62));
  assert.deepEqual(game.enemyShips,[]);
  const first=addEnemyShip(game,()=>.5),second=addEnemyShip(game,()=>.5);
  assert.equal(second,null);
  assert.equal(game.enemyShips.length,1);
  assert.ok(hexDistance(game.position,first.position)>=5);
  assert.equal(first.pursuing,false);assert.equal(game.time,0);assert.equal(game.moves,0);
  assert.ok(!enemyShipVisible(game,first));assert.ok(enemyShipVisible(game,first,true));
  first.position=null;assert.equal(addEnemyShip(game),null);assert.equal(game.enemyShips.length,1);
  game.finished=true;assert.equal(addEnemyShip(game),null);assert.equal(game.enemyShips.length,1);
});

test('lookout detects enemy ships only via open passages within two hexes, not through walls',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5),c=idAt(5,6),ship=addEnemyShip(game);
  game.monster={position:b,pursuing:false};ship.position=b;lookout(game);
  assert.ok(monsterVisible(game));assert.ok(!enemyShipVisible(game,ship));
  connect(game,a,b);assert.ok(enemyShipVisible(game,ship));
  ship.position=c;assert.ok(!enemyShipVisible(game,ship));
  connect(game,b,c);assert.ok(enemyShipVisible(game,ship));
  game.lookout=false;assert.ok(!enemyShipVisible(game,ship));
  ship.position=a;assert.ok(enemyShipVisible(game,ship));
  ship.position=null;assert.ok(!enemyShipVisible(game,ship,true));
});

test('enemy ship and monster share tiles, pursue the player independently, and both attack on contact',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5),c=idAt(5,6),d=idAt(5,7);
  connect(game,a,b,c,d);game.monster={position:d,pursuing:false};
  const ship=addEnemyShip(game);ship.position=d;
  move(game,b,()=>.1);
  assert.equal(game.monster.position,c);assert.equal(ship.position,c);
  assert.ok(ship.pursuing);assert.ok(game.monster.pursuing);
  move(game,c,()=>.1);
  assert.deepEqual(game.events.filter(e=>e.type.includes('attack')),[{type:'attack',target:'ship'},{type:'enemy-ship-attack',target:'ship'}]);
  assert.equal(game.monster,null);assert.equal(ship.position,null);
  move(game,b);assert.equal(ship.position,null);
  game.time=7;move(game,a,()=>.3);
  assert.ok(hexDistance(game.position,ship.position)>=5);assert.equal(ship.pursuing,false);
});

test('tacking also delays enemy ships, and rest relocates all ships far away',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5),c=idAt(5,6),d=idAt(5,7);
  connect(game,a,b,c,d);game.monster={position:idAt(10,10),pursuing:false};
  const ship=addEnemyShip(game);ship.position=d;ship.pursuing=true;
  tackWind(game);move(game,b);assert.equal(ship.position,d);
  move(game,a);assert.equal(ship.position,c);
  game.moves=4;const previous=ship.position;
  assert.ok(rest(game,()=>.4));assert.notEqual(ship.position,previous);assert.ok(hexDistance(game.position,ship.position)>=5);assert.equal(ship.pursuing,false);
});

test('waiting advances time and ability durations but does not trigger wind or count toward rest',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5);
  connect(game,a,b);game.monster=null;game.windSchedule=new Set([1,4]);game.narrow=new Set([a,b]);
  const seen=new Set(game.seen),visited=new Set(game.visited);
  readWinds(game);manWheel(game);
  for(let i=1;i<=5;i++) {
    assert.ok(waitTurn(game));assert.equal(game.time,i);assert.equal(game.ticks,i);assert.equal(game.moves,0);
    assert.equal(game.position,a);assert.deepEqual(game.seen,seen);assert.deepEqual(game.visited,visited);
    assert.equal(canRest(game),false);assert.ok(!game.events.some(e=>e.type.startsWith('narrow')));
    assert.ok(!game.events.some(e=>e.type==='wind'));
  }
  move(game,b);assert.equal(game.moves,1);assert.equal(game.ticks,6);assert.ok(game.events.some(e=>e.type==='narrow'));
  assert.equal(game.events.find(e=>e.type==='wind').advantage,'disadvantage');
  game.finished=true;assert.equal(waitTurn(game),false);assert.equal(game.ticks,6);
});

test('rest never triggers wind, and a deferred daytime wind does not become a nighttime wind',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5);
  connect(game,a,b);game.moves=4;
  const rng=()=>.5;
  assert.ok(rest(game,rng));assert.ok(!game.events.some(e=>e.type==='wind'));
  game.windSchedule=new Set([0]);
  waitTurn(game);assert.ok(!game.events.some(e=>e.type==='wind'));
  move(game,b);assert.ok(game.events.some(e=>e.type==='wind'));
  game.windSchedule=new Set([3]);game.time=2;
  waitTurn(game);move(game,a);
  assert.ok(!game.events.some(e=>e.type==='wind'));
});

test('waiting advances both pursuers, respects tacking, attacks, and respawns at sunrise',()=>{
  const game=scenario(),a=game.position,b=idAt(5,5),c=idAt(5,6);
  connect(game,a,b,c);game.monster={position:c,pursuing:false};const ship=addEnemyShip(game);ship.position=c;
  tackWind(game);waitTurn(game);assert.equal(game.monster.position,c);assert.equal(ship.position,c);
  waitTurn(game);assert.equal(game.monster.position,b);assert.equal(ship.position,b);
  waitTurn(game,()=>.1);assert.equal(game.monster,null);assert.equal(ship.position,null);
  assert.deepEqual(game.events.filter(e=>e.type.includes('attack')),[{type:'attack',target:'ship'},{type:'enemy-ship-attack',target:'ship'}]);
  game.time=7;waitTurn(game,()=>.2);assert.equal(game.time,0);
  assert.ok(hexDistance(a,game.monster.position)>=5);assert.ok(hexDistance(a,ship.position)>=5);
  assert.equal(game.position,a);assert.equal(game.moves,0);
});

test('all six skill damage toggles are independent, reversible, and survive time and rest',()=>{
  const game=scenario();
  assert.equal(game.damagedChecks.size,0);
  for(const id of DAMAGEABLE_CHECKS)assert.ok(toggleCheckDamage(game,id));
  assert.deepEqual([...game.damagedChecks],DAMAGEABLE_CHECKS);
  assert.equal(toggleCheckDamage(game,'rest'),false);
  assert.equal(game.ticks,0);
  assert.ok(toggleCheckDamage(game,'rig'));assert.ok(!game.damagedChecks.has('rig'));
  assert.ok(game.damagedChecks.has('wheel'));assert.ok(manWheel(game));
  waitTurn(game);assert.ok(game.damagedChecks.has('wheel'));
  game.moves=4;assert.ok(rest(game));assert.ok(game.damagedChecks.has('wheel'));
  assert.equal(newGame(random(56)).damagedChecks.size,0);
  game.finished=true;assert.equal(toggleCheckDamage(game,'wheel'),false);
});
