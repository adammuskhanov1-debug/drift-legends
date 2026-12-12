import * as THREE from "three";

const $ = id => document.getElementById(id);
const SAVE_KEY = "drift_legends_complete_v3";

const defaults = {
  coins:12000, earned:0, selected:0, owned:[0],
  paint:{}, spoiler:{}, bodykit:{}, wheels:{},
  bestScore:0, bestDistance:0, overtakes:0,
  theme:"dark", quality:"high", drawDistance:"normal",
  trafficAmount:"normal", smokeSetting:"on", volume:70,
  driveSide:"right"
};

let data;
try {
  data = {...defaults,...JSON.parse(localStorage.getItem(SAVE_KEY)||"{}")};
} catch {
  data = {...defaults};
}
data={...defaults,...data};
for(const key of ["paint","spoiler","bodykit","wheels"]) data[key]={...(data[key]||{})};

function save() {
  localStorage.setItem(SAVE_KEY,JSON.stringify(data));
  $("coins").textContent=data.coins;
}

const cars = [
  {name:"Street Coupe",price:0,color:0xe83b32,speed:175,handling:72,power:70,shape:"coupe"},
  {name:"Sport GT",price:4500,color:0x2c8be8,speed:205,handling:78,power:82,shape:"sport"},
  {name:"Muscle V8",price:7000,color:0xe6a32b,speed:195,handling:65,power:95,shape:"muscle"},
  {name:"Racing XR",price:11000,color:0xeeeeee,speed:235,handling:90,power:94,shape:"race"},
  {name:"Hypercar",price:18000,color:0x9c55e8,speed:275,handling:94,power:100,shape:"hyper"},
  {name:"Drift King",price:24000,color:0x27c7a0,speed:245,handling:100,power:98,shape:"drift"},
  {name:"Apex RS",price:31000,color:0xff5b35,speed:285,handling:96,power:100,shape:"hyper"},
  {name:"Thunder S",price:36000,color:0x4d75ff,speed:295,handling:91,power:100,shape:"sport"},
  {name:"Phantom GT",price:42000,color:0xc8cbd2,speed:310,handling:98,power:100,shape:"race"}
];

const tracks = [
  {name:"Город",desc:"Ночные улицы и неон",sky:0x111b32,ground:0x252b32,road:0x303238,edge:0xf04438},
  {name:"Снежная долина",desc:"Скользкая зимняя дорога",sky:0x9ebbd3,ground:0xe5edf3,road:0x687986,edge:0xffffff},
  {name:"Пустыня",desc:"Жара и песчаные дюны",sky:0xf1b66d,ground:0xb88a50,road:0x45413c,edge:0xf4d18b},
  {name:"Лес",desc:"Дорога среди деревьев",sky:0x7ca6a0,ground:0x284d35,road:0x333c3a,edge:0xd6d3a0},
  {name:"Горы",desc:"Высокоскоростные повороты",sky:0x7891ad,ground:0x65717d,road:0x34373d,edge:0xd9dce3},
  {name:"Побережье",desc:"Трасса у моря",sky:0x6bb6dc,ground:0x287c8b,road:0x44494c,edge:0xf7f3e7},
  {name:"Неоновый мегаполис",desc:"Яркие огни и ночные небоскрёбы",sky:0x10152d,ground:0x171b2c,road:0x252a38,edge:0x27a8ff},
  {name:"Красный каньон",desc:"Скоростная дорога среди скал",sky:0xd98a62,ground:0x9b5138,road:0x39383a,edge:0xffc17d},
  {name:"Осенний парк",desc:"Золотые деревья и широкая трасса",sky:0xa7b9c3,ground:0x806344,road:0x343b3d,edge:0xe9a34b},
  {name:"Grand Prix Classic",desc:"Длинная стартовая прямая и быстрые повороты",sky:0x8ca9c2,ground:0x31533d,road:0x30343a,edge:0xe94b42,circuit:"classic"},
  {name:"Technical Ring",desc:"Связки медленных поворотов и короткие прямые",sky:0x9bb3c7,ground:0x435b46,road:0x30343a,edge:0xf0f0f0,circuit:"technical"},
  {name:"Coastal Grand Prix",desc:"Широкая скоростная трасса у побережья",sky:0x6bb6dc,ground:0x287c8b,road:0x34383d,edge:0xffd36a,circuit:"coastal"}
];

let renderer,scene,camera,clock;
let player,garageCar,road;
let traffic=[],scenery=[],particles=[];
let running=false,paused=false,mode="endless";
let selectedTrack=0,carIndex=0;
let speed=0,playerX=0,distance=0,score=0;
let runCoins=0,runOvertakes=0,elapsed=0,timeLeft=90;
let level=1,driftTime=0,spawnTimer=0;
let steer=0,gas=false,brake=false,drifting=false;
let toastTimer;
const keys={};
const ROAD_WIDTH=19;
const LANE_WIDTH=ROAD_WIDTH/4;
const LANE_CENTERS=[-7.125,-2.375,2.375,7.125];

const modeNames={
  endless:"БЕСКОНЕЧНЫЙ ЗАЕЗД",
  time:"ЗАЕЗД НА ВРЕМЯ",
  survival:"ВЫЖИВАНИЕ",
  police:"ПОГОНЯ ПОЛИЦИИ",
  kingCorners:"КОРОЛЬ ПОВОРОТОВ"
};

let policeCar=null,rivalCar=null,modeTarget=1000,runStartTime=0;
let driftScore=0,kingAngle=0,kingRadius=17;
let circuitCurve=null,circuitLength=1,circuitProgress=0,circuitLane=0;

function isCircuitTrack(){
  return running&&!!tracks[selectedTrack]?.circuit;
}
function isCircuitDrive(){
  return mode==="kingCorners"||isCircuitTrack();
}

let audioCtx=null,engineOsc=null,engineOsc2=null,engineGain=null,engineGain2=null;

function toast(message) {
  $("toast").textContent=message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$("toast").classList.remove("show"),1700);
}

function makeRenderer() {
  renderer=new THREE.WebGLRenderer({
    canvas:$("world"),
    antialias:data.quality!=="low"
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio,data.quality==="low"?1:1.5));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=data.quality==="high";
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
}

