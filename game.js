
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const CARS = [
 {name:"FROST GT",desc:"Сбалансированный заднеприводный автомобиль",price:0,speed:1,grip:1,drift:1,color:"#27c9ed"},
 {name:"BLIZZARD S",desc:"Лёгкое купе с резким ускорением",price:450,speed:1.16,grip:.92,drift:1.22,color:"#ed5362"},
 {name:"ARCTIC X",desc:"Точный контроль и стабильность",price:900,speed:1.25,grip:1.22,drift:1.18,color:"#a27cff"},
 {name:"POLAR BEAST",desc:"Мощный автомобиль для длинных заносов",price:1600,speed:1.48,grip:.9,drift:1.55,color:"#f1c84f"},
 {name:"AURORA R",desc:"Спортивная машина высшего класса",price:2800,speed:1.68,grip:1.2,drift:1.72,color:"#5de0a0"},
 {name:"ICE PHANTOM",desc:"Экстремальная машина для мастеров дрифта",price:4500,speed:1.82,grip:1.12,drift:2,color:"#f0f4ff"}
];

const MAPS = [
 {name:"СНЕЖНЫЙ ПЕРЕВАЛ",desc:"Узкая извилистая дорога",type:"mountain",grip:.86,width:.58,traffic:1},
 {name:"ЛЕДЯНОЕ ШОССЕ",desc:"Широкая скоростная трасса",type:"highway",grip:.68,width:.7,traffic:1.4},
 {name:"НОЧНОЙ ГОРОД",desc:"Неоновые улицы и патрули",type:"city",grip:.95,width:.62,traffic:1.2},
 {name:"ЗАМЁРЗШЕЕ ОЗЕРО",desc:"Скользкий лёд и простор",type:"lake",grip:.52,width:.76,traffic:.8}
];

const DEFAULT = {
 coins:600,
 owned:[0],
 car:0,
 map:0,
 upgrades:{
  engine:0,
  tires:0,
  suspension:0,
  drift:0
 },
 paint:{0:"#27c9ed"},
 best:0,
 totalDrift:0,
 races:0,
 level:1,
 xp:0,
 settings:{
  quality:"high",
  volume:65,
  sensitivity:100,
  particles:true
 }
};

let data;

try {
 data={
  ...DEFAULT,
  ...JSON.parse(localStorage.getItem("sdr_full_save")||"{}")
 };

 data.upgrades={
  ...DEFAULT.upgrades,
  ...data.upgrades
 };

 data.settings={
  ...DEFAULT.settings,
  ...data.settings
 };

} catch(e) {
 data=JSON.parse(JSON.stringify(DEFAULT));
}

let selectedCar=data.car;
let selectedMap=data.map;
let game=null;
let raf=0;
let menuRaf=0;
let keys={};
let touch={};

function save() {
 localStorage.setItem("sdr_full_save",JSON.stringify(data));
 wallet();
}

function wallet() {
 $$("#menuCoins,.coins").forEach(e=>{
  e.textContent=data.coins;
 });

 $("#menuLevel").textContent=data.level;
 $("#menuBest").textContent=data.best;
}

function screen(id) {
 if(game && id!=="game") {
  stopGame();
 }

 $$(".screen").forEach(s=>{
  s.classList.add("hidden");
 });

 $("#"+id).classList.remove("hidden");

 if(id==="garage") renderGarage();
 if(id==="maps") renderMaps();
 if(id==="records") renderRecords();
 if(id==="menu") menuAnimation();
}

$$("[data-open]").forEach(b=>{
 b.addEventListener("click",()=>{
  screen(b.dataset.open);
 });
});

function carColor(i) {
 return data.paint[i] || CARS[i].color;
}

// GARAGE

