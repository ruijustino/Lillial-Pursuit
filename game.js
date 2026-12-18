(() => {
  'use strict';
  const C = window.LILY_CATEGORIES, Q = window.LILY_QUESTIONS;
  const TRACK = [0,1,2,3,4,5,2,0,4,1,5,3,1,4,0,5,3,2,4,3,5,2,1,0];
  const COLORS = ['#7d4cb3','#316d88','#b47a3f','#aa4b55','#46815d','#705253'];
  const GUESTS = [
    {name:'You',initial:'Y',level:'Human player',accuracy:1},
    {name:'Marshall',initial:'M',level:'Very hard',accuracy:.90},
    {name:'Ted',initial:'T',level:'Hard',accuracy:.80},
    {name:'Robin',initial:'R',level:'Medium-hard',accuracy:.70},
    {name:'Barney',initial:'B',level:'Unpredictable',accuracy:.60},
    {name:'Amanda',initial:'A',level:'Easy',accuracy:.20}
  ];
  const POS = TRACK.map((_,i)=> i<7 ? [1,i+1] : i<13 ? [i-5,7] : i<19 ? [7,19-i] : [25-i,1]);
  const PIPS = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
  const SPEEDS = ['Normal','Fast','Instant'];
  const SAVE_KEY = 'lillial-pursuit-v1';
  const BANK_VERSION = 2;
  const $ = id=> document.getElementById(id);
  const rand = n=> Math.floor(Math.random()*n);
  const clamp = (n,min,max)=>Math.max(min,Math.min(max,n));
  const shuffle = a => { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=rand(i+1);[b[i],b[j]]=[b[j],b[i]];}return b; };
  const esc = v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pos = n=>(n+TRACK.length)%TRACK.length;
  const validPhase = ['roll','rolling','move','question','result','won'];
  const defaultSettings = {speed:'Normal',difficulty:'Classic',sound:false,name:'You'};
  let timer = null, audio = null, s, inGame = false;
  const modal = $('modal');
  function fresh(settings=defaultSettings) {
    return {version:1,bankVersion:BANK_VERSION,started:false,settings:{...defaultSettings,...settings},turn:0,round:1,phase:'roll',roll:1,hasRolled:false,
      players:GUESTS.map((g,i)=>({position:i*4,badges:[],correct:0,attempted:0})),used:[],question:null,options:[],selected:null,
      result:null,final:null,winner:null,log:[{name:'',text:'The guests have arrived. Let’s find out who knows Lily best!',color:'#c17a77'}]};
  }
  function readSave(){
    try{
      const a=JSON.parse(localStorage.getItem(SAVE_KEY));
      if(!a || a.version!==1 || !validPhase.includes(a.phase) || !Array.isArray(a.players) || a.players.length!==6 || !Number.isInteger(a.turn) || a.turn<0 || a.turn>5 || !Array.isArray(a.used) || !Array.isArray(a.log) || !Number.isInteger(a.round) || a.round<1) return null;
      if(a.players.some(p=>!Number.isInteger(p.position)||p.position<0||p.position>=TRACK.length||!Array.isArray(p.badges)||p.badges.some(c=>!Number.isInteger(c)||c<0||c>5)||!Number.isInteger(p.correct)||!Number.isInteger(p.attempted))) return null;
      if(!Number.isInteger(a.roll)||a.roll<1||a.roll>6) return null;
      if(a.bankVersion===BANK_VERSION && ['question','result'].includes(a.phase) && (!Q[a.question]||!Array.isArray(a.options)||a.options.length!==4||new Set(a.options).size!==4||!a.options.every(o=>Q[a.question].options.includes(o))))return null;
      if(a.phase==='result' && (!a.result||!Number.isInteger(a.selected)))return null;
      if(a.phase==='won' && (!Number.isInteger(a.winner)||a.winner<0||a.winner>5))return null;
      if(a.final && (!Array.isArray(a.final.answers)||!Array.isArray(a.final.categories)||a.final.answers.length>3||a.final.categories.length!==3||a.final.categories.some(c=>!C[c])))return null;
      a.settings={...defaultSettings,...a.settings};
      if(!SPEEDS.includes(a.settings.speed))a.settings.speed='Normal';
      if(!['Relaxed','Classic','Expert'].includes(a.settings.difficulty))a.settings.difficulty='Classic';
      a.settings.name=String(a.settings.name||'You').slice(0,20);
      if(typeof a.started!=='boolean')a.started=a.round>1||a.turn>0||a.phase!=='roll'||a.used.length>0||a.players.some(p=>p.attempted>0);
      // Saved question IDs in v1.2.0 refer to a different deck. Never pair
      // an old choice list with a new question, or award a scored answer twice.
      if(a.bankVersion!==BANK_VERSION){
        a.bankVersion=BANK_VERSION;
        a.used=[];a.question=null;a.options=[];a.selected=null;a.result=null;
        const next=()=>{a.final=null;a.turn=(a.turn+1)%6;if(a.turn===0)a.round++;a.phase='roll';a.hasRolled=false;};
        const replaceQuestion=()=>{
          const category=a.final?a.final.categories[a.final.answers.length]:TRACK[a.players[a.turn].position];
          const deck=Q.filter(q=>q.category===category);
          if(!deck.length){a.final=null;a.phase='roll';a.hasRolled=false;return;}
          const q=deck[rand(deck.length)];
          a.question=q.id;a.options=shuffle(q.options);a.used.push(q.id);a.phase='question';
        };
        if(a.phase==='question')replaceQuestion();
        else if(a.phase==='result'){
          if(a.final&&a.final.answers.length<3)replaceQuestion();
          else if(a.final&&a.final.answers.filter(Boolean).length>=2){a.winner=a.turn;a.phase='won';}
          else next();
        }
        if(a.started){
          a.log.unshift({name:'',text:'The question deck has been updated. Your badges and scores have been kept.',color:'#c17a77'});
          a.log=a.log.slice(0,18);
        }
      }
      a.used=[...new Set(a.used.filter(id=>Number.isInteger(id)&&Q[id]))];
      if(a.phase==='rolling')a.phase='move';
      return a;
    }catch{return null;}
  }
  function save(){
    let available=true;
    try{localStorage.setItem(SAVE_KEY,JSON.stringify(s));}catch{available=false;}
    // Privacy settings or file URLs can block storage. Play remains available.
    $('homeStorageNotice').hidden=available;
    $('gameStorageNotice').hidden=available;
  }
  const name = i=> i===0 ? s.settings.name : GUESTS[i].name;
  const initials = i=>i===0?(s.settings.name==='You'?'Y':s.settings.name.charAt(0).toUpperCase()):GUESTS[i].initial;
  const current = ()=>s.players[s.turn];
  const isYou = ()=>s.turn===0;
  const count = p=>p.badges.length;
  const announce = msg=>{$('announcer').textContent=msg;};
  function addLog(i,text){s.log.unshift({name:i==null?'':name(i),text,color:i==null?'#c17a77':COLORS[i]});s.log=s.log.slice(0,18);}
  function sound(type){
    if(!s.settings.sound)return;
    try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio ||= new Audio();audio.resume().catch(()=>{});let t=audio.currentTime;const notes=type==='good'?[523,659,784]:type==='bad'?[300,225]:type==='roll'?[180,240,190]:[392,523];notes.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t+i*.075);g.gain.exponentialRampToValueAtTime(.08,t+i*.075+.015);g.gain.exponentialRampToValueAtTime(.0001,t+i*.075+.12);o.connect(g);g.connect(audio.destination);o.start(t+i*.075);o.stop(t+i*.075+.125);});}catch{}
  }
  function targets(){return [pos(current().position+s.roll),pos(current().position-s.roll)];}
  function categoryAt(p){return TRACK[p];}
  function catLabel(c){return `<span class="category-label" style="--cc:${C[c].light}">${C[c].symbol} ${esc(C[c].name)}</span>`;}
  function dieMarkup(n,rolling,clickable){const tag=clickable?'button':'div';return `<${tag} class="die${rolling?' rolling':''}" ${clickable?'id="centerRoll" aria-label="Roll die" title="Roll die"':'role="img" aria-label="Die: '+n+'"'}>${Array.from({length:9},(_,i)=>`<span class="pip${PIPS[n].includes(i)?' on':''}"></span>`).join('')}</${tag}>`;}
  function renderBoard(){
    let targetSet=s.phase==='move'&&isYou()?targets():[];
    const tiles=TRACK.map((c,i)=>{
      const [r,col]=POS[i],pawns=s.players.map((p,j)=>p.position===i?j:-1).filter(j=>j>=0);
      const isTarget=targetSet.includes(i),tag=isTarget?'button':'div';
      const cls=`tile${pawns.length?' has-pawn':''}${current().position===i?' current':''}${isTarget?' target':''}`;
      let label=`${C[c].name}, space ${i+1}${pawns.length?', '+pawns.map(j=>name(j)).join(', '):''}`;
      if(isTarget)label+=' — move here';
      return `<${tag} class="${cls}" ${isTarget?'data-move="'+i+'"':'role="img"'} aria-label="${esc(label)}" title="${esc(label)}" style="grid-row:${r};grid-column:${col};--tile:${C[c].light}"><span class="tile-symbol">${C[c].symbol}</span><span class="tile-label">${C[c].short}</span><span class="tile-pieces">${pawns.map(j=>`<span class="pawn ${j===0?'you':''}" style="--pc:${COLORS[j]}" title="${esc(name(j))}">${esc(initials(j))}</span>`).join('')}</span></${tag}>`;
    }).join('');
    let status=s.phase==='won'?`${name(s.winner)} won!`:s.phase==='rolling'?'Rolling…':s.phase==='move'?`${isYou()?'Choose a space':name(s.turn)+' is moving'} · ${s.roll} spaces`:s.phase==='question'?(s.final?'Birthday challenge':C[Q[s.question].category].name):s.phase==='result'?(s.result.correct?'Correct answer!':'Not quite!'):isYou()?'Roll to start your turn':`${name(s.turn)}’s turn`;
    const center=`<div class="board-center"><div class="center-decoration" aria-hidden="true"><span class="candle c1"></span><span class="candle c2"></span><span class="candle c3"></span></div><div class="center-kicker">The birthday game</div><div class="center-title">Lillial<br><em>Pursuit</em></div><p class="center-subtitle">How well do you know Lily?</p><div class="center-rule"></div><div class="dice-row">${dieMarkup(s.roll,s.phase==='rolling',isYou()&&s.phase==='roll'&&count(current())<6)}<span class="center-status">${esc(status)}</span></div></div>`;
    $('board').innerHTML=tiles+center;
    $('boardHint').textContent=s.phase==='move'&&isYou()?'Choose either marked space.':s.phase==='question'?'Answer a question in the landed category.':s.phase==='won'?'The birthday party has a winner!':'Move around the board and collect category badges.';
    $('turnBadge').textContent=s.phase==='won'?'Game over':isYou()?'Your turn':`${name(s.turn)}’s turn`;
    $('board').querySelectorAll('[data-move]').forEach(t=>t.addEventListener('click',()=>moveTo(Number(t.dataset.move))));
    $('centerRoll')?.addEventListener('click',rollDie);
  }
  function renderPlayers(){
    $('players').innerHTML=s.players.map((p,i)=>`<div class="player${s.turn===i&&s.phase!=='won'?' active':''}" ${s.turn===i&&s.phase!=='won'?'aria-current="true"':''}><div class="player-main"><span class="avatar" style="background:${COLORS[i]}">${esc(initials(i))}</span><div><div class="player-name" title="${esc(name(i))}">${esc(name(i))}</div><div class="player-sub">${s.phase==='won'&&s.winner===i?'Winner!':count(p)===6?'Final ready':GUESTS[i].level}</div></div><div class="player-total" title="Badges earned">${count(p)}/6</div></div><div class="badges">${C.map((c,j)=>`<span class="badge-token${p.badges.includes(j)?' earned':''}" role="img" style="--bc:${c.light}" title="${esc(c.name)}: ${p.badges.includes(j)?'Collected':'Not yet collected'}" aria-label="${esc(c.name)} ${p.badges.includes(j)?'earned':'not earned'}">${c.symbol}</span>`).join('')}</div></div>`).join('');
    $('scoreLead').textContent=`${s.players.reduce((a,p)=>a+p.badges.length,0)} badges earned`;
  }
  function renderLog(){ $('eventLog').innerHTML=s.log.map(e=>`<li><span style="--logcolor:${esc(e.color||'#c17a77')}"></span><div>${e.name?'<strong>'+esc(e.name)+'</strong> ':''}${esc(e.text)}</div></li>`).join('');$('speedBtn').textContent=`Speed: ${s.settings.speed}`; }
  function renderPanel(){
    const p=current(), you=isYou(), who=esc(name(s.turn)), final=s.final;
    let html='';
    if(s.phase==='won'){
      const winner=esc(name(s.winner));
      html=`<p class="card-kicker">Birthday champion</p><div class="winner-stamp">Winner!</div><h2 class="turn-title">${s.winner===0?'You know Lily best!':winner+' wins!'}</h2><p class="turn-copy">${s.winner===0?'You collected all six badges and mastered the birthday challenge.':winner+' collected all six badges and passed the final challenge. Try again to take the crown!'}</p><div class="win-rank">${s.players.map((p,i)=>({p,i})).sort((a,b)=>(b.i===s.winner)-(a.i===s.winner)||count(b.p)-count(a.p)||b.p.correct-a.p.correct).map(({p,i})=>`<div><span>${i===s.winner?'★ ':''}${esc(name(i))}</span><span>${count(p)}/6 · ${p.correct} correct</span></div>`).join('')}</div><button id="playAgain" class="primary">Play again</button>`;
    }else if(s.phase==='roll'){
      const ready=count(p)===6;
      html=`<p class="card-kicker">${ready?'The final challenge':you?'Your turn':'Guest turn'}</p><h2 class="turn-title">${ready?'Make a birthday wish!':you?'Let’s play!':`${who} is up!`}</h2><p class="turn-copy">${ready?'All six badges are collected. Get at least two of three final questions right to win.':you?'Roll the die, then choose which direction to move. A correct answer earns that category’s badge.':`${who} will roll the die, pick a space and answer a Lily question.`}</p><div class="hero-turn"><span class="hero-icon" aria-hidden="true">${ready?'★':'✿'}</span><div><strong>${ready?'Three final questions':you?'Your badges':who+'’s badges'}</strong><small>${count(p)} of 6 collected</small></div><div class="card-badges">${C.map((c,i)=>`<span style="--bc:${c.light}" class="${p.badges.includes(i)?'earned':''}">${c.symbol}</span>`).join('')}</div></div>${you?`<button id="rollBtn" class="primary">${ready?'Start final challenge':'Roll the die'}</button>`:`<button disabled class="primary">${ready?'Getting ready…':'Waiting for roll…'}</button>`}`;
    }else if(s.phase==='rolling'){
      html=`<p class="card-kicker">${you?'Your turn':who+'’s turn'}</p><h2 class="turn-title">Rolling the die…</h2><div class="hero-turn"><span class="hero-icon" aria-hidden="true">✦</span><strong>Good luck!</strong></div><button disabled class="primary">Rolling…</button>`;
    }else if(s.phase==='move'){
      const [cw,ccw]=targets();
      html=`<p class="card-kicker">${you?'Your move':who+'’s move'}</p><h2 class="turn-title">${you?'You rolled':who+' rolled'} a ${s.roll}!</h2><p class="turn-copy">${you?'Pick a direction. Choose a category you still need, if possible.':`${who} is deciding where to land.`}</p><div class="direction-options">${[cw,ccw].map((t,i)=>{const c=C[TRACK[t]],owned=p.badges.includes(TRACK[t]);return `<button ${you?'data-dir="'+t+'"':'disabled'} class="secondary"><div class="direction-row"><span class="dir-cat" style="--cc:${c.light}">${c.symbol}</span><span>${i===0?'↻ Clockwise':'↺ Counterclockwise'}</span></div><div class="direction-row" style="padding-left:30px;margin-top:3px"><span>${esc(c.name)}</span><small>${owned?'Collected':'New badge'}</small></div></button>`;}).join('')}</div>${you?'<p class="answer-hint">You can also select a marked space on the board.</p>':''}`;
    }else{
      const q=Q[s.question];const result=s.phase==='result';
      const challengeProgress=final?`<div class="final-progress">${[0,1,2].map((_,i)=>`<span class="challenge-dot${i<final.answers.length?(final.answers[i]?' good':' bad'):i===final.answers.length?' current':''}">${i<final.answers.length?(final.answers[i]?'✓':'×'):i+1}</span>`).join('')}<span>${final.answers.filter(Boolean).length}/2 needed</span></div>`:'';
      html=`<p class="card-kicker">${final?'Birthday challenge':you?'Your question':who+'’s question'}</p>${challengeProgress}${catLabel(q.category)}<h2 class="question-text" id="activeQuestion" tabindex="-1">${esc(q.question)}</h2><div class="answers">${s.options.map((o,i)=>{let status='';if(result){status=o===q.answer?'right':i===s.selected?'wrong':'other';}return `<button class="answer ${status}" ${result||!you?'disabled':''} data-answer="${i}"><span class="answer-key">${String.fromCharCode(65+i)}</span><span>${esc(o)}</span></button>`;}).join('')}</div>`;
      if(result){const r=s.result;let message=r.correct?(r.newBadge?`${you?'You':who} earned the ${C[q.category].name} badge!`:final?'Correct final answer!':'Correct! This badge was already collected.'):`Correct answer: ${q.answer}.`;
        html+=`<div class="result ${r.correct?'good':'bad'}"><strong>${r.correct?'✓ Correct!':'✕ Not quite!'}</strong>${esc(message)}<br><span>${esc(q.context)}</span></div>${you?`<button id="continueBtn" class="primary">${final&&final.answers.length<3?'Next final question':final&&final.answers.filter(Boolean).length>=2?'See results':'Continue'}</button>`:'<p class="answer-hint">Moving on automatically…</p>'}`;
      }else html+=`<p class="answer-hint">${you?'Choose an answer · keyboard A–D or 1–4.':who+' is thinking…'}</p>`;
    }
    $('turnPanel').innerHTML=html;
    $('rollBtn')?.addEventListener('click',()=>count(current())===6?startFinal():rollDie());
    $('turnPanel').querySelectorAll('[data-dir]').forEach(b=>b.addEventListener('click',()=>moveTo(Number(b.dataset.dir))));
    $('turnPanel').querySelectorAll('[data-answer]').forEach(b=>b.addEventListener('click',()=>answer(Number(b.dataset.answer))));
    $('continueBtn')?.addEventListener('click',advanceResult);
    $('playAgain')?.addEventListener('click',reset);
  }
  function render(){ $('roundLabel').textContent=`Round ${s.round}`;renderBoard();renderPlayers();renderPanel();renderLog(); }
  function saveRender(){save();render();schedule();}
  function clearTimer(){if(timer!==null){clearTimeout(timer);timer=null;}}
  function delay(ms){return s.settings.speed==='Instant'?60:s.settings.speed==='Fast'?Math.max(90,Math.round(ms*.33)):ms;}
  function queue(fn,ms){timer=setTimeout(()=>{timer=null;if(inGame&&!document.hidden&&!modal.open)fn();},delay(ms));}
  function schedule(){
    clearTimer();if(!inGame||document.hidden||modal.open||s.phase==='won')return;
    if(s.phase==='rolling')return queue(()=>{if(s.phase==='rolling'){s.phase='move';saveRender();if(isYou())focusTurnAction();}},450);
    if(isYou())return;
    if(s.phase==='roll')queue(()=>count(current())===6?startFinal():rollDie(),550);
    else if(s.phase==='move')queue(cpuMove,520);
    else if(s.phase==='question')queue(cpuAnswer,920);
    else if(s.phase==='result')queue(advanceResult,950);
  }
  function rollDie(){
    if(s.phase!=='roll' || count(current())===6)return;
    s.roll=rand(6)+1;s.hasRolled=true;s.phase='rolling';sound('roll');addLog(s.turn,`rolled a ${s.roll}.`);saveRender();announce(`${name(s.turn)} rolled a ${s.roll}.`);
  }
  function cpuMove(){
    if(isYou()||s.phase!=='move')return;
    let choices=targets(),needs=choices.filter(t=>!current().badges.includes(categoryAt(t)));
    if(needs.length){let chance=[1,.98,.92,.89,.76,.53][s.turn];if(Math.random()<chance)choices=needs;}
    moveTo(choices[rand(choices.length)]);
  }
  function moveTo(target){
    if(s.phase!=='move'||!targets().includes(target))return;
    current().position=target;drawQuestion(categoryAt(target));addLog(s.turn,`landed on ${C[categoryAt(target)].name}.`);saveRender();
    if(isYou())focusQuestion();
  }
  function drawQuestion(category){
    const deck=Q.filter(q=>q.category===category);let choices=deck.filter(q=>!s.used.includes(q.id));
    if(!choices.length){s.used=s.used.filter(id=>Q[id]?.category!==category);choices=deck.filter(q=>q.id!==s.question);}
    const q=choices[rand(choices.length)];s.used.push(q.id);s.question=q.id;s.options=shuffle(q.options);s.selected=null;s.result=null;s.phase='question';
  }
  function focusTurnAction(){
    if(!isYou()||!inGame||modal.open)return;
    const target=s.phase==='question'?$('activeQuestion'):s.phase==='move'?$('turnPanel').querySelectorAll('[data-dir]')[0]:$('rollBtn')||$('continueBtn')||$('playAgain')||$('turnPanel');
    target?.focus?.({preventScroll:true});
  }
  function focusQuestion(){
    focusTurnAction();
    announce('Your question: '+Q[s.question].question);
    if(window.innerWidth<=700){const panel=$('turnPanel');panel.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});}
  }
  function startFinal(){
    if(s.phase!=='roll'||count(current())!==6)return;
    s.final={categories:shuffle([0,1,2,3,4,5]).slice(0,3),answers:[]};addLog(s.turn,'starts the birthday challenge!');drawQuestion(s.final.categories[0]);saveRender();if(isYou())focusQuestion();
  }
  function cpuAnswer(){
    if(isYou()||s.phase!=='question')return;
    const q=Q[s.question];let p=GUESTS[s.turn].accuracy + (q.difficulty===1?.06:q.difficulty===3?-.10:0);
    if(s.settings.difficulty==='Relaxed')p-=.13;if(s.settings.difficulty==='Expert')p+=.09;
    if(s.turn===4)p+=(Math.random()-.5)*.4;
    p=clamp(p,.05,.97);
    const correct=s.options.indexOf(q.answer);const wrong=[0,1,2,3].filter(i=>i!==correct);
    answer(Math.random()<p?correct:wrong[rand(3)]);
  }
  function answer(i){
    if(s.phase!=='question'||!Number.isInteger(i)||i<0||i>3)return;
    const q=Q[s.question],p=current(),correct=s.options[i]===q.answer;
    s.selected=i;p.attempted++;if(correct)p.correct++;
    let newBadge=false;
    if(s.final){s.final.answers.push(correct);}
    else if(correct&&!p.badges.includes(q.category)){p.badges.push(q.category);newBadge=true;}
    s.result={correct,newBadge};s.phase='result';
    if(newBadge)addLog(s.turn,`earned the ${C[q.category].name} badge!`);
    else addLog(s.turn,correct?'answered correctly.':'missed the question.');
    if(!s.final&&newBadge&&count(p)===6)addLog(s.turn,'has all six badges! Final challenge on their next turn.');
    sound(correct?'good':'bad');saveRender();if(isYou())focusTurnAction();announce(correct?'Correct!':'Incorrect. The answer is '+q.answer);
  }
  function advanceResult(){
    if(s.phase!=='result')return;
    if(s.final){
      if(s.final.answers.length<3){drawQuestion(s.final.categories[s.final.answers.length]);saveRender();if(isYou())focusQuestion();return;}
      if(s.final.answers.filter(Boolean).length>=2){s.winner=s.turn;s.phase='won';addLog(s.turn,'won Lillial Pursuit!');saveRender();celebrate();if(isYou())focusTurnAction();announce(`${name(s.winner)} wins the game!`);return;}
      addLog(s.turn,'missed the final challenge. Another attempt next turn.');
    }
    nextTurn();
  }
  function nextTurn(){s.final=null;s.question=null;s.options=[];s.selected=null;s.result=null;s.turn=(s.turn+1)%6;if(s.turn===0)s.round++;s.phase='roll';s.hasRolled=false;saveRender();if(isYou()){focusTurnAction();announce('It is your turn.');}}
  function renderHome(){
    const resumable=s.started&&s.phase!=='won';
    $('homeResume').hidden=!resumable;$('homeSaveInfo').hidden=!resumable;
    $('homeNew').className=resumable?'secondary home-play home-new-secondary':'primary home-play';
    $('homeSaveInfo').textContent=resumable?`Round ${s.round} · ${count(s.players[0])}/6 badges · ${isYou()?'Your turn':name(s.turn)+'’s turn'}`:'';
  }
  function showHome(){
    clearTimer();inGame=false;$('gameView').hidden=true;$('homeView').hidden=false;
    save();renderHome();window.scrollTo?.(0,0);
    ($('homeResume').hidden?$('homeNew'):$('homeResume')).focus?.({preventScroll:true});
    announce('Lillial Pursuit main menu.');
  }
  function showGame(){
    if(modal.open)modal.close();inGame=true;s.started=true;
    $('homeView').hidden=true;$('gameView').hidden=false;saveRender();window.scrollTo?.(0,0);
    // Focus the first active control without accidentally navigating away or rolling.
    if(isYou())focusTurnAction();else $('turnPanel').focus?.({preventScroll:true});
    announce('Game board. '+(isYou()?'Your turn.':name(s.turn)+'’s turn.'));
  }
  function reset(){clearTimer();s=fresh(s.settings);showGame();announce('New game started. Your turn.');}
  function homeNew(){if(s.started&&s.phase!=='won')newGame();else reset();}
  function celebrate(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;for(let i=0;i<60;i++){let x=document.createElement('span');x.className='confetti';x.style.left=`${Math.random()*100}%`;x.style.background=C[rand(6)].color;x.style.setProperty('--drift',`${(Math.random()-.5)*200}px`);x.style.animationDelay=`${Math.random()*.8}s`;x.style.animationDuration=`${2.5+Math.random()*1.7}s`;document.body.appendChild(x);setTimeout(()=>x.remove(),5200);}}
  function openModal(title,content){clearTimer();$('modalBody').innerHTML=`<div class="modal-top"><h2 id="modalTitle">${esc(title)}</h2><button class="close" id="closeModal" aria-label="Close dialog">×</button></div>${content}`;$('closeModal').addEventListener('click',()=>modal.close());modal.showModal();}
  function help(){openModal('How to play',`<p>Welcome to Lily’s birthday! Compete against five computer-controlled friends to prove how well you know her.</p><ol><li><b>Roll the die.</b> Choose clockwise or counterclockwise to reach one of the marked spaces.</li><li><b>Answer the question.</b> A correct answer earns that colour’s badge if you don’t already have it. Every answer ends the turn.</li><li><b>Collect all six.</b> You can earn one badge per category. Other players automatically complete their turns.</li><li><b>Birthday challenge.</b> On your next turn after collecting all six, answer three questions from three categories. Two correct answers win. If you miss, try again on your next turn.</li></ol><p>The 108 questions cover all nine seasons and contain spoilers. Use A–D or 1–4 to select an answer. Opponent turns pause in the main menu or when you switch browser tabs. Progress stays in this browser when local storage is available.</p><button id="helpDone" class="primary">${inGame?'Back to the game':'Back to the invitation'}</button>`);$('helpDone').onclick=()=>modal.close();}
  function settings(){openModal('Party settings',`<div class="setting"><label for="nameField">Your player name</label><input id="nameField" maxlength="20" value="${esc(s.settings.name)}" placeholder="You"></div><div class="setting"><label for="speedField">Computer turn speed</label><select id="speedField">${SPEEDS.map(x=>`<option ${x===s.settings.speed?'selected':''}>${x}</option>`).join('')}</select><p class="answer-hint">Normal lets you read computer answers. Instant makes their turns fly by.</p></div><div class="setting"><label for="difficultyField">Opponent difficulty</label><select id="difficultyField">${['Relaxed','Classic','Expert'].map(x=>`<option ${x===s.settings.difficulty?'selected':''}>${x}</option>`).join('')}</select><p class="answer-hint">Marshall is the toughest on every level, while Amanda is the least experienced.</p></div><label class="checksetting"><input id="soundField" type="checkbox" ${s.settings.sound?'checked':''}> Game sound effects</label><div class="modal-actions"><button id="cancelSettings" class="secondary">Cancel</button><button id="saveSettings" class="primary">Save settings</button></div>`);
    $('cancelSettings').onclick=()=>modal.close();$('saveSettings').onclick=()=>{s.settings={name:$('nameField').value.trim().slice(0,20)||'You',speed:$('speedField').value,difficulty:$('difficultyField').value,sound:$('soundField').checked};save();modal.close();if(inGame)render();else renderHome();sound('roll');};}
  function newGame(){openModal('Start a new game?',`<p>This will reset the board, all badges and the question history. Your settings will be kept.</p><div class="modal-actions"><button id="keepGame" class="secondary">${inGame?'Keep playing':'Keep saved game'}</button><button id="confirmNew" class="primary">New game</button></div>`);$('keepGame').onclick=()=>modal.close();$('confirmNew').onclick=reset;}
  $('homeGuestList').innerHTML=GUESTS.slice(1).map((g,i)=>`<li><span class="guest-check" style="--guest:${COLORS[i+1]}" aria-hidden="true">✓</span>${esc(g.name)}</li>`).join('');
  $('homeCategories').innerHTML=C.map(c=>`<span class="home-sticker" style="--bc:${c.light}" title="${esc(c.name)}" aria-label="${esc(c.name)}">${c.symbol}</span>`).join('');
  $('homeNew').addEventListener('click',homeNew);
  $('homeResume').addEventListener('click',()=>{if(s.started&&s.phase!=='won')showGame();});
  $('homeHelp').addEventListener('click',help);$('homeSettings').addEventListener('click',settings);$('homeBtn').addEventListener('click',showHome);
  $('legend').innerHTML=C.map(c=>`<div class="legend-item"><span class="legend-dot" style="--lc:${c.light}">${c.symbol}</span>${esc(c.name)}</div>`).join('');
  $('helpBtn').addEventListener('click',help);$('settingsBtn').addEventListener('click',settings);$('newBtn').addEventListener('click',newGame);
  $('speedBtn').addEventListener('click',()=>{s.settings.speed=SPEEDS[(SPEEDS.indexOf(s.settings.speed)+1)%SPEEDS.length];saveRender();});
  modal.addEventListener('close',schedule);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimer();save();}else schedule();});
  document.addEventListener('keydown',e=>{if(!inGame||modal.open||!isYou()||e.repeat||e.ctrlKey||e.metaKey||e.altKey||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;const key=e.key.toLowerCase();if(s.phase==='question'){let i=['a','b','c','d'].indexOf(key);if(i<0)i=['1','2','3','4'].indexOf(key);if(i>=0){e.preventDefault();answer(i);}}});
  s=readSave()||fresh();showHome();
})();