function makeScene(trackIndex) {
  scene=new THREE.Scene();
  const t=tracks[trackIndex];
  const nightMode=mode==="night"&&running;
  scene.background=new THREE.Color(nightMode?0x050914:t.sky);
  const fogEnd=data.drawDistance==="far"?280:data.drawDistance==="near"?115:190;
  scene.fog=new THREE.Fog(nightMode?0x050914:t.sky,35,fogEnd);

  camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,350);
  camera.position.set(playerX,6.4,11);
  camera.lookAt(0,0,-10);

  scene.add(new THREE.HemisphereLight(0xffffff,0x46505c,nightMode?.45:2));

  const sun=new THREE.DirectionalLight(0xffffff,2.2);
  sun.position.set(-8,16,8);
  if(nightMode) sun.intensity=.25;
  sun.castShadow=data.quality==="high";
  sun.shadow.mapSize.set(1024,1024);
  scene.add(sun);

  const ground=new THREE.Mesh(
    new THREE.PlaneGeometry(500,500),
    new THREE.MeshStandardMaterial({color:t.ground,roughness:1})
  );
  ground.rotation.x=-Math.PI/2;
  ground.position.set(0,-.12,-100);
  scene.add(ground);

  road=new THREE.Group();
  scene.add(road);

  if(mode==="kingCorners"&&running) {
    const loop=new THREE.Mesh(
      new THREE.RingGeometry(12,22,128),
      new THREE.MeshStandardMaterial({color:t.road,roughness:.9,side:THREE.DoubleSide})
    );
    loop.rotation.x=-Math.PI/2;
    loop.position.y=.015;
    road.add(loop);

    const innerIsland=new THREE.Mesh(
      new THREE.CircleGeometry(11.9,96),
      new THREE.MeshStandardMaterial({color:t.ground,roughness:1})
    );
    innerIsland.rotation.x=-Math.PI/2;
    innerIsland.position.y=.025;
    road.add(innerIsland);

    const loopEdgeMat=new THREE.MeshStandardMaterial({color:t.edge,side:THREE.DoubleSide});
    for(const radius of [12,22]) {
      const edge=new THREE.Mesh(
        new THREE.RingGeometry(radius-.16,radius+.16,128),
        loopEdgeMat
      );
      edge.rotation.x=-Math.PI/2;
      edge.position.y=.07;
      road.add(edge);
    }
  } else if(isCircuitTrack()) {
    buildCircuitRoad(t);
  } else {
    const roadMesh=new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH,340),
      new THREE.MeshStandardMaterial({color:t.road,roughness:.9})
    );
    roadMesh.rotation.x=-Math.PI/2;
    roadMesh.position.set(0,0,-140);
    road.add(roadMesh);

    const edgeMat=new THREE.MeshStandardMaterial({color:t.edge});
    [-ROAD_WIDTH/2-.25,ROAD_WIDTH/2+.25].forEach(x=>{
      const edge=new THREE.Mesh(new THREE.BoxGeometry(.5,.16,340),edgeMat);
      edge.position.set(x,.06,-140);
      road.add(edge);
    });

    const lineMat=new THREE.MeshStandardMaterial({color:0xe7e7e7});
    for(let z=20;z>-320;z-=12) {
      for(const x of [-LANE_WIDTH,0,LANE_WIDTH]) {
        const line=new THREE.Mesh(new THREE.BoxGeometry(.12,.03,5),lineMat);
        line.position.set(x,.025,z);
        road.add(line);
      }
    }

    // Центральная линия — только краска, физического разделителя нет.
    const centerStripe=new THREE.Mesh(
      new THREE.BoxGeometry(.12,.035,340),
      new THREE.MeshStandardMaterial({color:0xf2c94c})
    );
    centerStripe.position.set(0,.035,-140);
    road.add(centerStripe);

    const arrowShape=new THREE.Shape();
    arrowShape.moveTo(0,1.8);
    arrowShape.lineTo(-.48,.45);
    arrowShape.lineTo(-.18,.45);
    arrowShape.lineTo(-.18,-1.25);
    arrowShape.lineTo(.18,-1.25);
    arrowShape.lineTo(.18,.45);
    arrowShape.lineTo(.48,.45);
    arrowShape.closePath();

    const arrowGeometry=new THREE.ShapeGeometry(arrowShape);
    const arrowMaterial=new THREE.MeshBasicMaterial({
      color:0xd9e0e7,
      transparent:true,
      opacity:.48,
      side:THREE.DoubleSide
    });
    const rightSide=data.driveSide!=="left"?[2,3]:[0,1];

    for(let z=-25;z>-310;z-=58) {
      for(let lane=0;lane<4;lane++) {
        const arrow=new THREE.Mesh(arrowGeometry,arrowMaterial);
        arrow.rotation.x=-Math.PI/2;
        if(!rightSide.includes(lane)) arrow.rotation.y=Math.PI;
        arrow.position.set(LANE_CENTERS[lane],.045,z);
        arrow.userData.roadMark=true;
        road.add(arrow);
      }
    }
  }

  traffic=[];
  scenery=[];
  particles=[];
  addScenery(35);
}