function renderGarage() {
 wallet();

 let c=CARS[selectedCar];
 let u=data.upgrades;

 $("#selectedName").textContent=c.name;
 $("#selectedDesc").textContent=c.desc;

 $("#bigCar").style.background=
 `linear-gradient(90deg,#063c55,${carColor(selectedCar)} 30%,#e5fbff 50%,${carColor(selectedCar)} 72%,#063c55)`;

 let vals=[
  ["СКОРОСТЬ",c.speed+u.engine*.09],
  ["СЦЕПЛЕНИЕ",c.grip+u.tires*.09],
  ["ДРИФТ",c.drift+u.drift*.1],
  ["ПОДВЕСКА",1+u.suspension*.1]
 ];

 $("#carStats").innerHTML=vals.map(v=>`
  <span class="stat">
   ${v[0]} <b>${Math.round(v[1]*100)}</b>
  </span>
 `).join("");

 $("#carList").innerHTML=CARS.map((x,i)=>`
  <div class="car-item ${i===selectedCar?"selected":""}" data-car="${i}">
   <div>
    <b>${x.name}</b>
    <small>V ${Math.round(x.speed*100)} · DRIFT ${Math.round(x.drift*100)}</small>
   </div>
   <b class="${data.owned.includes(i)?"":"price"}">
    ${data.owned.includes(i)?
     (data.car===i?"ВЫБРАНА":"КУПЛЕНА"):
     "🪙 "+x.price}
   </b>
  </div>
 `).join("");

 $$(".car-item").forEach(el=>{
  el.onclick=()=>{
   selectedCar=+el.dataset.car;
   renderGarage();
  };
 });

 let owned=data.owned.includes(selectedCar);
 let price=CARS[selectedCar].price;

 $("#buyCar").textContent=owned?
  (data.car===selectedCar?"ЭТА МАШИНА ВЫБРАНА":"ВЫБРАТЬ МАШИНУ"):
  `КУПИТЬ ЗА 🪙 ${price}`;

 $("#buyCar").disabled=!owned && data.coins<price;

 $("#buyCar").onclick=()=>{
  if(!data.owned.includes(selectedCar)) {
   data.coins-=price;
   data.owned.push(selectedCar);
  }

  data.car=selectedCar;
  save();
  renderGarage();
 };

 renderTune();
}

// TUNING

function renderTune() {
 let list=[
  ["engine","ДВИГАТЕЛЬ","Максимальная скорость"],
  ["tires","ШИНЫ","Сцепление со снегом и льдом"],
  ["suspension","ПОДВЕСКА","Устойчивость в поворотах"],
  ["drift","ДРИФТ-КИТ","Контроль угла заноса"]
 ];

 $("#tuneList").innerHTML=list.map(([k,n,d])=>{
  let l=data.upgrades[k];
  let p=300+l*250;

  return `
   <div class="tune-row">
    <div>
     <b>${n} · УРОВЕНЬ ${l}/5</b>
     <small>${d}</small>
     <div class="level-bars">
      ${[1,2,3,4,5].map(i=>`
       <i class="${i<=l?"on":""}"></i>
      `).join("")}
     </div>
    </div>
    <button data-up="${k}" ${l>=5||data.coins<p?"disabled":""}>
     ${l>=5?"MAX":`🪙 ${p}`}
    </button>
   </div>
  `;
 }).join("");

 $$("[data-up]").forEach(b=>{
  b.onclick=()=>{
   let k=b.dataset.up;
   let l=data.upgrades[k];
   let p=300+l*250;

   if(l<5 && data.coins>=p) {
    data.coins-=p;
    data.upgrades[k]++;
    save();
    renderGarage();
   }
  };
 });

 let palette=[
  "#27c9ed",
  "#ed5362",
  "#a27cff",
  "#f1c84f",
  "#5de0a0",
  "#f0f4ff",
  "#ff873d",
  "#111827"
 ];

 $("#colors").innerHTML=palette.map(c=>`
  <button class="swatch ${carColor(selectedCar)===c?"active":""}"
   style="background:${c}"
   data-color="${c}"
   aria-label="Цвет">
  </button>
 `).join("");

 $$(".swatch").forEach(b=>{
  b.onclick=()=>{
   $$(".swatch").forEach(x=>x.classList.remove("active"));
   b.classList.add("active");

   data.paint[selectedCar]=b.dataset.color;

   $("#bigCar").style.background=
    `linear-gradient(90deg,#063c55,${b.dataset.color} 30%,#e5fbff 50%,${b.dataset.color} 72%,#063c55)`;

   save();
  };
 });

 $("#buyPaint").onclick=()=>{
  if(data.coins>=100) {
   data.coins-=100;
   data.paint[selectedCar]=carColor(selectedCar);
   save();
   renderGarage();
  } else {
   alert("Недостаточно монет!");
  }
 };
}

// GARAGE TABS

$$("[data-tab]").forEach(b=>{
 b.onclick=()=>{
  $$("[data-tab]").forEach(x=>{
   x.classList.toggle("active",x===b);
  });

  $("#carsTab").classList.toggle("hidden",b.dataset.tab!=="cars");
  $("#tuningTab").classList.toggle("hidden",b.dataset.tab!=="tuning");
 };
});

