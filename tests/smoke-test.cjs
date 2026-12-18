// Dependency-free integration test of the actual game script, with a minimal DOM
// double. It exercises state transitions; it does not test browser rendering.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const base=path.join(__dirname,'..');
const questions=fs.readFileSync(path.join(base,'questions.js'),'utf8');
const game=fs.readFileSync(path.join(base,'game.js'),'utf8');
const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
const KEY='lillial-pursuit-v1';
function launch(initial,seed=9214,enter=true,blockStorage=false){
  let value=initial?JSON.stringify(initial):null, clock=0, uid=0;
  const nodes=new Map(), timers=new Map();
  class Element {
    constructor(id='',attributes=''){this.id=id;this.attributes=attributes;this.dataset={};this.handlers={};this.children=[];this.ids=[];this.value='';this.checked=false;this.open=false;this.disabled=/(^|\s)disabled(\s|$)/.test(attributes);this.textContent='';}
    addEventListener(event,fn){(this.handlers[event]??=[]).push(fn);}
    fire(event,arg={}){for(const fn of this.handlers[event]||[])fn(arg);if(this['on'+event])this['on'+event](arg);}
    click(){assert(!this.disabled,`Clicked disabled control ${this.id}`);this.fire('click');}
    showModal(){this.open=true;}
    close(){this.open=false;this.fire('close');}
    scrollIntoView(){}
    focus(){doc.activeElement=this;}
    set innerHTML(markup){this.markup=markup;for(const id of this.ids)nodes.delete(id);this.ids=[];this.children=[];for(const m of markup.matchAll(/<([a-z][a-z0-9-]*)([^>]*?)>/gi)){let attrs=m[2],id=attrs.match(/\bid="([^"]+)"/)?.[1]||'',n=new Element(id,attrs);for(const d of attrs.matchAll(/data-([\w-]+)="([^"]*)"/g))n.dataset[d[1]]=d[2];if(id){nodes.set(id,n);this.ids.push(id);}if(Object.keys(n.dataset).length)this.children.push(n);}}
    get innerHTML(){return this.markup||'';}
    querySelectorAll(selector){const key=selector.match(/\[data-(\w+)\]/)?.[1];return this.children.filter(n=>key in n.dataset);}
  }
  for(const match of html.matchAll(/\bid="([^"]+)"/g))nodes.set(match[1],new Element(match[1]));
  const doc=new Element('document');doc.getElementById=id=>nodes.get(id)||null;
  const math=Object.create(Math);math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  const context={window:null,document:doc,console,Math:math,localStorage:{getItem:k=>{if(blockStorage)throw Error('Storage unavailable');return k===KEY?value:null;},setItem:(k,v)=>{if(blockStorage)throw Error('Storage unavailable');if(k===KEY)value=v;}},setTimeout:(fn,delay)=>{const id=++uid;timers.set(id,{fn,at:clock+delay});return id;},clearTimeout:id=>timers.delete(id),matchMedia:()=>({matches:true}),innerWidth:1440};context.window=context;
  vm.createContext(context);vm.runInContext(questions,context);vm.runInContext(game,context);
  const state=()=>JSON.parse(value), el=id=>{assert(nodes.has(id),`Missing DOM ID ${id}`);return nodes.get(id);};
  const tick=()=>{assert(timers.size>0,'Expected pending CPU/animation callback');let [id,task]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];timers.delete(id);clock=task.at;task.fn();};
  const choose=(correct=true)=>{let s=state(),q=context.LILY_QUESTIONS[s.question],i=s.options.indexOf(q.answer);if(!correct)i=(i+1)%4;const b=el('turnPanel').querySelectorAll('[data-answer]').find(n=>+n.dataset.answer===i);assert(b);b.click();};
  const move=(preferNew=true)=>{let s=state(),opts=el('turnPanel').querySelectorAll('[data-dir]');assert.equal(opts.length,2);const track=[0,1,2,3,4,5,2,0,4,1,5,3,1,4,0,5,3,2,4,3,5,2,1,0];let candidate=opts.find(b=>!s.players[0].badges.includes(track[+b.dataset.dir]));(preferNew&&candidate?candidate:opts[0]).click();};
  if(enter){if(el('homeResume').hidden)el('homeNew').click();else el('homeResume').click();}
  return {context,state,el,tick,choose,move,doc,timers};
}
// Storage may be blocked, but playing in the current page must still work.
const blocked=launch(null,9214,false,true);
assert.equal(blocked.el('homeStorageNotice').hidden,false);
blocked.el('homeNew').click();
assert.equal(blocked.el('gameStorageNotice').hidden,false);
blocked.el('rollBtn').click();blocked.tick();
assert.equal(blocked.el('turnPanel').querySelectorAll('[data-dir]').length,2);
blocked.el('turnPanel').querySelectorAll('[data-dir]')[0].click();assert.equal(blocked.el('turnPanel').querySelectorAll('[data-answer]').length,4);
blocked.el('turnPanel').querySelectorAll('[data-answer]')[0].click();
assert(blocked.el('continueBtn'));
// Landing screen is always shown first. It offers resume only after a game starts.
let menu=launch(null,9214,false);assert.equal(menu.el('homeView').hidden,false);assert.equal(menu.el('gameView').hidden,true);assert.equal(menu.el('homeResume').hidden,true);assert.equal(menu.timers.size,0);assert.equal(menu.el('homeStorageNotice').hidden,true);
menu.el('homeHelp').click();assert.equal(menu.el('modal').open,true);menu.el('helpDone').click();assert.equal(menu.el('modal').open,false);assert.equal(menu.el('gameView').hidden,true);
menu.el('homeSettings').click();menu.el('nameField').value='Rui';menu.el('speedField').value='Instant';menu.el('difficultyField').value='Classic';menu.el('saveSettings').click();assert.equal(menu.state().settings.name,'Rui');assert.equal(menu.el('homeResume').hidden,true);assert.equal(menu.timers.size,0);
menu.el('homeNew').click();assert.equal(menu.el('homeView').hidden,true);assert.equal(menu.el('gameView').hidden,false);assert.equal(menu.state().started,true);menu.el('homeBtn').click();assert.equal(menu.el('homeResume').hidden,false);assert.equal(menu.el('gameView').hidden,true);menu.el('homeNew').click();assert.equal(menu.el('modal').open,true);menu.el('keepGame').click();assert.equal(menu.el('homeView').hidden,false);menu.el('homeResume').click();assert.equal(menu.el('gameView').hidden,false);assert.equal(menu.state().settings.name,'Rui');
// Reloading returns the user to the menu rather than continuing automatically.
menu=launch(menu.state(),9214,false);assert.equal(menu.el('homeView').hidden,false);assert.equal(menu.el('gameView').hidden,true);assert.equal(menu.el('homeResume').hidden,false);assert.equal(menu.timers.size,0);menu.el('homeResume').click();assert.equal(menu.state().phase,'roll');
let g=launch();let state=g.state();assert.equal(state.turn,0);assert.equal(state.phase,'roll');assert.equal(state.players.length,6);assert.equal((g.el('board').innerHTML.match(/class="tile(?: |")/g)||[]).length,24);assert.equal((g.el('players').innerHTML.match(/class="player(?: |")/g)||[]).length,6);
const deck=g.context.LILY_QUESTIONS;
assert.equal(deck.length,108);
for(let c=0;c<6;c++)assert.equal(deck.filter(q=>q.category===c).length,18);
assert.equal(new Set(deck.map(q=>q.question.toLowerCase())).size,108);
assert.equal(new Set(deck.map(q=>q.context)).size,66);
assert.equal(new Set(deck.map(q=>q.context.match(/S(\d+)E\d+/)[1])).size,9);
for(const [i,q] of deck.entries()){
  assert.equal(q.id,i);assert.equal(new Set(q.options.map(o=>o.trim().toLowerCase())).size,4);
  assert(q.options.includes(q.answer));assert.match(q.context,/\(S[1-9]E\d+\)$/);assert([2,3].includes(q.difficulty));
}
assert.equal(g.doc.activeElement.id,'rollBtn');
g.el('rollBtn').click();assert.equal(g.state().phase,'rolling');
// Background tabs pause both a rolling animation and the subsequent opponent turns.
g.doc.hidden=true;g.doc.fire('visibilitychange');assert.equal(g.timers.size,0);assert.equal(g.state().phase,'rolling');
g.doc.hidden=false;g.doc.fire('visibilitychange');assert.equal(g.timers.size,1);
g.tick();assert.equal(g.state().phase,'move');assert('dir' in g.doc.activeElement.dataset);
g.move();assert.equal(g.state().phase,'question');assert.equal(g.doc.activeElement.id,'activeQuestion');
// The previous bank's IDs and answer text cannot be paired with the new bank.
const oldQuestion=g.state();delete oldQuestion.bankVersion;
oldQuestion.question=0;oldQuestion.used=[0,1,2,3];oldQuestion.options=['Old A','Old B','Old C','Old D'];
oldQuestion.players[0].badges=[2];oldQuestion.players[0].correct=1;oldQuestion.players[0].attempted=2;
const migrated=launch(oldQuestion,9214,false);
assert.equal(migrated.state().bankVersion,2);assert.equal(migrated.state().phase,'question');assert.equal(migrated.state().turn,0);
assert.deepEqual(migrated.state().players,oldQuestion.players);
assert.equal(migrated.state().used.length,1);
const newQuestion=migrated.context.LILY_QUESTIONS[migrated.state().question];
assert.equal(newQuestion.category, [0,1,2,3,4,5,2,0,4,1,5,3,1,4,0,5,3,2,4,3,5,2,1,0][oldQuestion.players[0].position]);
assert.equal([...migrated.state().options].sort().join('|'),[...newQuestion.options].sort().join('|'));
migrated.el('homeResume').click();migrated.choose();assert.equal(migrated.state().players[0].attempted,3);
// Already-scored older answers move on without granting an extra badge/point.
const oldResult=migrated.state();delete oldResult.bankVersion;
const next=launch(oldResult,9214,false).state();
assert.equal(next.phase,'roll');assert.equal(next.turn,1);assert.deepEqual(next.players,oldResult.players);
// A final already underway retains its completed answers and draws the next correct category.
const oldFinal={...oldResult,final:{categories:[0,1,2],answers:[true]},question:0};
oldFinal.players[0].badges=[0,1,2,3,4,5];
const partial=launch(oldFinal,9214,false);
assert.equal(partial.state().phase,'question');assert.deepEqual(partial.state().final.answers,[true]);
assert.equal(partial.context.LILY_QUESTIONS[partial.state().question].category,1);
const completed={...oldFinal,final:{categories:[0,1,2],answers:[true,false,true]}};
const win=launch(completed,9214,false).state();
assert.equal(win.phase,'won');assert.equal(win.winner,0);
// Reload in the middle of a question, then answer correctly.
g=launch(g.state());g.choose();assert.equal(g.state().players[0].badges.length,1);assert.equal(g.state().players[0].correct,1);assert.equal(g.doc.activeElement.id,'continueBtn');g.el('continueBtn').click();
g.doc.hidden=true;g.doc.fire('visibilitychange');assert.equal(g.timers.size,0);
const hiddenState=g.state();g.doc.hidden=false;g.doc.fire('visibilitychange');assert.equal(g.timers.size,1);assert.deepEqual(g.state(),hiddenState);assert.equal(g.state().turn,1);assert.ok(g.timers.size>0);const paused=g.state();g.el('homeBtn').click();assert.equal(g.timers.size,0);assert.deepEqual(g.state(),paused);assert.equal(g.el('gameView').hidden,true);let legacy={...paused};delete legacy.started;let legacyMenu=launch(legacy,9214,false);assert.equal(legacyMenu.el('homeResume').hidden,false);assert.equal(legacyMenu.state().started,true);g=launch(paused,9214,false);assert.equal(g.timers.size,0);assert.equal(g.el('homeResume').hidden,false);g.el('homeResume').click();assert.equal(g.timers.size,1);let ticks=0;while(g.state().turn!==0&&ticks++<100)g.tick();assert.equal(g.state().round,2);assert.ok(g.state().players.slice(1).every(p=>p.attempted===1));
// User settings, pause/resume and restart.
g.el('settingsBtn').click();assert.equal(g.el('modal').open,true);g.el('nameField').value='Rui';g.el('speedField').value='Instant';g.el('difficultyField').value='Classic';g.el('saveSettings').click();assert.equal(g.state().settings.name,'Rui');assert.equal(g.state().settings.speed,'Instant');g.el('newBtn').click();g.el('keepGame').click();assert.equal(g.state().round,2);
// Test failed and successful final challenge from an actual saved state.
state=g.state();state.players[0].badges=[0,1,2,3,4,5];g=launch(state);g.el('rollBtn').click();for(let i=0;i<3;i++){g.choose(i===0);g.el('continueBtn').click();}assert.equal(g.state().turn,1);assert.equal(g.state().winner,null);assert.equal(g.state().players[0].badges.length,6);
state=g.state();state.turn=0;state.phase='roll';state.roll=1;state.final=null;g=launch(state);g.el('rollBtn').click();const cats=g.state().final.categories;assert.equal(new Set(cats).size,3);for(let i=0;i<3;i++){g.choose(i!==1);g.el('continueBtn').click();}assert.equal(g.state().winner,0);assert.equal(g.state().phase,'won');g.el('playAgain').click();assert.equal(g.state().phase,'roll');assert.equal(g.state().players[0].badges.length,0);assert.equal(g.state().settings.name,'Rui');
// Keyboard choice and wrong answer path.
g.el('rollBtn').click();g.tick();g.move();state=g.state();const wrong=(state.options.indexOf(g.context.LILY_QUESTIONS[state.question].answer)+1)%4;g.doc.fire('keydown',{key:String(wrong+1),preventDefault(){},target:{tagName:'BODY'}});assert.equal(g.state().result.correct,false);assert.equal(g.state().players[0].badges.length,0);
// Simulate full games, using actual click handlers and computer scheduling.
const winners=Array(6).fill(0);for(let i=1;i<=30;i++){
  const run=launch(null,i*8137);let steps=0;while(run.state().phase!=='won'&&steps++<5000){let s=run.state();if(s.turn!==0||s.phase==='rolling'){run.tick();continue;}if(s.phase==='roll')run.el('rollBtn').click();else if(s.phase==='move')run.move();else if(s.phase==='question')run.choose(run.context.Math.random()<.78);else if(s.phase==='result')run.el('continueBtn').click();else throw Error('Unhandled phase '+s.phase);}
  let s=run.state();assert.equal(s.phase,'won',`Simulation ${i} failed to finish`);assert.equal(s.players[s.winner].badges.length,6);assert.ok(s.final.answers.filter(Boolean).length>=2);assert.ok(s.players.every(p=>new Set(p.badges).size===p.badges.length));winners[s.winner]++;
}
console.log('PASS: homepage-first launch, fresh and saved menu states, new/resume, CPU and background-tab pause/resume, unavailable storage, keyboard focus, rules/settings, 108 unique episode-specific questions across all nine seasons, old-deck migration, all 24 board spaces, all six players, movement, correct/incorrect answers, badge awards, five CPU turns, persisted reload, settings, failed and successful finals, keyboard, reset, and 30 complete simulated games.');console.log('Simulated winners (You, Marshall, Ted, Robin, Barney, Amanda):',winners);