function buildCircuitRoad(track) {
  const layouts={
    classic:[
      [-48,-28],[-12,-28],[20,-28],[35,-24],
      [42,-12],[42,13],[34,27],[17,31],
      [-4,29],[-23,27],[-40,17],[-48,2]
    ],
    technical:[
      [-34,-24],[-8,-24],[5,-20],[12,-10],
      [5,-2],[24,3],[30,15],[20,25],
      [2,24],[-8,15],[-23,18],[-32,8],[-28,-5]
    ],
    coastal:[
      [-58,-34],[-15,-34],[25,-34],[48,-25],
      [54,-5],[45,16],[28,32],[-4,34],
      [-35,29],[-53,12],[-58,-10]
    ]
  };

  const points=(layouts[track.circuit]||layouts.classic)
    .map(([x,z])=>new THREE.Vector3(x,0,z));

  circuitCurve=new THREE.CatmullRomCurve3(points,true,"catmullrom",.18);
  circuitLength=circuitCurve.getLength();
  circuitProgress=0;
  circuitLane=data.driveSide==="left"?-3.5:3.5;

  const segments=240,half=ROAD_WIDTH/2;
  const vertices=[],indices=[];

  for(let i=0;i<=segments;i++) {
    const u=i/segments;
    const pt=circuitCurve.getPointAt(u);
    const tan=circuitCurve.getTangentAt(u);
    const nx=-tan.z,nz=tan.x;

    vertices.push(
      pt.x+nx*half,.015,pt.z+nz*half,
      pt.x-nx*half,.015,pt.z-nz*half
    );

    if(i<segments) {
      const a=i*2,b=a+1,c=a+2,d=a+3;
      indices.push(a,b,c,b,d,c);
    }
  }

  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const asphalt=new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color:track.road,
      roughness:.92,
      side:THREE.DoubleSide
    })
  );
  road.add(asphalt);

  // Три разделительные линии нарисованы на асфальте и не имеют коллизии.
  const lineMaterial=new THREE.MeshBasicMaterial({
    color:0xe7e7e7,
    transparent:true,
    opacity:.8
  });

  for(const offset of [-LANE_WIDTH,0,LANE_WIDTH]) {
    for(let i=0;i<segments;i+=7) {
      const u=i/segments;
      const pt=circuitCurve.getPointAt(u);
      const tan=circuitCurve.getTangentAt(u);
      const nx=-tan.z,nz=tan.x;

      const mark=new THREE.Mesh(
        new THREE.BoxGeometry(.11,.025,2.2),
        lineMaterial
      );
      mark.position.set(pt.x+nx*offset,.045,pt.z+nz*offset);
      mark.rotation.y=Math.atan2(tan.x,tan.z);
      road.add(mark);
    }
  }

  // Стартовая линия.
  const start=circuitCurve.getPointAt(0);
  const tangent=circuitCurve.getTangentAt(0);
  const startLine=new THREE.Mesh(
    new THREE.BoxGeometry(ROAD_WIDTH,.045,1.25),
    new THREE.MeshBasicMaterial({color:0xf4f4f4})
  );
  startLine.position.set(start.x,.07,start.z);
  startLine.rotation.y=Math.atan2(tangent.x,tangent.z);
  road.add(startLine);

  // Красно-белые поребрики.
  const curbMatA=new THREE.MeshBasicMaterial({color:0xe94740});
  const curbMatB=new THREE.MeshBasicMaterial({color:0xf2f2f2});

  for(let i=0;i<segments;i+=4) {
    const u=i/segments;
    const pt=circuitCurve.getPointAt(u);
    const tan=circuitCurve.getTangentAt(u);
    const nx=-tan.z,nz=tan.x;

    for(const side of [-1,1]) {
      const curb=new THREE.Mesh(
        new THREE.BoxGeometry(2.1,.08,.65),
        ((i/4)%2)?curbMatA:curbMatB
      );
      curb.position.set(
        pt.x+nx*side*(half+.25),
        .055,
        pt.z+nz*side*(half+.25)
      );
      curb.rotation.y=Math.atan2(tan.x,tan.z);
      road.add(curb);
    }
  }
}

function createCar(index,custom=true) {
  const spec=cars[index];
  const group=new THREE.Group();

  const hex=custom&&data.paint[index]
    ?data.paint[index]
    :"#"+spec.color.toString(16).padStart(6,"0");

  const paint=new THREE.MeshStandardMaterial({
    color:hex,metalness:.55,roughness:.3
  });
  const dark=new THREE.MeshStandardMaterial({color:0x151a21});
  const glass=new THREE.MeshStandardMaterial({color:0x152b3e,metalness:.4,roughness:.2});
  const chrome=new THREE.MeshStandardMaterial({color:0x9ba8b7,metalness:.8,roughness:.2});

  function box(w,h,d,mat,x,y,z) {
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    m.position.set(x,y,z);
    m.castShadow=true;
    m.receiveShadow=true;
    group.add(m);
    return m;
  }

  let length=3.9,width=1.85,cabin=1.9;

  if(spec.shape==="muscle") {
    length=4.3;width=2;cabin=1.7;
  }
  if(spec.shape==="hyper") {
    length=4.5;width=2;cabin=1.5;
  }
  if(spec.shape==="race") {
    length=4.2;width=2.05;cabin=1.65;
  }
  if(spec.shape==="drift") {
    length=4.1;width=2;cabin=1.75;
  }

  box(width,.55,length,paint,0,.55,0);
  box(width*.87,.2,length*.78,dark,0,.36,0);
  box(width*.77,.65,cabin,glass,0,1.05,-.15);
  box(width*.94,.14,.35,paint,0,.76,-length/2+.15);
  box(width*.95,.12,.3,dark,0,.43,length/2-.15);

  const headlight=new THREE.MeshStandardMaterial({
    color:0xeaf6ff,
    emissive:0x8bbcff,
    emissiveIntensity:1.5
  });
  const tail=new THREE.MeshStandardMaterial({
    color:0xff2929,
    emissive:0xff1010,
    emissiveIntensity:1.3
  });

  [-.62,.62].forEach(x=>{
    box(.34,.12,.08,headlight,x,.62,-length/2-.02);
    box(.35,.13,.08,tail,x,.63,length/2+.02);
  });

  const wheelMat=new THREE.MeshStandardMaterial({color:0x090b0f});
  const wheelType=custom?Number(data.wheels[index]||0):0;
  const rimMat=new THREE.MeshStandardMaterial({
    color:wheelType===2?0xe5e5e5:wheelType===1?0xc58d42:0x59616d,
    metalness:.85,
    roughness:.25
  });

  const positions=[
    [-width/2-.03,.38,-length*.31],
    [width/2+.03,.38,-length*.31],
    [-width/2-.03,.38,length*.31],
    [width/2+.03,.38,length*.31]
  ];

  positions.forEach(([x,y,z])=>{
    const wheel=new THREE.Mesh(
      new THREE.CylinderGeometry(.39,.39,.22,16),
      wheelMat
    );
    wheel.rotation.z=Math.PI/2;
    wheel.position.set(x,y,z);
    wheel.castShadow=true;
    group.add(wheel);

    const rim=new THREE.Mesh(
      new THREE.CylinderGeometry(.2,.2,.235,12),
      rimMat
    );
    rim.rotation.z=Math.PI/2;
    rim.position.set(x,y,z);
    group.add(rim);
  });

  const spoiler=custom?Number(data.spoiler[index]||0):0;

  if(spoiler>0) {
    const h=spoiler===2?1.15:.9;
    box(.12,.48,.12,dark,-.65,h,length*.34);
    box(.12,.48,.12,dark,.65,h,length*.34);
    box(width*1.2,.12,.35,paint,0,h+.2,length*.34);
  }

  const kit=custom?Number(data.bodykit[index]||0):0;

  if(kit>0) {
    box(width*1.12,.16,.35,kit===2?chrome:dark,0,.36,-length*.35);
    box(width*1.1,.13,.3,kit===2?paint:dark,0,.34,length*.48);

    if(kit===2) {
      box(.13,.28,length*.65,dark,-width*.51,.5,0);
      box(.13,.28,length*.65,dark,width*.51,.5,0);
    }
  }

  if(spec.shape==="muscle") {
    box(.38,.12,1.1,dark,0,.87,-1.15);
    box(.08,.18,.7,chrome,0,.91,-1.3);
  }

  if(spec.shape==="race"||spec.shape==="drift") {
    box(width*1.15,.09,.45,dark,0,.32,-1.4);
  }

  if(spec.shape==="hyper") {
    box(.25,.1,1.1,chrome,0,.86,-1.25);
  }

  group.userData.spec=spec;
  return group;
}