// MAPS

function renderMaps() {
 $("#mapCards").innerHTML=MAPS.map((m,i)=>`
  <div class="map-card ${selectedMap===i?"selected":""}" data-map="${i}">
   <small>ТРАССА 0${i+1}</small>
   <h3>${m.name}</h3>
   <p>${m.desc}</p>
   <small>СЦЕПЛЕНИЕ ${Math.round(m.grip*100)}%</small>
  </div>
 `).join("");

 $$("[data-map]").forEach(el=>{
  el.onclick=()=>{
   selectedMap=+el.dataset.map;
   data.map=selectedMap;
   save();
   renderMaps();
  };
 });
}

// RECORDS

function renderRecords() {
 $("#recordBest").textContent=data.best;

 $("#recordDetails").innerHTML=`
  <p>Завершено заездов: <b>${data.races}</b></p>
  <p>Всего очков дрифта: <b>${data.totalDrift}</b></p>
  <p>Уровень игрока: <b>${data.level}</b></p>
  <p>Открыто машин: <b>${data.owned.length}/${CARS.length}</b></p>
 `;
}

// SETTINGS

$("#quality").value=data.settings.quality;
$("#volume").value=data.settings.volume;
$("#sensitivity").value=data.settings.sensitivity;
$("#particles").checked=data.settings.particles;

$("#quality").onchange=e=>{
 data.settings.quality=e.target.value;
 save();
};

$("#volume").oninput=e=>{
 data.settings.volume=+e.target.value;
 save();
};

$("#sensitivity").oninput=e=>{
 data.settings.sensitivity=+e.target.value;
 save();
};

$("#particles").onchange=e=>{
 data.settings.particles=e.target.checked;
 save();
};

$("#resetSave").onclick=()=>{
 if(confirm("Точно удалить весь прогресс?")) {
  localStorage.removeItem("sdr_full_save");
  location.reload();
 }
};

// GAME

const canvas=$("#gameCanvas");
const ctx=canvas.getContext("2d");

function resize() {
 canvas.width=innerWidth*devicePixelRatio;
 canvas.height=innerHeight*devicePixelRatio;

 ctx.setTransform(
  devicePixelRatio,0,0,
  devicePixelRatio,0,0
 );
}

addEventListener("resize",resize);

addEventListener("keydown",e=>{
 let k=e.key.toLowerCase();
 keys[k]=true;

 if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(k)) {
  e.preventDefault();
 }
});

addEventListener("keyup",e=>{
 keys[e.key.toLowerCase()]=false;
});

$$("[data-control]").forEach(b=>{
 let k=b.dataset.control;

 let on=e=>{
  e.preventDefault();
  touch[k]=true;
 };

 let off=e=>{
  e.preventDefault();
  touch[k]=false;
 };

 b.addEventListener("pointerdown",on);
 b.addEventListener("pointerup",off);
 b.addEventListener("pointercancel",off);
 b.addEventListener("pointerleave",off);
});

function down(...a) {
 return a.some(k=>keys[k]||touch[k]);
}

// START RACE

function startGame() {
 stopGame();
 screen("game");
 resize();

 $("#pauseLayer").classList.add("hidden");
 $("#finishLayer").classList.add("hidden");

 let c=CARS[data.car];
 let u=data.upgrades;
 let m=MAPS[data.map];

 game={
  x:innerWidth/2,
  y:innerHeight*.73,
  v:0,
  angle:0,
  score:0,
  coins:0,
  dist:0,
  frame:0,
  road:innerWidth*m.width,
  traffic:[],
  marks:[],
  particles:[],
  snow:[],
  paused:false,
  over:false,
  combo:1,
  comboTimer:0,
  car:c,
  color:carColor(data.car),
  speed:c.speed+u.engine*.1,
  grip:(c.grip+u.tires*.1)*m.grip,
  drift:c.drift+u.drift*.13,
  map:m
 };

 for(let i=0;i<9;i++) {
  game.traffic.push({
   x:innerWidth/2+(Math.random()-.5)*game.road*.68,
   y:-i*250-100,
   v:1.3+Math.random()*2.5
  });
 }

 for(let i=0;i<90;i++) {
  game.snow.push({
   x:Math.random()*innerWidth,
   y:Math.random()*innerHeight,
   r:Math.random()*2+1,
   s:Math.random()*1.5+.4
  });
 }

 tick();
}

