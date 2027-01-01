import {hexCenter,hexPoints,hexMapSize,hexId} from '../hexcrawl-grid.js';
import {CELLS,SIZE,coord,neighbors,edgeKey,newGame,move,waitTurn,lookout,rest,monsterVisible,addEnemyShip,enemyShipVisible,narrowVisible,canRest,manWheel,readWinds,plotNavigation,rigLines,tackWind,toggleCheckDamage,DIFFICULTY_BY_PHASE} from './game.js';

const $=id=>document.getElementById(id);
const NS='http://www.w3.org/2000/svg';
function svg(name,attrs={},children=[]) {
  const node=document.createElementNS(NS,name);
  for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  node.append(...children);return node;
}
function label(x,y,text,attrs={}) {const node=svg('text',{x,y,...attrs});node.textContent=text;return node;}
let game,dmMode=false;
const phases=['Sunrise','Morning','Afternoon','Sunset','Early night','Midnight','Late night','Pre-dawn'];
function ship(x,y,hostile=false) {
  return svg('g',{transform:`translate(${x} ${y})`,'pointer-events':'none',class:hostile?'enemy-ship':'player-ship'},[
    svg('path',{d:'M-24 13 Q0 26 24 13 L19 21 Q0 31 -19 21 Z',fill:'#183a42',opacity:'.7'}),
    svg('path',{d:'M-24 8 H24 L15 19 H-15 Z',fill:hostile?'#a16c55':'#e5b97d',stroke:'#182c36','stroke-width':2,'stroke-linejoin':'round'}),
    svg('path',{d:'M0 -25 V9',stroke:'#f1e4c4','stroke-width':2.5}),
    svg('path',{d:'M-3 -23 L-19 4 H-3 Z',fill:hostile?'#11151c':'#f7ecd5',stroke:hostile?'#a1aeb5':'#243b43','stroke-width':1.4}),
    svg('path',{d:'M3 -18 L18 3 H3 Z',fill:hostile?'#1a2028':'#d6e8df',stroke:hostile?'#a1aeb5':'#243b43','stroke-width':1.4}),
    svg('path',{d:'M1 -24 L13 -22 L1 -17 Z',fill:hostile?'#d15a55':'#f4c572'})
  ]);
}
function exit(x,y) {
  return svg('g',{transform:`translate(${x} ${y})`,'pointer-events':'none'},[
    svg('circle',{r:23,fill:'#244e4b',stroke:'#c5e8b1','stroke-width':2}),
    svg('path',{d:'M-3 -12 H-12 V12 H-3 M-7 0 H14 M7 -7 L14 0 L7 7',fill:'none',stroke:'#d6f5c2','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'})
  ]);
}
function monsterEyes(x,y) {
  return svg('g',{transform:`translate(${x} ${y})`,'pointer-events':'none',class:'monster-eyes'},[
    svg('ellipse',{rx:30,ry:15,fill:'#142328',opacity:'.75'}),
    svg('path',{d:'M-24 -9 Q-14 -7 -3 1 Q-10 13 -20 9 Q-26 5 -24 -9Z',fill:'#f7b347',stroke:'#652d26','stroke-width':2}),
    svg('path',{d:'M24 -9 Q14 -7 3 1 Q10 13 20 9 Q26 5 24 -9Z',fill:'#f7b347',stroke:'#652d26','stroke-width':2}),
    svg('path',{d:'M-14 -5 Q-11 2 -14 9 Q-17 2 -14 -5Z M14 -5 Q17 2 14 9 Q11 2 14 -5Z',fill:'#1b1919'}),
    svg('path',{d:'M-27 -12 Q-13 -10 -3 0 M27 -12 Q13 -10 3 0',fill:'none',stroke:'#351e21','stroke-width':5,'stroke-linecap':'round'})
  ]);
}
function narrowBorder(x,y,points) {
  const inner=points.map(([px,py])=>[x+(px-x)*.78,y+(py-y)*.78]), outline=[];
  for(let i=0;i<6;i++) {
    const [ax,ay]=inner[i],[bx,by]=inner[(i+1)%6],dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy);
    for(let n=0;n<10;n++) {
      const t=n/10,wiggle=n===0?0:n%2?2.3:-2.3;
      outline.push([ax+dx*t-dy/length*wiggle,ay+dy*t+dx/length*wiggle]);
    }
  }
  return svg('path',{class:'narrow-border',d:'M'+outline.map(p=>p.join(',')).join(' L')+' Z','aria-hidden':'true'});
}
function renderMap(focusID) {
  const map=$('map');map.replaceChildren();
  const [w,h]=hexMapSize(SIZE,SIZE);map.setAttribute('viewBox',`-5 -5 ${w+10} ${h+10}`);
  const walls=svg('g',{'aria-hidden':'true'});
  for(const id of CELLS) {
    const [c,r]=coord(id),[x,y]=hexCenter(c,r);
    const points=hexPoints(x,y), known=dmMode||game.seen.has(id), visited=known&&game.visited.has(id);
    const adjacent=!game.finished&&neighbors(game.position).includes(id);
    const passable=adjacent&&game.open.has(edgeKey(game.position,id));
    const current=id===game.position, finish=id===game.finish&&known, monster=game.monster?.position===id&&monsterVisible(game,dmMode),narrow=narrowVisible(game,id,dmMode);
    const enemyCount=game.enemyShips.filter(enemy=>enemy.position===id&&enemyShipVisible(game,enemy,dmMode)).length;
    const group=svg('g',{class:['tile',known?'charted':'',visited?'visited':'',current?'ship':'',adjacent?(passable?'available':'blocked'):''].join(' '),'data-cell':id,role:'button',tabindex:adjacent?0:-1,'aria-disabled':!adjacent,'aria-label':`Hex ${hexId(c,r)}: ${current?'ship':!known?'uncharted':finish?'exit':visited?'previously sailed':'charted water'}${narrow?', dangerously narrow':''}${monster?', water monster':''}${enemyCount?`, ${enemyCount===1?'black-sailed ship':`${enemyCount} black-sailed ships`}`:''}${adjacent?(passable?', sail here':', blocked by wall'):''}`});
    group.append(svg('polygon',{points:points.map(p=>p.join(',')).join(' ')}));
    if(!known) group.append(label(x,y,'?',{class:'unknown-mark'}));
    else if(!current&&!finish) {
      group.append(svg('path',{class:'wave',d:`M${x-12} ${y-4} q6 -5 12 0 t12 0 M${x-8} ${y+5} q4 -4 8 0 t8 0`}));
      if(visited)group.append(svg('circle',{cx:x,cy:y+16,r:3,class:'wake'}));
    }
    if(narrow)group.append(narrowBorder(x,y,points));
    const markers=[];
    if(finish)markers.push(exit(0,0));
    if(current)markers.push(ship(0,0));
    if(enemyCount) {
      const enemy=ship(0,0,true);
      if(enemyCount>1)enemy.append(svg('circle',{cx:20,cy:-19,r:10,fill:'#20242d',stroke:'#e9c2a2','stroke-width':1.5}),label(20,-19,String(enemyCount),{fill:'#fff1df','font-size':14,'font-weight':700}));
      markers.push(enemy);
    }
    if(monster)markers.push(monsterEyes(0,0));
    markers.forEach((marker,i)=>{
      const count=markers.length, scale=count===1?1:count===2?.69:.52;
      const dx=count<=2?0:(i%2===0?-16:16),dy=count===1?0:count===2?(i===0?-17:17):(i<2?-15:15);
      group.append(svg('g',{transform:`translate(${x+dx} ${y+dy}) scale(${scale})`},[marker]));
    });
    if(adjacent) {
      group.addEventListener('click',()=>sail(id));
      group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();sail(id,true);}});
    }
    map.append(group);
    if(known) neighbors(id).forEach((n,edge)=>{
      if(n===null||game.open.has(edgeKey(id,n))||((dmMode||game.seen.has(n))&&n<id))return;
      const [x1,y1]=points[edge],[x2,y2]=points[(edge+1)%6];
      walls.append(svg('line',{class:'wall',x1,y1,x2,y2}));
    });
  }
  map.append(walls);
  map.classList.toggle("dm-view",dmMode);
  if(focusID!==undefined) {
    const next=map.querySelector('.tile.available')||map.querySelector(`[data-cell="${focusID}"]`);
    next?.focus();
  }
}
function polar(radius,degrees) {const angle=degrees*Math.PI/180;return [140+radius*Math.cos(angle),140+radius*Math.sin(angle)];}
function sun(x,y,kind) {
  const children=[];
  if(kind) {
    children.push(svg('path',{d:'M-11 5 H11 M-7 4 A7 7 0 0 1 7 4 M0 -5 V-10 M-9 -4 L-12 -7 M9 -4 L12 -7',class:'dial-icon'})); children.push(svg('path',{d:kind==='set'?'M-3 8 L0 11 L3 8':'M-3 11 L0 8 L3 11',class:'dial-icon'}));
  } else {
    children.push(svg('circle',{r:6,class:'dial-icon'}));
    for(let i=0;i<8;i++){const a=i*Math.PI/4;children.push(svg('line',{x1:Math.cos(a)*9,y1:Math.sin(a)*9,x2:Math.cos(a)*12,y2:Math.sin(a)*12,class:'dial-icon'}));}
  }
  return svg('g',{transform:`translate(${x} ${y})`},children);
}
function drawDial() {
  const dial=$('dial');dial.replaceChildren();dial.setAttribute('aria-label',`Time of day: ${phases[game.time]}, segment ${game.time+1} of 8, ${DIFFICULTY_BY_PHASE[game.time]}`);
  dial.append(svg('circle',{cx:140,cy:140,r:134,fill:'#101e26',stroke:'#49636b','stroke-width':1}));
  for(let i=0;i<8;i++) {
    const a=-180+i*45,b=a+45,mid=(a+b)/2;
    const p=polar(127,a),q=polar(127,b),r=polar(75,b),s=polar(75,a);
    dial.append(svg('path',{d:`M${p.join(' ')} A127 127 0 0 1 ${q.join(' ')} L${r.join(' ')} A75 75 0 0 0 ${s.join(' ')} Z`,class:`dial-segment${i===game.time?' active':''}`,fill:['#755745','#856a3e','#856a3e','#755745','#30435c','#283951','#283951','#30435c'][i]}));
    const [x,centerY]=polar(101,mid),y=centerY-8;
    if(i<4) dial.append(sun(x,y,i===0?'rise':i===3?'set':null));
    else dial.append(svg('path',{class:'dial-moon',transform:`translate(${x} ${y})`,d:'M4 -12 A12 12 0 1 0 10 8 A10 10 0 0 1 4 -12 Z'}));
    const dcX=x,dcY=centerY+12;
    dial.append(label(dcX,dcY+3,`${DIFFICULTY_BY_PHASE[i]}`,{class:"dial-dc"}));
    if(i===game.time) {
      const t=polar(68,mid),u=polar(57,mid-6),v=polar(57,mid+6);
      dial.append(svg('path',{d:`M${t.join(' ')} L${u.join(' ')} L${v.join(' ')} Z`,fill:'#ffe2a2'}));
    }
  }
  dial.append(label(140,130,phases[game.time],{class:'dial-label'}),label(140,147,`${game.time<4?'DAY':'NIGHT'} · ${game.time+1}/8`,{class:'dial-sub'}),label(140,167,`${DIFFICULTY_BY_PHASE[game.time]}`,{class:'dial-current-dc'}));
}
function renderDamage() {
  for(const toggle of document.querySelectorAll('.damage-toggle')) {
    const id=toggle.dataset.check, action=$(id), damaged=game.damagedChecks.has(id);
    const name=action.firstChild.textContent.trim().replace(/(?: check)? successful$/,'');
    action.classList.toggle('damaged',damaged);
    if(damaged)action.setAttribute('aria-description','Damaged');
    else action.removeAttribute('aria-description');
    toggle.classList.toggle('repair',damaged);
    toggle.textContent=damaged?'Repair':'Damaged';
    toggle.setAttribute('aria-label',`${damaged?'Repair':'Damage'} ${name}`);
    toggle.disabled=game.finished;
  }
}
function render(focusID) {
  renderMap(focusID);drawDial();
  renderDamage();
  $('discovered').textContent=dmMode?`DM view · ${CELLS.length} visible`:`${game.seen.size} / ${CELLS.length} charted`;
  $('moves').textContent=game.moves;$('rests').textContent=game.rests;$('visited').textContent=game.visited.size;
  $('lookout').disabled=game.finished||game.lookout;$('rest').disabled=!canRest(game);
  $('wheel').disabled=game.finished;$('winds').disabled=game.finished;
  for(const id of ["plot","rig","tack","wait"]) $(id).disabled=game.finished;
  $('victory').hidden=!game.finished;
  for(const detail of document.querySelectorAll('.dm-detail')) detail.hidden=!dmMode;
  $('rest-detail').textContent=`Reset to sunrise and relocate enemies toward the exit. ${Math.min(4,game.moves-game.lastRestMove)}/4 moves since resting.`;
  $('lookout-detail').textContent=game.lookout?'Lookout active until the next move.':'Reveal water, narrow hexes and the monster within two hexes. Enemy ships need an open passage within range.';
  $('wheel-detail').textContent=`Automatically navigate narrow waters for two hours. ${Math.max(0,game.wheelUntil-game.ticks)} hour(s) remaining.`;
  $('plot-detail').textContent=`Improve narrow-water rolls by one step for four hours. ${Math.max(0,game.plotUntil-game.ticks)} hour(s) remaining.`;
  $('rig-detail').textContent=`Improve sail rolls by one step for four hours. ${Math.max(0,game.rigUntil-game.ticks)} hour(s) remaining.`;
  $('tack-detail').textContent=`Prevent enemy movement on the next turn. ${game.tackUntil>game.ticks?"Active.":"Inactive."}`;
  $('winds-detail').textContent=`Gain advantage on sail checks for four hours. ${Math.max(0,game.windsUntil-game.ticks)} hour(s) remaining.`;
}
function status(message){$('status').textContent=message;}
function renderEvents(events=game.events,append=false) {
  const region=$('events');if(!append)region.replaceChildren();
  for(const event of events) {
    const notice=document.createElement('div');notice.className='event-notice '+(event.type==='narrow-success'||event.advantage==='advantage'?'favorable':event.advantage==='regular'?'neutral':'danger');
    const text=document.createElement('div'),heading=document.createElement('strong'),message=document.createElement('p');
    if(event.type==='attack') {
      heading.textContent='Water monster attack!';
      message.textContent=`The water monster attacked ${event.target==='ship'?'the ship':'a crew member'} and vanished beneath the water.`;
    } else if(event.type==='enemy-ship-attack') {
      heading.textContent='Enemy ship attack!';
      message.textContent=`The black-sailed ship attacked ${event.target==='ship'?'the ship':'a crew member'} and retreated into the strait.`;
    } else if(event.type==='narrow-success') {
      heading.textContent="Narrow waters navigated successfully";
      message.textContent="The ship passed safely through the narrow hex.";
    } else if(event.type==="narrow") {
      heading.textContent='Dangerously narrow waters';
      message.textContent=`Man the wheel: ${event.advantage==="regular"?"regular roll":event.advantage} (${DIFFICULTY_BY_PHASE[game.time]}).`;
    } else {
      heading.textContent='Strong winds!';
      message.textContent=`Tend to the sails: ${event.advantage==="regular"?"regular roll":event.advantage} (${DIFFICULTY_BY_PHASE[game.time]}).`;
    }
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='event-dismiss';dismiss.textContent='×';dismiss.setAttribute('aria-label','Dismiss '+heading.textContent);
    dismiss.addEventListener('click',()=>notice.remove());
    text.append(heading,message);notice.append(text,dismiss);region.append(notice);
  }
}
function celebrate() {
  const container=$('confetti');container.replaceChildren();
  for(let i=0;i<115;i++){
    const piece=document.createElement('i');piece.style.left=`${Math.random()*100}%`;
    piece.style.background=['#f3d288','#b0e2d1','#7ec9e9','#f38f7c','#e6f4ce'][i%5];
    piece.style.setProperty('--duration',`${2+Math.random()*2}s`);
    piece.style.setProperty('--delay',`${Math.random()*.8}s`);
    piece.style.setProperty('--drift',`${(Math.random()-.5)*230}px`);
    piece.style.setProperty('--rotation',`${720+Math.random()*720}deg`);
    container.append(piece);
  }
  setTimeout(()=>container.replaceChildren(),5000);
}
function sail(id,keyboard=false) {
  const result=move(game,id);
  if(result==='blocked'){status('A wall blocks that passage.');return;}
  if(result==='not-adjacent')return;
  render(keyboard?id:undefined);
  renderEvents();
  if(result==='finished') {
    status('You have reached the exit!');
    $('victory-text').textContent=`You crossed the strait in ${game.moves} moves, visiting ${game.visited.size} of ${CELLS.length} hexes.`;
    celebrate();
  } else status(`Sailed to hex ${hexId(...coord(id))}.${game.seen.has(game.finish)?' The exit is on your chart.':''}`);
}
function setDM(enabled) {
  if(dmMode===enabled) return;
  const focused=document.activeElement?.dataset?.cell;
  dmMode=enabled;
  render();
  if(focused!==undefined) $('map').querySelector(`[data-cell="${focused}"]`)?.focus();
  $('dm-hint').classList.toggle('active',enabled);
}
window.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()==='d'&&!e.ctrlKey&&!e.metaKey&&!e.altKey) {e.preventDefault();setDM(true);}
  if(e.key.toLowerCase()==='q'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey) {
    e.preventDefault();
    if(addEnemyShip(game))render();
  }
});
window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='d')setDM(false);});
window.addEventListener('blur',()=>setDM(false));
document.addEventListener('visibilitychange',()=>{if(document.hidden)setDM(false);});
function start() {
  game=newGame();$('confetti').replaceChildren();render();renderEvents();status('Find the passage to the far shore.');
}
function performCheck(action,message) {
  const before=game.events.length;
  if(action(game)) {
    render();renderEvents(game.events.slice(before),true);status(message);
  }
}
$('lookout').addEventListener('click',()=>performCheck(lookout,'Lookout successful.'));
$('rest').addEventListener('click',()=>{if(rest(game)){render();renderEvents();status('Rested until sunrise.');}});
$('wait').addEventListener('click',()=>{if(waitTurn(game)){render();renderEvents();status('Waited for one hour without moving.');}});
$('wheel').addEventListener('click',()=>performCheck(manWheel,'Manning wheel successful.'));
$('winds').addEventListener('click',()=>performCheck(readWinds,'Read waves and winds successful.'));
$('plot').addEventListener('click',()=>performCheck(plotNavigation,'Plotting and navigating successful.'));
$('rig').addEventListener('click',()=>performCheck(rigLines,'Rigging lines successful.'));
$('tack').addEventListener('click',()=>performCheck(tackWind,'Tacking the wind successful.'));
for(const toggle of document.querySelectorAll('.damage-toggle')) {
  toggle.addEventListener('click',()=>{if(toggleCheckDamage(game,toggle.dataset.check))renderDamage();});
}
$('new-level').addEventListener('click',start);
$('next-level').addEventListener('click',start);
start();