function addScenery(count) {
  const treeMat=new THREE.MeshStandardMaterial({
    color:selectedTrack===1?0xe6f0f5:
      selectedTrack===2?0x9a713e:0x28583a
  });
  const trunkMat=new THREE.MeshStandardMaterial({color:0x51402f});
  const buildingMat=new THREE.MeshStandardMaterial({color:0x566171});

  for(let i=0;i<count;i++) {
    const z=15-i*10;

    for(const side of [-1,1]) {
      const x=side*(11+Math.random()*9);
      let obj;

      if(selectedTrack===0||selectedTrack===6) {
        obj=new THREE.Mesh(
          new THREE.BoxGeometry(3+Math.random()*3,5+Math.random()*15,3),
          buildingMat
        );
        obj.position.set(x,obj.geometry.parameters.height/2-.1,z);
      } else if(selectedTrack===2) {
        obj=new THREE.Mesh(
          new THREE.ConeGeometry(2+Math.random()*2,3+Math.random()*5,5),
          treeMat
        );
        obj.position.set(x,1.5,z);
      } else {
        const trunk=new THREE.Mesh(
          new THREE.CylinderGeometry(.18,.28,1.5,7),
          trunkMat
        );
        trunk.position.set(x,.75,z);
        scene.add(trunk);
        scenery.push(trunk);

        obj=new THREE.Mesh(
          new THREE.ConeGeometry(1.3,3.5,7),
          treeMat
        );
        obj.position.set(x,3,z);
      }

      obj.castShadow=true;
      scene.add(obj);
      scenery.push(obj);
    }
  }
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(el=>el.classList.add("hidden"));
  if(id) $(id).classList.remove("hidden");
  $("gameHUD").classList.add("hidden");
}

function showGarage() {
  carIndex=data.selected;
  showScreen("garageScreen");
  updateGarage();
}

function updateGarage() {
  const c=cars[carIndex];

  $("carName").textContent=c.name;
  $("carPrice").textContent=data.owned.includes(carIndex)
    ?"УЖЕ В ГАРАЖЕ"
    :"ЦЕНА: "+c.price.toLocaleString()+" 🪙";

  $("buyCar").textContent=data.owned.includes(carIndex)
    ?(data.selected===carIndex?"ВЫБРАНА":"ВЫБРАТЬ МАШИНУ")
    :"КУПИТЬ ЗА "+c.price.toLocaleString()+" 🪙";

  $("carStats").innerHTML=`
    <div class="stat"><small>СКОРОСТЬ</small><b>${c.speed}</b></div>
    <div class="stat"><small>УПРАВЛЕНИЕ</small><b>${c.handling}</b></div>
    <div class="stat"><small>МОЩНОСТЬ</small><b>${c.power}</b></div>`;

  $("paint").value=data.paint[carIndex]||
    "#"+c.color.toString(16).padStart(6,"0");
  $("spoiler").value=data.spoiler[carIndex]||"0";
  $("bodykit").value=data.bodykit[carIndex]||"0";
  $("wheels").value=data.wheels[carIndex]||"0";

  showGarage3D();
}

function showGarage3D() {
  makeScene(0);
  road.visible=false;

  const ground=scene.children.find(o=>
    o.geometry&&o.geometry.type==="PlaneGeometry"
  );
  if(ground) ground.visible=true;

  scenery.forEach(o=>o.visible=false);

  garageCar=createCar(carIndex);
  garageCar.position.set(0,0,0);
  garageCar.rotation.y=-.45;
  scene.add(garageCar);

  camera.position.set(7,4.5,8);
  camera.lookAt(0,.5,0);
}

function refreshGarageCar() {
  if(garageCar) scene.remove(garageCar);

  garageCar=createCar(carIndex);
  garageCar.position.set(0,0,0);
  garageCar.rotation.y=-.45;
  scene.add(garageCar);
}

function showTracks() {
  $("trackList").innerHTML="";

  tracks.forEach((t,i)=>{
    const button=document.createElement("button");
    button.className="track-card"+(i===selectedTrack?" active":"");
    button.innerHTML=`<b>${t.name}</b><span>${t.desc}</span>`;

    button.onclick=()=>{
      selectedTrack=i;
      showTracks();
    };

    $("trackList").appendChild(button);
  });
}

function ensureEngineAudio() {
  try {
    if(!audioCtx) {
      audioCtx=new (window.AudioContext||window.webkitAudioContext)();
      engineOsc=audioCtx.createOscillator();
      engineOsc2=audioCtx.createOscillator();
      engineGain=audioCtx.createGain();
      engineGain2=audioCtx.createGain();
      engineOsc.type="sawtooth";
      engineOsc2.type="triangle";
      engineOsc.frequency.value=48;
      engineOsc2.frequency.value=96;
      engineGain.gain.value=0;
      engineGain2.gain.value=0;
      engineOsc.connect(engineGain);
      engineOsc2.connect(engineGain2);
      engineGain.connect(audioCtx.destination);
      engineGain2.connect(audioCtx.destination);
      engineOsc.start();
      engineOsc2.start();
    }
    if(audioCtx.state==="suspended") audioCtx.resume();
  } catch(e) {
    // Звук необязателен — игра продолжает работать и без него.
  }
}