// STOP AND PAUSE

function stopGame() {
 if(raf)cancelAnimationFrame(raf);
 game=null;
}

function pause(v) {
 if(!game||game.over)return;

 game.paused=v;

 $("#pauseLayer").classList.toggle("hidden",!v);

 if(!v)tick();
}

// FINISH

function finish() {
 if(!game||game.over)return;

 let g=game;
 g.over=true;

 let bonus=Math.floor(g.score/250)+Math.floor(g.dist/500);

 g.coins+=bonus;
 data.coins+=g.coins;
 data.best=Math.max(data.best,Math.floor(g.score));
 data.totalDrift+=Math.floor(g.score);
 data.races++;

 data.xp+=Math.floor(g.score/10)+Math.floor(g.dist/30);

 while(data.xp>=data.level*100) {
  data.xp-=data.level*100;
  data.level++;
 }

 save();

 $("#finishScore").textContent=Math.floor(g.score);
 $("#finishCoins").textContent=g.coins;
 $("#finishDistance").textContent=Math.floor(g.dist)+" м";

 $("#finishLayer").classList.remove("hidden");
}

// GAME LOOP

function tick() {
 if(!game||game.paused||game.over)return;

 raf=requestAnimationFrame(tick);

 update();
 draw();
}

// PHYSICS AND GAME LOGIC

function update() {
 let g=game;

 g.frame++;

 let gas=down("w","arrowup","gas");
 let brake=down("s","arrowdown","brake");
 let left=down("a","arrowleft","left");
 let right=down("d","arrowright","right");
 let hand=down(" ","hand");

 let steer=(right?1:0)-(left?1:0);

 g.v+=gas?.16:-.018;

 if(brake)g.v-=.22;

 g.v=Math.max(0,Math.min(10*g.speed,g.v));

 let sens=data.settings.sensitivity/100;

 g.angle+=steer*(.018+g.v*.0032)*sens*(hand?1.8:1);
 g.angle*=.987+(g.grip*.004);

 let center=innerWidth/2+Math.sin(g.frame*.004)*innerWidth*.055;

 g.x+=Math.sin(g.angle)*g.v*2.15+steer*g.v*.16;
 g.x+=(center-g.x)*(.004+g.grip*.002);

 let L=center-g.road/2;
 let R=center+g.road/2;

 let off=g.x<L+24||g.x>R-24;

 if(off) {
  g.v*=.965;

  if(g.frame%5===0&&data.settings.particles) {
   g.particles.push({
    x:g.x,
    y:g.y+35,
    life:22,
    type:"snow"
   });
  }
 }

 let drifting=
  g.v>2.4 &&
  (hand||Math.abs(g.angle)>.13||Math.abs(steer)>.5);

 if(drifting) {
  g.comboTimer=90;

  g.combo=Math.min(5,1+Math.floor(g.score/700));

  let quality=Math.min(
   2.5,
   Math.abs(g.angle)*3+Math.abs(steer)*.7
  );

  g.score+=(g.v*.13+quality*g.v*.12)*g.drift*g.combo;

  if(g.frame%3===0) {
   g.marks.push({x:g.x-16,y:g.y+27,life:140});
   g.marks.push({x:g.x+16,y:g.y+27,life:140});
  }

  if(g.frame%7===0&&data.settings.particles) {
   g.particles.push({
    x:g.x+(Math.random()-.5)*40,
    y:g.y+35,
    life:34,
    type:"smoke"
   });
  }

 } else {
  g.comboTimer--;

  if(g.comboTimer<=0)g.combo=1;
 }

 g.dist+=g.v*.075;

 if(g.frame%110===0) {
  g.coins++;
  $("#raceCoins").textContent=g.coins;
 }

 // TRAFFIC

 g.traffic.forEach(t=>{
  t.y+=g.v+t.v*g.map.traffic;

  if(t.y>innerHeight+80) {
   t.y=-100-Math.random()*250;
   t.x=center+(Math.random()-.5)*g.road*.72;
  }

  if(
   Math.abs(t.x-g.x)<38 &&
   Math.abs(t.y-g.y)<62 &&
   g.v>2
  ) {
   g.v*=.45;
   g.score=Math.max(0,g.score-100);
   t.y=-150;
  }
 });

 // PARTICLES

 g.marks.forEach(m=>m.life--);
 g.marks=g.marks.filter(m=>m.life>0);

 g.particles.forEach(p=>{
  p.life--;
  p.y+=p.type==="snow"?2:1;
 });

 g.particles=g.particles.filter(p=>p.life>0);

 g.snow.forEach(s=>{
  s.y+=s.s+g.v*.1;

  if(s.y>innerHeight) {
   s.y=-5;
   s.x=Math.random()*innerWidth;
  }
 });

 // HUD

 $("#speed").textContent=Math.round(g.v*19);
 $("#score").textContent=Math.floor(g.score);
 $("#combo").textContent="КОМБО x"+g.combo;
 $("#distance").textContent=Math.floor(g.dist);
 $("#raceCoins").textContent=g.coins;

 if(g.dist>8500)finish();
}