function setEngineAudio(active=true) {
  if(!engineGain||!audioCtx) return;
  const volume=(Number(data.volume??70)/100)*.026;
  engineGain.gain.setTargetAtTime(active?volume:0,audioCtx.currentTime,.12);
  engineGain2.gain.setTargetAtTime(active?volume*.32:0,audioCtx.currentTime,.12);
}

function startGame(selectedMode=mode) {
  ensureEngineAudio();
  setEngineAudio(true);

  mode=selectedMode;
  running=true;
  paused=false;

  speed=0;
  data.driveSide=data.driveSide||"right";
  playerX=data.driveSide==="right"?7.125:-7.125;
  distance=0;
  score=0;
  runCoins=0;
  runOvertakes=0;
  elapsed=0;

  timeLeft=(mode==="endless")?180:
    (mode==="time"||mode==="survival"||mode==="police"||mode==="kingCorners")?90:120;

  modeTarget=mode==="survival"?0:
    mode==="police"?900:
    mode==="kingCorners"?1800:0;

  policeCar=null;
  rivalCar=null;
  runStartTime=0;
  driftScore=0;
  kingAngle=0;
  kingRadius=17;
  circuitCurve=null;
  circuitProgress=0;
  circuitLane=data.driveSide==="right"?3.5:-3.5;
  level=1;
  driftTime=0;
  spawnTimer=0;
  steer=0;
  gas=false;
  brake=false;
  drifting=false;

  makeScene(selectedTrack);

  player=createCar(data.selected);

  if(mode==="kingCorners") {
    playerX=0;
    player.position.set(0,0,kingRadius);
    player.rotation.y=-Math.PI/2;
    camera.position.set(0,7,kingRadius+11);
    camera.lookAt(0,0,0);
  } else if(isCircuitTrack()&&circuitCurve) {
    const pt=circuitCurve.getPointAt(0);
    const tan=circuitCurve.getTangentAt(0);
    const nx=-tan.z,nz=tan.x;

    player.position.set(
      pt.x+nx*circuitLane,
      0,
      pt.z+nz*circuitLane
    );
    player.rotation.y=Math.atan2(-tan.x,-tan.z);
    camera.position.set(
      player.position.x-tan.x*10,
      6.5,
      player.position.z-tan.z*10
    );
    camera.lookAt(player.position.x,0,player.position.z);
  } else {
    player.position.set(playerX,0,0);
    camera.position.set(playerX,6.4,11);
    camera.lookAt(0,0,-10);
  }

  scene.add(player);

  showScreen(null);
  $("gameHUD").classList.remove("hidden");

  $("timerLabel").classList.toggle(
    "hidden",
    !["time","survival","police","kingCorners"].includes(mode)
  );

  $("modeHint").textContent=modeNames[mode]||"";

  if(mode==="kingCorners") toast("КРУГОВАЯ ТРАССА · НАБИРАЙ ОЧКИ ДРИФТОМ");
  if(mode==="police") toast("ПОЛИЦИЯ УЖЕ ИЩЕТ ТЕБЯ!");

  $("pauseScreen").classList.add("hidden");
  $("resultScreen").classList.add("hidden");

  clock.getDelta();
}

function spawnTraffic() {
  const playerRight=data.driveSide!=="left";
  const ownLanes=playerRight?[2,3]:[0,1];
  const oppositeLanes=playerRight?[0,1]:[2,3];
  const oncoming=Math.random()<.38;
  const lanes=oncoming?oppositeLanes:ownLanes;
  const laneIndex=lanes[Math.floor(Math.random()*lanes.length)];

  const npc=createCar(Math.floor(Math.random()*cars.length),false);
  npc.scale.set(.92,.92,.92);
  npc.position.set(
    LANE_CENTERS[laneIndex],
    0,
    oncoming?-115-Math.random()*25:-90-Math.random()*30
  );
  npc.userData.speed=oncoming?25+Math.random()*25:8+Math.random()*15;
  npc.userData.passed=false;
  npc.userData.oncoming=oncoming;

  scene.add(npc);
  traffic.push(npc);
}

function addSmoke() {
  if(data.smokeSetting==="off"||particles.length>90) return;

  const material=new THREE.MeshBasicMaterial({
    color:0xc9cdd2,
    transparent:true,
    opacity:.28
  });

  const smoke=new THREE.Mesh(
    new THREE.SphereGeometry(.17+Math.random()*.15,7,6),
    material
  );

  smoke.position.set(
    playerX+(Math.random()-.5)*1.2,
    .65,
    1.8+Math.random()
  );

  scene.add(smoke);
  particles.push({mesh:smoke,life:1.2,smoke:true});
}

function addDriftMark() {
  if(particles.length>90) return;

  const material=new THREE.MeshBasicMaterial({
    color:0x202020,
    transparent:true,
    opacity:.45
  });

  [-.62,.62].forEach(x=>{
    const mark=new THREE.Mesh(
      new THREE.PlaneGeometry(.13,1.1),
      material
    );

    mark.rotation.x=-Math.PI/2;
    mark.position.set(playerX+x,.025,1.5);
    scene.add(mark);
    particles.push({mesh:mark,life:3,smoke:false});
  });
}

function finishRun(reason) {
  if(!running) return;

  setEngineAudio(false);
  running=false;

  data.coins+=runCoins;
  data.earned+=runCoins;
  data.bestScore=Math.max(data.bestScore,Math.floor(score));
  data.bestDistance=Math.max(data.bestDistance,Math.floor(distance));
  data.overtakes+=runOvertakes;

  save();

  $("resultTitle").textContent=reason;
  $("finalScore").textContent=Math.floor(score).toLocaleString();
  $("resultInfo").textContent=
    `Дистанция: ${Math.floor(distance)} м · Время: ${elapsed.toFixed(1)} с · Обгоны: ${runOvertakes} · Монеты: ${runCoins}`;

  $("gameHUD").classList.add("hidden");
  $("resultScreen").classList.remove("hidden");
}

function updateHUD() {
  $("speed").textContent=Math.round(speed*3.6);
  $("score").textContent=Math.floor(score).toLocaleString();
  $("runCoins").textContent=runCoins;
  $("distance").textContent=Math.floor(distance)+" м";
  $("levelLabel").textContent="УРОВЕНЬ "+level;

  if(["time","survival","police","kingCorners"].includes(mode)) {
    $("timerLabel").textContent=Math.ceil(timeLeft);
  }
}

function updateGame(dt) {
  if(!running||paused) return;

  elapsed+=dt;

  if(engineOsc&&audioCtx) {
    const rpm=42+speed*2.25;
    engineOsc.frequency.setTargetAtTime(rpm,audioCtx.currentTime,.07);
    const secondTone=mode==="police"
      ?620+Math.sin(elapsed*8)*150
      :rpm*2.02;
    engineOsc2.frequency.setTargetAtTime(secondTone,audioCtx.currentTime,.09);
    setEngineAudio(true);
  }

  if(["time","survival","police","kingCorners"].includes(mode)) {
    timeLeft-=dt;

    if(timeLeft<=0) {
      timeLeft=0;
      finishRun(
        mode==="survival"?"ТЫ ВЫЖИЛ!":
        mode==="police"?"ПОЛИЦИЯ НЕ ОТСТАЛА!":
        mode==="kingCorners"
          ?"ЗАЕЗД ОКОНЧЕН · ОЧКИ ДРИФТА: "+Math.floor(driftScore)
          :"ЗАЕЗД ОКОНЧЕН!"
      );
      return;
    }
  }

  const spec=cars[data.selected];
  const maxSpeed=spec.speed/3.6;

  if(gas||keys.ArrowUp||keys.KeyW) speed+=25*dt;
  else speed-=6*dt;

  if(brake||keys.ArrowDown||keys.KeyS) speed-=42*dt;

  speed=THREE.MathUtils.clamp(speed,0,maxSpeed);

  let input=steer;
  if(keys.ArrowLeft||keys.KeyA) input-=1;
  if(keys.ArrowRight||keys.KeyD) input+=1;
  input=THREE.MathUtils.clamp(input,-1,1);

  const isDrifting=drifting||keys.Space;
  const driftFactor=isDrifting?1.8:1;
  const turnRate=.085+spec.handling/1000;

  if(mode==="kingCorners") {
    kingRadius=THREE.MathUtils.clamp(
      kingRadius+input*dt*4,
      13.2,
      20.8
    );

    kingAngle-=((speed/Math.max(maxSpeed,1))*2.2)*dt;
    playerX=Math.sin(kingAngle)*kingRadius;
    player.position.set(
      playerX,
      0,
      Math.cos(kingAngle)*kingRadius
    );
    player.rotation.y=kingAngle+Math.PI/2-input*(isDrifting?.28:.08);
    player.rotation.z=-input*(isDrifting?.13:.025);
  } else if(isCircuitTrack()&&circuitCurve) {
    circuitLane=THREE.MathUtils.clamp(
      circuitLane+input*dt*5*driftFactor,
      -ROAD_WIDTH/2+1.3,
      ROAD_WIDTH/2-1.3
    );

    circuitProgress=(
      circuitProgress+(speed*dt/Math.max(circuitLength,1))
    )%1;

    const pt=circuitCurve.getPointAt(circuitProgress);
    const tan=circuitCurve.getTangentAt(circuitProgress);
    const nx=-tan.z,nz=tan.x;

    playerX=pt.x+nx*circuitLane;
    player.position.set(
      playerX,
      0,
      pt.z+nz*circuitLane
    );

    player.rotation.y=Math.atan2(-tan.x,-tan.z)-input*(isDrifting?.16:.035);
    player.rotation.z=-input*(isDrifting?.12:.025);
  } else {
    playerX+=input*turnRate*driftFactor*
      (speed/Math.max(maxSpeed,1))*dt*18;

    // Четыре полосы свободны для движения и обгона.
    // Центральная линия не является препятствием.
    playerX=THREE.MathUtils.clamp(
      playerX,
      -ROAD_WIDTH/2+1,
      ROAD_WIDTH/2-1
    );

    const targetAngle=-input*(isDrifting?.42:.13);
    player.rotation.y=THREE.MathUtils.lerp(
      player.rotation.y,
      targetAngle,
      dt*5
    );
    player.position.x=THREE.MathUtils.lerp(
      player.position.x,
      playerX,
      dt*8
    );
    player.rotation.z=THREE.MathUtils.lerp(
      player.rotation.z,
      -input*(isDrifting?.12:.025),
      dt*5
    );
  }

  const forward=speed*dt;
  distance+=forward;
  score+=forward*(isDrifting?1.5:.35);

  if(isDrifting&&speed>10&&Math.abs(input)>.25) {
    driftTime+=dt;
    score+=dt*28;

    if(mode==="kingCorners") {
      driftScore+=dt*(speed*2.2+Math.abs(input)*35);
    }

    addSmoke();

    if(Math.floor(driftTime/2)>Math.floor((driftTime-dt)/2)) {
      runCoins+=2;
      toast("+2 монеты за дрифт!");
    }

    if(Math.random()<.55) addDriftMark();
  } else {
    driftTime=Math.max(0,driftTime-dt*2);
  }

  // Движение разметки прямой дороги.
  if(!isCircuitDrive()) {
    road.children.forEach(obj=>{
      if(obj.position.y===.025||obj.userData.roadMark) {
        obj.position.z+=speed*dt;
        if(obj.position.z>20) obj.position.z-=340;
      }
    });
  }

  spawnTimer-=dt;

  if(!isCircuitDrive()&&spawnTimer<=0) {
    const trafficFactor=data.trafficAmount==="high"
      ?1.45
      :data.trafficAmount==="low"?.68:1;

    spawnTraffic();
    spawnTimer=Math.max(.55,(2.35-speed*.018)/trafficFactor);
  }

  for(let i=traffic.length-1;i>=0;i--) {
    const npc=traffic[i];

    npc.position.z+=(
      npc.userData.oncoming
        ?speed+npc.userData.speed
        :Math.max(2,speed-npc.userData.speed)
    )*dt;

    if(
      Math.abs(npc.position.z-player.position.z)<2.8&&
      Math.abs(npc.position.x-player.position.x)<1.8
    ) {
      finishRun("АВАРИЯ!");
      return;
    }

    if(!npc.userData.oncoming&&!npc.userData.passed&&npc.position.z>3) {
      npc.userData.passed=true;
      runOvertakes++;
      score+=100;
      runCoins+=4;
      toast("+4 монеты · Обгон!");
    }

    if(npc.position.z>18||npc.position.z< -155) {
      scene.remove(npc);
      traffic.splice(i,1);
    }
  }

  // На дороге нет физической перегородки между полосами.
  const roadEdge=!isCircuitDrive()&&
    Math.abs(playerX)>ROAD_WIDTH/2-1.15;

  if(roadEdge) {
    speed*=.92;
    score=Math.max(0,score-2);
    playerX=Math.sign(playerX)*(ROAD_WIDTH/2-1.15);
    toast("КРАЙ ДОРОГИ!");
  }

  if(!isCircuitDrive()) {
    scenery.forEach(obj=>{
      obj.position.z+=speed*dt;
      if(obj.position.z>25) obj.position.z-=350;
    });
  }

  for(let i=particles.length-1;i>=0;i--) {
    const p=particles[i];
    p.life-=dt;

    if(p.smoke) {
      p.mesh.position.y+=dt*.8;
      p.mesh.scale.multiplyScalar(1+dt*.5);
      p.mesh.material.opacity=Math.max(0,p.life*.22);
    }

    if(p.life<=0) {
      scene.remove(p.mesh);
      particles.splice(i,1);
    }
  }

  if(mode==="police"&&distance>120&&!policeCar) {
    policeCar=createCar(3,false);
    policeCar.scale.set(.88,.88,.88);
    policeCar.position.set(
      playerX+(data.driveSide==="left"?-2.4:2.4),
      0,
      60
    );

    const redLight=new THREE.Mesh(
      new THREE.BoxGeometry(.38,.16,.22),
      new THREE.MeshStandardMaterial({
        color:0xff2020,
        emissive:0xff0000,
        emissiveIntensity:2
      })
    );

    const blueLight=new THREE.Mesh(
      new THREE.BoxGeometry(.38,.16,.22),
      new THREE.MeshStandardMaterial({
        color:0x206bff,
        emissive:0x0044ff,
        emissiveIntensity:2
      })
    );

    redLight.position.set(-.25,1.58,0);
    blueLight.position.set(.25,1.58,0);
    policeCar.add(redLight,blueLight);
    policeCar.userData.redLight=redLight;
    policeCar.userData.blueLight=blueLight;
    scene.add(policeCar);
  }

  if(policeCar&&mode==="police") {
    policeCar.position.z-=dt*(speed*.92+12);
    policeCar.position.x=THREE.MathUtils.lerp(
      policeCar.position.x,
      playerX+Math.sin(elapsed*2)*.55,
      dt*.55
    );
    policeCar.rotation.y=Math.sin(elapsed*8)*.025;

    policeCar.userData.redLight.material.emissiveIntensity=
      1+Math.max(0,Math.sin(elapsed*12))*3;
    policeCar.userData.blueLight.material.emissiveIntensity=
      1+Math.max(0,Math.sin(elapsed*12+Math.PI))*3;

    if(
      Math.abs(policeCar.position.z)<3.5&&
      Math.abs(policeCar.position.x-playerX)<2
    ) {
      finishRun("ПОЛИЦИЯ ДОГНАЛА!");
      return;
    }
  }

  if(mode==="kingCorners"&&driftScore>=modeTarget) {
    finishRun("ТЫ КОРОЛЬ ПОВОРОТОВ!");
    return;
  }

  if(mode==="police"&&distance>=modeTarget) {
    finishRun("ТЫ УШЁЛ ОТ ПОЛИЦИИ!");
    return;
  }

  const newLevel=1+Math.floor(distance/500);

  if(newLevel>level) {
    level=newLevel;
    runCoins+=20;
    toast("НОВЫЙ УРОВЕНЬ! +20 МОНЕТ");
  }

  if(mode==="kingCorners") {
    const behindX=Math.sin(kingAngle+Math.PI/2)*10;
    const behindZ=Math.cos(kingAngle+Math.PI/2)*10;

    camera.position.x=THREE.MathUtils.lerp(
      camera.position.x,
      player.position.x+behindX,
      dt*3
    );
    camera.position.z=THREE.MathUtils.lerp(
      camera.position.z,
      player.position.z+behindZ,
      dt*3
    );
    camera.position.y=7+Math.min(speed/100,1.2);
    camera.lookAt(0,0,0);
  } else if(isCircuitTrack()&&circuitCurve) {
    const tangent=circuitCurve.getTangentAt(circuitProgress);

    camera.position.x=THREE.MathUtils.lerp(
      camera.position.x,
      player.position.x-tangent.x*10,
      dt*3
    );
    camera.position.z=THREE.MathUtils.lerp(
      camera.position.z,
      player.position.z-tangent.z*10,
      dt*3
    );
    camera.position.y=6.5+Math.min(speed/100,1.2);
    camera.lookAt(player.position.x,0,player.position.z);
  } else {
    camera.position.x=THREE.MathUtils.lerp(
      camera.position.x,
      playerX*.28,
      dt*2
    );
    camera.position.y=6.4+Math.min(speed/100,1.5);
    camera.lookAt(playerX*.25,.3,-10);
  }

  updateHUD();
}