// DRAW ROAD

function drawRoad(g,w,h) {
 let curve=Math.sin(g.frame*.004)*w*.055;
 let center=w/2+curve;
 let L=center-g.road/2;
 let R=center+g.road/2;

 let night=g.map.type==="city";

 ctx.fillStyle=night?"#17233e":"#e7f8fc";
 ctx.fillRect(0,0,w,h);

 // MOUNTAIN BACKGROUND

 if(g.map.type==="mountain") {
  for(let i=0;i<9;i++) {
   let yy=(i*140+g.frame*g.v*.7)%(h+180)-90;

   ctx.fillStyle="#d4edf4";
   ctx.beginPath();
   ctx.moveTo(0,yy+100);
   ctx.lineTo(70+i*29,yy-70);
   ctx.lineTo(170+i*34,yy+100);
   ctx.fill();
  }
 }

 // CITY BUILDINGS

 if(g.map.type==="city") {
  for(let i=0;i<10;i++) {
   let yy=(i*150+g.frame*g.v)%(h+180)-90;

   ctx.fillStyle=i%2?"#243858":"#30375c";

   ctx.fillRect(8,yy,Math.max(20,L-30),95);
   ctx.fillRect(R+25,yy+45,Math.max(20,w-R-30),100);

   ctx.fillStyle="#83e9ff";

   for(let j=0;j<4;j++) {
    ctx.fillRect(25+j*24,yy+15,5,7);
    ctx.fillRect(R+40+j*22,yy+60,5,7);
   }
  }
 }

 // SNOW AND ROAD

 ctx.fillStyle=
  g.map.type==="lake"?"#b7e8f5":
  night?"#25344d":"#f9feff";

 ctx.fillRect(0,0,L,h);
 ctx.fillRect(R,0,w-R,h);

 ctx.fillStyle=
  night?"#303a50":
  g.map.type==="lake"?"#a9d9e8":"#40596a";

 ctx.fillRect(L,0,g.road,h);

 ctx.fillStyle="#d8faff";
 ctx.fillRect(L+8,0,4,h);
 ctx.fillRect(R-12,0,4,h);

 ctx.strokeStyle=night?"#e8c9ff":"#eaf8fc";
 ctx.lineWidth=4;
 ctx.setLineDash([48,42]);
 ctx.lineDashOffset=-g.frame*g.v;

 ctx.beginPath();
 ctx.moveTo(center,0);
 ctx.lineTo(center,h);
 ctx.stroke();

 ctx.setLineDash([]);

 for(let i=0;i<22;i++) {
  let y=(i*95+g.frame*g.v*2)%(h+100)-50;

  ctx.fillStyle=night?"#67eaff":"#fff";

  ctx.beginPath();
  ctx.ellipse(L-15,y,28,17,0,0,7);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(R+15,y+28,29,18,0,0,7);
  ctx.fill();
 }

 return {center,L,R};
}

// DRAW CAR

function drawCar(x,y,color,angle=0,scale=1) {
 ctx.save();

 ctx.translate(x,y);
 ctx.rotate(angle);
 ctx.scale(scale,scale);

 ctx.fillStyle="#080d13";

 ctx.fillRect(-24,-34,9,22);
 ctx.fillRect(15,-34,9,22);
 ctx.fillRect(-24,16,9,22);
 ctx.fillRect(15,16,9,22);

 ctx.fillStyle=color;

 ctx.beginPath();
 ctx.roundRect(-19,-43,38,86,10);
 ctx.fill();

 ctx.fillStyle="#18374a";

 ctx.beginPath();
 ctx.roundRect(-14,-25,28,28,7);
 ctx.fill();

 ctx.fillStyle="#e9fbff";

 ctx.fillRect(-14,-39,9,5);
 ctx.fillRect(5,-39,9,5);

 ctx.fillStyle="#ff4657";

 ctx.fillRect(-14,34,8,4);
 ctx.fillRect(6,34,8,4);

 ctx.restore();
}

// RENDER FRAME

function draw() {
 let g=game;
 let w=innerWidth;
 let h=innerHeight;

 ctx.clearRect(0,0,w,h);

 drawRoad(g,w,h);

 // SKID MARKS

 g.marks.forEach(m=>{
  ctx.globalAlpha=m.life/140*.6;
  ctx.fillStyle="#111820";
  ctx.fillRect(m.x,m.y,5,19);
 });

 ctx.globalAlpha=1;

 // OTHER CARS

 g.traffic.forEach((t,i)=>{
  drawCar(
   t.x,
   t.y,
   ["#e5b84f","#e95a69","#dcecf3"][i%3],
   0,
   .9
  );
 });

 // SMOKE

 g.particles.forEach(p=>{
  ctx.globalAlpha=p.life/34*.35;
  ctx.fillStyle=p.type==="snow"?"#fff":"#d9e5e9";

  ctx.beginPath();
  ctx.arc(p.x,p.y,7+(34-p.life)*.35,0,7);
  ctx.fill();
 });

 ctx.globalAlpha=1;

 // SNOWFALL

 if(data.settings.particles) {
  g.snow.forEach(s=>{
   ctx.globalAlpha=.45;
   ctx.fillStyle="#fff";

   ctx.beginPath();
   ctx.arc(s.x,s.y,s.r,0,7);
   ctx.fill();
  });

  ctx.globalAlpha=1;
 }

 // PLAYER

 drawCar(g.x,g.y,g.color,g.angle*.75,1);
}

// MENU ANIMATION

function menuAnimation() {
 let c=$("#menuCanvas");
 let x=c.getContext("2d");

 c.width=innerWidth*devicePixelRatio;
 c.height=innerHeight*devicePixelRatio;

 x.setTransform(
  devicePixelRatio,0,0,
  devicePixelRatio,0,0
 );

 let t=0;

 cancelAnimationFrame(menuRaf);

 function frame() {
  if($("#menu").classList.contains("hidden"))return;

  menuRaf=requestAnimationFrame(frame);
  t++;

  let w=innerWidth;
  let h=innerHeight;

  x.clearRect(0,0,w,h);

  let gr=x.createLinearGradient(0,0,w,h);

  gr.addColorStop(0,"#bcebf5");
  gr.addColorStop(1,"#162e42");

  x.fillStyle=gr;
  x.fillRect(0,0,w,h);

  x.fillStyle="#344b5c";
  x.fillRect(w*.47,0,w*.38,h);

  x.strokeStyle="#e5fbff";
  x.lineWidth=5;
  x.setLineDash([50,42]);
  x.lineDashOffset=-t*2;

  x.beginPath();
  x.moveTo(w*.66,0);
  x.lineTo(w*.66,h);
  x.stroke();

  x.setLineDash([]);

  for(let i=0;i<3;i++) {
   let y=(t*2.5+i*260)%(h+120)-60;

   drawMenuCar(
    x,
    w*.66+Math.sin(t*.009+i)*30,
    y,
    ["#29c7e9","#ef5666","#f0c64e"][i]
   );
  }
 }

 frame();
}

function drawMenuCar(xctx,x,y,c) {
 xctx.save();

 xctx.translate(x,y);
 xctx.rotate(.08);

 xctx.fillStyle="#111";
 xctx.fillRect(-17,-30,34,60);

 xctx.fillStyle=c;
 xctx.fillRect(-14,-28,28,56);

 xctx.fillStyle="#193b50";
 xctx.fillRect(-10,-14,20,18);

 xctx.restore();
}

// BUTTONS

$("#raceButton").onclick=()=>startGame();
$("#mapRace").onclick=()=>startGame();

$("#pause").onclick=()=>pause(true);
$("#resume").onclick=()=>pause(false);

$("#restart").onclick=()=>startGame();

$("#exitRace").onclick=()=>{
 stopGame();
 screen("garage");
};

$("#finishGarage").onclick=()=>{
 stopGame();
 screen("garage");
};

$("#raceAgain").onclick=()=>startGame();

// INITIALIZE

wallet();
menuAnimation();