function pauseGame() {
  if(!running) return;
  setEngineAudio(false);
  paused=true;
  $("pauseScreen").classList.remove("hidden");
}

function resumeGame() {
  paused=false;
  setEngineAudio(true);
  $("pauseScreen").classList.add("hidden");
  clock.getDelta();
}

function updateRecords() {
  $("bestScore").textContent=data.bestScore.toLocaleString();
  $("bestDistance").textContent=data.bestDistance.toLocaleString()+" м";
  $("totalEarned").textContent=data.earned.toLocaleString();
  $("totalOvertakes").textContent=data.overtakes.toLocaleString();
}

function holdButton(id,setter) {
  const button=$(id);

  button.addEventListener("pointerdown",e=>{
    e.preventDefault();
    setter(true);
  });

  ["pointerup","pointerleave","pointercancel"].forEach(event=>{
    button.addEventListener(event,e=>{
      e.preventDefault();
      setter(false);
    });
  });
}

function bindUI() {
  $("playBtn").onclick=()=>showScreen("modeScreen");

  document.querySelectorAll("[data-screen]").forEach(button=>{
    button.onclick=()=>{
      const target=button.dataset.screen;

      if(target==="garageScreen") showGarage();

      if(target==="trackScreen") {
        showTracks();
        showScreen(target);
      }

      if(target==="recordsScreen") {
        updateRecords();
        showScreen(target);
      }

      if(target==="settingsScreen") showScreen(target);
    };
  });

  document.querySelectorAll(".back").forEach(button=>{
    button.onclick=()=>showScreen("mainMenu");
  });

  $("prevCar").onclick=()=>{
    carIndex=(carIndex+cars.length-1)%cars.length;
    updateGarage();
  };

  $("nextCar").onclick=()=>{
    carIndex=(carIndex+1)%cars.length;
    updateGarage();
  };

  $("buyCar").onclick=()=>{
    const car=cars[carIndex];

    if(!data.owned.includes(carIndex)) {
      if(data.coins<car.price) {
        toast("Не хватает монет!");
        return;
      }

      data.coins-=car.price;
      data.owned.push(carIndex);
      toast("МАШИНА КУПЛЕНА!");
    }

    data.selected=carIndex;
    save();
    updateGarage();
  };

  $("saveTune").onclick=()=>{
    if(!data.owned.includes(carIndex)) {
      toast("Сначала купи эту машину!");
      return;
    }

    const selections={
      spoiler:Number($("spoiler").value),
      bodykit:Number($("bodykit").value),
      wheels:Number($("wheels").value)
    };

    const costs={
      spoiler:[0,700,1600],
      bodykit:[0,900,1900],
      wheels:[0,600,1300]
    };

    let bill=0;

    for(const [part,value] of Object.entries(selections)) {
      if(value>Number(data[part][carIndex]||0)) {
        bill+=costs[part][value];
      }
    }

    if(data.coins<bill) {
      toast("Не хватает монет на детали!");
      return;
    }

    data.coins-=bill;
    data.paint[carIndex]=$("paint").value;

    for(const [part,value] of Object.entries(selections)) {
      data[part][carIndex]=String(value);
    }

    save();
    refreshGarageCar();
    toast(bill
      ?`ТЮНИНГ УСТАНОВЛЕН · −${bill} 🪙`
      :"ТЮНИНГ ПРИМЕНЁН!"
    );
  };

  $("trackPlay").onclick=()=>showScreen("modeScreen");

  $("driveSide").onchange=()=>{
    data.driveSide=$("driveSide").value;
    save();
  };

  // Оставляем только пять режимов с отдельными задачами.
  const workingModes=new Set([
    "endless",
    "time",
    "survival",
    "police",
    "kingCorners"
  ]);

  document.querySelectorAll("[data-mode]").forEach(button=>{
    if(!workingModes.has(button.dataset.mode)) {
      button.remove();
      return;
    }

    button.onclick=()=>{
      data.driveSide=$("driveSide").value;
      save();
      startGame(button.dataset.mode);
    };
  });

  $("pauseBtn").onclick=pauseGame;
  $("resumeBtn").onclick=resumeGame;

  $("quitBtn").onclick=()=>{
    setEngineAudio(false);
    running=false;
    paused=false;
    showScreen("mainMenu");
  };

  $("againBtn").onclick=()=>startGame(mode);

  $("menuBtn").onclick=()=>{
    setEngineAudio(false);
    running=false;
    showScreen("mainMenu");
  };

  $("theme").value=data.theme;
  $("quality").value=data.quality;
  $("drawDistance").value=data.drawDistance||"normal";
  $("trafficAmount").value=data.trafficAmount||"normal";
  $("smokeSetting").value=data.smokeSetting||"on";
  $("volume").value=data.volume??70;
  $("driveSide").value=data.driveSide||"right";

  $("saveSettings").onclick=()=>{
    data.theme=$("theme").value;
    data.quality=$("quality").value;
    data.drawDistance=$("drawDistance").value;
    data.trafficAmount=$("trafficAmount").value;
    data.smokeSetting=$("smokeSetting").value;
    data.volume=Number($("volume").value);
    setEngineAudio(running&&!paused);
    data.driveSide=$("driveSide").value;
    document.body.dataset.theme=data.theme;
    save();
    toast("НАСТРОЙКИ СОХРАНЕНЫ");
  };

  holdButton("gasBtn",v=>gas=v);
  holdButton("brakeBtn",v=>brake=v);
  holdButton("leftBtn",v=>steer=v?-1:0);
  holdButton("rightBtn",v=>steer=v?1:0);

  window.addEventListener("keydown",e=>{
    keys[e.code]=true;

    if(e.code==="Space") {
      drifting=true;
      e.preventDefault();
    }

    if(e.code==="Escape"&&running) {
      paused?resumeGame():pauseGame();
    }
  });

  window.addEventListener("keyup",e=>{
    keys[e.code]=false;
    if(e.code==="Space") drifting=false;
  });

  window.addEventListener("blur",()=>{
    gas=false;
    brake=false;
    steer=0;
    drifting=false;
    Object.keys(keys).forEach(k=>keys[k]=false);
  });

  window.addEventListener("resize",()=>{
    if(!camera||!renderer) return;

    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);
  });
}

function animate() {
  requestAnimationFrame(animate);

  const dt=Math.min(clock.getDelta(),.04);

  if(running&&!paused) {
    updateGame(dt);
  } else if(garageCar) {
    garageCar.rotation.y+=dt*.22;
  }

  renderer.render(scene,camera);
}

function init() {
  makeRenderer();
  clock=new THREE.Clock();
  makeScene(0);

  const initialCar=createCar(data.selected);
  initialCar.position.set(0,0,0);
  scene.add(initialCar);

  bindUI();
  document.body.dataset.theme=data.theme;
  $("coins").textContent=data.coins;

  animate();
}

init();
