import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { OBJLoader } from './vendor/OBJLoader.js';
import { FBXLoader } from './vendor/FBXLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { weapons } from './config/weapons.js';
import { uploadedSkins } from './config/skin-files.js';
import { sounds } from './config/sounds.js';
import { maps, MAP_SCALE } from './config/maps.js';
import { difficulty } from './config/bots.js';
import { ACHIEVEMENTS, achievementProgress, rankFor, nextRank } from './config/achievements.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const touchDevice=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const MOBILE=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0||innerWidth<900;
const canvas=$('#world'),renderer=new THREE.WebGLRenderer({canvas,antialias:!MOBILE,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,MOBILE?1.35:2));
let __perfAcc=0,__perfN=0,__perfRatio=Math.min(devicePixelRatio,MOBILE?1.35:2);
function perfTick(dt){__perfAcc+=dt;__perfN++;
 if(__perfAcc<1.2)return;const avg=__perfAcc/__perfN;__perfAcc=0;__perfN=0;
 const cap=MOBILE?1.35:2,lo=MOBILE?0.75:1;
 if(avg>0.026&&__perfRatio>lo){__perfRatio=Math.max(lo,__perfRatio-0.15);renderer.setPixelRatio(__perfRatio)}
 else if(avg<0.014&&__perfRatio<cap){__perfRatio=Math.min(cap,__perfRatio+0.1);renderer.setPixelRatio(__perfRatio)}}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
let scene=new THREE.Scene(),menuAgent=null,camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.06,180),clock=new THREE.Clock();
const raycaster=new THREE.Raycaster(), loader=new GLTFLoader(),objLoader=new OBJLoader(),modelCache=new Map();
const skinTextures=new Map(),bulletDecals=[];const bulletHoleTexture=new THREE.TextureLoader().load('./assets/textures/bullet_hole_decal.png');bulletHoleTexture.colorSpace=THREE.SRGBColorSpace;let activeTeam='blue',activeCategory='Pistols',activeSkinTab='skins',previewRenderer=null,previewScene=null,previewCamera=null,previewObject=null,previewDrag=null,selectedInventory=null;const gear={armor:0,helmet:0,grenades:[]};
const saved=(()=>{try{return JSON.parse(localStorage.getItem('tactical-fps-v1')||'{}')}catch{return {}}})();
const INFINITE_CRYSTALS=true;
const defaults={weapon:'rif_ak47',skin:null,skinsByWeapon:{},loadouts:{blue:['pist_glock18','rif_ak47','smg_ump45','snip_awp','shot_nova'],red:['pist_glock18','rif_ak47','smg_ump45','snip_awp','shot_nova']},ownedSkins:[],cash:1100,credits:500,caseInventory:[],musicPacks:[0],dust:0,contracts:null,knifeModel:'melee_knife',statTrack:{},touchLayout:{},deviceMode:null,sensitivity:1,invert:false,fx:.8,ui:.7,music:.15,musicTrack:0,crosshair:{color:'#e9f0df',size:22,gap:4,thickness:2,dot:false,style:'cross-arcs',spreadEnabled:true},viewmodel:{x:0,y:0,z:0,rx:0,ry:0,rz:0,scale:1,preset:'default'},touchLayout:{},touch:{preset:'strace',scale:1,alpha:1,stick:1,dead:0.18,hidden:{}},stats:{totalKills:0,headshots:0,airKills:0,noscopeKills:0,roundsWon:0,matches:0,wins:0,defuses:0,plants:0,casesOpened:0,skinsOwned:0,legends:0,bestStreak:0,bombWins:0,weapon:{}}};
let prefs={...defaults,...saved,crosshair:{...defaults.crosshair,...(saved.crosshair||{})},stats:{...defaults.stats,...(saved.stats||{})},achievements:saved.achievements||[]}; if(prefs.weapon==='ak')prefs.weapon='rif_ak47';if(prefs.weapon==='glock')prefs.weapon='pist_glock18';if(!weapons.some(w=>w.id===prefs.weapon))prefs.weapon='rif_ak47'; if(!prefs.skinsByWeapon||typeof prefs.skinsByWeapon!=='object')prefs.skinsByWeapon={};if(prefs.skin&&uploadedSkins.some(s=>s.id===prefs.skin)&&!prefs.skinsByWeapon[uploadedSkins.find(s=>s.id===prefs.skin).weapon])prefs.skinsByWeapon[uploadedSkins.find(s=>s.id===prefs.skin).weapon]=prefs.skin;prefs.skin=null;if(typeof prefs.credits!=='number')prefs.credits=500;if(!Array.isArray(prefs.musicPacks))prefs.musicPacks=[0];if(!prefs.statTrack||typeof prefs.statTrack!=='object')prefs.statTrack={};if(!Array.isArray(prefs.caseInventory))prefs.caseInventory=[];if(!prefs.touchLayout||typeof prefs.touchLayout!=='object')prefs.touchLayout={};for(const team of ['blue','red'])if(!Array.isArray(prefs.loadouts?.[team])||prefs.loadouts[team].length!==5)prefs.loadouts[team]=defaults.loadouts[team].slice();if(!prefs.viewmodel||typeof prefs.viewmodel!=='object')prefs.viewmodel={...defaults.viewmodel};else prefs.viewmodel={...defaults.viewmodel,...prefs.viewmodel};
let audioCtx=null,state='menu',match=null,elapsed=0,keys={},player=null,bots=[],colliders=[],botMeshes=[],fxAudio=new Map(),toastTimer=0,respawnTimer=null,roundTimer=null,flashTimer=0,moveBlend=0,recoil=0,aim=false,mouseDown=false,lookYaw=0,lookPitch=0,weaponView=null,vmOffset=null,weaponDecor=null,actionProgress=0,actionType='',bombObject=null,touchMove={x:0,y:0},touchLook=null;
let vmKick={up:0,back:0,side:0},flameTex=null;
const KNIVES=[
 {id:'melee_knife',name:'Классический',url:'./uploads/knife.obj',kind:'obj',tipUp:true},
 {id:'melee_karambit',name:'Керамбит',url:'./uploads/knives/karambit.glb',kind:'glb',tipUp:false},
 {id:'melee_butterfly',name:'Бабочка',url:'./uploads/knives/butterfly.glb',kind:'glb',tipUp:true},
 {id:'melee_tactical',name:'Тактический',url:'./uploads/knives/tactical.fbx',kind:'fbx',tipUp:true},
 {id:'melee_kukri',name:'Кукри',url:'./uploads/knives/kukri.fbx',kind:'fbx',tipUp:true},
 {id:'melee_m9',name:'M9',url:'./uploads/knives/kukri.fbx',kind:'fbx',tipUp:true}
];
function activeKnife(){return KNIVES.find(k=>k.id===prefs.knifeModel)||KNIVES[0]}
function knifeCfg(){const k=activeKnife();return {...KNIFE_CFG,id:'melee_knife',name:'Knife',knife:true,knifeId:k.id,knifeName:k.name,obj:k.kind==='obj'?k.url:undefined,glb:k.kind==='glb'?k.url:undefined,fbx:k.kind==='fbx'?k.url:undefined}}
const KNIFE_CFG={id:'melee_knife',name:'Knife',category:'Нож',hud:'KNIFE',damage:58,rate:.52,mag:0,reserve:0,reload:0,range:2.7,spread:0,recoil:0,recovery:9,sound:'',offset:[.31,-.17,-.68],rotation:[0,Math.PI/2,0],scale:.34,knife:true,obj:'./uploads/knife.obj'};
const BOT_NAMES=['Viper','Kestrel','Nomad','Rook','Sable','Mako','Talon','Wraith','Brick','Onyx','Frost','Crow','Hazel','Dune','Kilo','Vega'];
const BOT_WEAPON_POOL=['rif_ak47','rif_m4a4','rif_galilar','rif_famas','smg_mp9','smg_ump45','smg_mac10','smg_mp7','shot_nova','shot_xm1014','snip_ssg08','pist_deagle'];
function botWeaponFor(index,team){const id=BOT_WEAPON_POOL[(index+(team==='blue'?0:5))%BOT_WEAPON_POOL.length];return weapons.find(w=>w.id===id)||weapons[0]}
function botNameFor(index,team){return BOT_NAMES[(index+(team==='blue'?0:7))%BOT_NAMES.length]+(index+1)}
const WEAPON_GLYPHS={PISTOL:'M6 3h11v4h-3l-2 5H9L8 7H2z',SMG:'M2 4h15v3h-3l-2 4H7L6 7H2z',RIFLE:'M1 4h19v3h-4l-2 4H9L7 7H1z',SNIPER:'M1 4h20v3h-5l-2 4h-4l-2-4H1zM9 1h4v3H9z',SHOTGUN:'M1 4h17v4h-5l-2 3H7L6 8H1z',HEAVY:'M1 3h18v4h-5l-2 4H8L6 7H1z',KNIFE:'M4 6h11l4-3v6l-4 1H4z'};
function weaponGlyph(name){if(name==='Knife'||name==='Нож')return '<svg viewBox="0 0 24 12" aria-hidden="true"><path d="'+(WEAPON_GLYPHS.KNIFE)+'"/></svg>';const w=weapons.find(x=>x.name===name),hud=w?w.hud:'RIFLE';return '<svg viewBox="0 0 24 12" aria-hidden="true"><path d="'+(WEAPON_GLYPHS[hud]||WEAPON_GLYPHS.RIFLE)+'"/></svg>'}
function pushKill(killerName,victimName,weaponName,meta={}){const root=$('#killfeed');if(!root)return;const row=document.createElement('div');row.className='kill-row'+(meta.mine?' mine':'');const badges=(meta.hs?'<img class="kill-badge" src="./assets/ui/headshot.png" alt="HEADSHOT" title="Headshot">':'')+(meta.ns?'<img class="kill-badge" src="./assets/ui/no_scope.png" alt="NO SCOPE" title="No Scope">':'')+(meta.air?'<img class="kill-badge" src="./assets/ui/kill_in_air.png" alt="KILL IN AIR" title="Kill in Air">':'');row.innerHTML='<i class="wicon">'+weaponGlyph(weaponName)+'</i><b>'+killerName+'</b><span class="kw">'+weaponName+'</span>'+badges+'<b class="victim">'+victimName+'</b>';root.prepend(row);while(root.children.length>6)root.lastElementChild.remove();setTimeout(()=>row.classList.add('fade'),4200);setTimeout(()=>row.remove(),5000)}
function spreadRadius(cfg){if(prefs.crosshair?.spreadEnabled===false)return 0;const crouch=!!(keys.KeyC||keys.ControlLeft||keys.ControlRight);
 const air=player&&player.pos.y>1.72?3.4:1;
 const moving=moveBlend>.12?2.2:1;
 const run=(keys.ShiftLeft||keys.ShiftRight)?1.35:1;
 const stance=crouch?.42:1;
return cfg.spread*(aim?.35:1)*(cfg.id==='pist_revolver'&&!player?.fanFire?.32:1)*(player&&player.fanFire?5.5:1)*air*moving*run*stance*(mouseDown?1.12:1)}
function applySpread(dir,cfg){
  const n=(player.sprayIndex||0)+1,r=spreadRadius(cfg),right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);
  if(n<=1){dir.normalize();return}
  const ja=Math.random()*Math.PI*2,jr=Math.sqrt(Math.random())*r*(n<=5?.4:.62);
  let lift=0,sway=0;
  if(n<=5){lift=r*(0.34+n*0.2);sway=Math.sin(n*0.8)*r*0.12}
  else{lift=Math.sin(n*1.1)*r*0.07;sway=Math.sin(n*0.55+0.7)*r*0.6}
  dir.addScaledVector(up,lift+Math.sin(ja)*jr).addScaledVector(right,sway+Math.cos(ja)*jr).normalize();
}
function updateCrosshairSpread(cfg){
  // spread is measured once, then the single reticle builder turns it into pixels
  _chSpreadPx=aimSpreadPx();
  const g=crosshairLiveGap();
  if(Math.abs(g-_lastChGap)<0.35)return;
  _lastChGap=g;
  const el=$('#crosshair');if(el)el.innerHTML=crosshairHTML(g);
}
let _lastChGap=-1;
const WEAPON_KICK={
  deagle:{up:20,back:.1,side:.9,recover:8,cam:.12,yaw:.004},
  revolver:{up:22,back:.055,side:.85,recover:8,cam:.1,yaw:.004},
  pistol:{up:7,back:.03,side:.3,recover:12,cam:.022,yaw:.003},
  rifle:{up:5,back:.062,side:.38,recover:11,cam:.032,yaw:.0018},
  smg:{up:5,back:.042,side:.42,recover:13,cam:.024,yaw:.002},
  shotgun:{up:20,back:.095,side:1.25,recover:7,cam:.085,yaw:.005},
  sniper:{up:13,back:.06,side:.5,recover:6,cam:.065,yaw:.003},
  awp:{up:40,back:.14,side:.65,recover:4.2,cam:.3,yaw:.004},
  heavy:{up:6,back:.05,side:.55,recover:10,cam:.028,yaw:.0022}};
function kickFor(cfg){if(cfg.knife)return WEAPON_KICK.pistol;if(cfg.id==='pist_deagle')return WEAPON_KICK.deagle;if(cfg.id==='pist_revolver')return WEAPON_KICK.revolver;if(cfg.id==='snip_awp')return WEAPON_KICK.awp;if(cfg.hud==='PISTOL')return WEAPON_KICK.pistol;if(cfg.hud==='SNIPER')return WEAPON_KICK.sniper;if(cfg.hud==='SHOTGUN')return WEAPON_KICK.shotgun;if(cfg.hud==='SMG')return WEAPON_KICK.smg;if(cfg.hud==='HEAVY')return WEAPON_KICK.heavy;return WEAPON_KICK.rifle}
function addKick(cfg,scale=1){const k=kickFor(cfg),s=scale*(aim?.6:1);vmKick.up+=k.up*s;vmKick.back+=k.back*s;vmKick.side+=(Math.random()-.5)*2*k.side*s}
function activeSkinFor(cfg){return uploadedSkins.find(s=>s.id===prefs.skinsByWeapon?.[cfg.id])||null}
function disposeNode(node){node.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()})}
function buildHands(cfg){const root=new THREE.Group(),skinMat=new THREE.MeshStandardMaterial({color:0xc9a184,roughness:.86,metalness:.02}),sleeveMat=new THREE.MeshStandardMaterial({color:0x2c353a,roughness:.82});
const mk=side=>{const g=new THREE.Group(),fore=new THREE.Mesh(new THREE.BoxGeometry(.082,.082,.26),sleeveMat);fore.position.z=.125;const cuff=new THREE.Mesh(new THREE.BoxGeometry(.098,.098,.055),sleeveMat);cuff.position.z=.01;const palm=new THREE.Mesh(new THREE.BoxGeometry(.082,.064,.115),skinMat);palm.position.z=-.075;
const fingers=new THREE.Group();fingers.position.set(0,-.008,-.128);
for(let fi=0;fi<3;fi++){const base=new THREE.Group();base.position.set((fi-1)*.027,0,0);base.rotation.x=-.85;const seg1=new THREE.Mesh(new THREE.BoxGeometry(.022,.02,.046),skinMat);seg1.position.z=-.022;const tip=new THREE.Group();tip.position.z=-.045;tip.rotation.x=-1.0;const seg2=new THREE.Mesh(new THREE.BoxGeometry(.02,.018,.04),skinMat);seg2.position.z=-.02;tip.add(seg2);base.add(seg1,tip);fingers.add(base)}
const thumb=new THREE.Mesh(new THREE.BoxGeometry(.026,.024,.072),skinMat);thumb.position.set(side*.052,.004,-.052);thumb.rotation.set(.35,side*.55,0);
g.add(fore,cuff,palm,fingers,thumb);return g};
const right=mk(1),left=mk(-1),o=cfg.offset,pistol=cfg.hud==='PISTOL'||cfg.hud==='KNIFE';
right.position.set(o[0]+.015,o[1]+(pistol?.112:-.085),o[2]+(pistol?.12:.17));right.rotation.x=pistol?-.3:-.22;
left.position.set(o[0]-(pistol?.068:.115),o[1]+(pistol?.082:.018),o[2]+(pistol?.078:-.2));left.rotation.x=pistol?-.36:-.14;left.rotation.z=pistol?.18:.09;left.rotation.y=pistol?.14:.07;
root.add(right,left);right.userData.base=right.position.clone();right.userData.rot=right.rotation.clone();left.userData.base=left.position.clone();left.userData.rot=left.rotation.clone();root.position.set(0,0,0);root.rotation.set(0,0,0);
return {root,left,right}}
let tracers=[],tagTimer=0,stepAt=0;

/* ==================== NEW ARMS · arms.fbx (rigged, 108 bones) ====================
   Real skinned hands replace the box-built ones. Bones are driven procedurally:
   idle sway, finger curl, left-hand support and per-weapon inspect/reload poses.
   Every knife gets its own inspect profile — no shared animation. */
const ARMS_URL='./assets/arms/arms.fbx';
const ARMS_TEX={a:'./assets/arms/textures/T_arms_A.png',n:'./assets/arms/textures/T_arms_N.png',o:'./assets/arms/textures/T_arms_AORM.png'};
const armsCache={loading:null,ready:null,failed:false};
const ARM_KEYS=['thumb1','thumb2','thumb3','index0','index1','index2','index3','middle0','middle1','middle2','middle3','ring0','ring1','ring2','ring3','pinky0','pinky1','pinky2','pinky3'];
/* which bones are "closing" around the grip, per hand */
function armsBoneIndex(root){
  const map={L:{},R:{}};
  root.traverse(o=>{
    const n=(o.name||'');
    for(const k of ['hand','forearm','arm',...ARM_KEYS]){
      if(n.toLowerCase()===k+'_l')map.L[k]=o;
      if(n.toLowerCase()===k+'_r')map.R[k]=o;
    }
  });
  return map;
}
function armsTextures(){
  const L=new THREE.TextureLoader();
  const t=(u)=>{const x=L.load(u);x.colorSpace=THREE.SRGBColorSpace;x.flipY=false;return x};
  return {map:t(ARMS_TEX.a),normalMap:t(ARMS_TEX.n),aoMap:t(ARMS_TEX.o),roughnessMap:t(ARMS_TEX.o)};
}
function loadArms(){
  if(armsCache.ready)return Promise.resolve(armsCache.ready);
  if(armsCache.loading)return armsCache.loading;
  armsCache.loading=new Promise((res,rej)=>{
    fbxLoader.load(ARMS_URL,o=>{
      const tex=armsTextures();
      o.traverse(n=>{
        if(n.isMesh||n.isSkinnedMesh){
          const mat=new THREE.MeshStandardMaterial({map:tex.map,normalMap:tex.normalMap,aoMap:tex.aoMap,roughnessMap:tex.roughnessMap,
            color:0xffffff,roughness:.92,metalness:.02,transparent:false});
          mat.skinning=true;
          n.material=mat;n.frustumCulled=false;n.castShadow=false;n.receiveShadow=false;
          if(n.geometry&&n.geometry.attributes&&n.geometry.attributes.uv&&!n.geometry.attributes.uv2){n.geometry.setAttribute('uv2',n.geometry.attributes.uv.clone())}
        }
      });
      const box=new THREE.Box3().setFromObject(o),size=box.getSize(new THREE.Vector3());
      const h=Math.max(size.x,size.y,size.z)||1;
      armsCache.ready={scene:o,size,h};
      res(armsCache.ready);
    },undefined,e=>{armsCache.failed=true;rej(e)});
  });
  return armsCache.loading;
}
/* SkeletonUtils.clone — keeps skinned meshes bound to the cloned bones */
function cloneSkinned(source){
  const boneMap=new Map();
  const clone=source.clone(true);
  const srcBones=[],dstBones=[];
  source.traverse(o=>{if(o.isBone)srcBones.push(o)});
  clone.traverse(o=>{if(o.isBone)dstBones.push(o)});
  srcBones.forEach((b,i)=>boneMap.set(b,dstBones[i]));
  const srcSkins=[],dstSkins=[];
  source.traverse(o=>{if(o.isSkinnedMesh)srcSkins.push(o)});
  clone.traverse(o=>{if(o.isSkinnedMesh)dstSkins.push(o)});
  srcSkins.forEach((sm,i)=>{
    const dm=dstSkins[i];if(!dm)return;
    const bones=sm.skeleton.bones.map(b=>boneMap.get(b)||b);
    dm.bind(new THREE.Skeleton(bones,sm.skeleton.boneInverses),sm.bindMatrix);
  });
  return clone;
}
/* ---------- inspect profiles: one per knife, plus per gun category ---------- */
const INSPECT_PROFILES={
  melee_knife:   {dur:2.6,swing:[.30,-.26,.34],spin:[0,2.2,0],hold:.12,wrist:.5,ring:false,rise:.14,roll:.55},
  melee_karambit:{dur:3.4,swing:[.34,-.30,.30],spin:[0,Math.PI*2,0],hold:.26,wrist:.9,ring:true,rise:.17,roll:.9},
  melee_butterfly:{dur:3.2,swing:[.26,-.22,.40],spin:[Math.PI*.5,Math.PI*2.4,0],hold:.18,wrist:1.1,ring:false,rise:.15,roll:1.15},
  melee_tactical:{dur:2.2,swing:[.22,-.18,.24],spin:[0,1.2,-1.5],hold:.08,wrist:.35,ring:false,rise:.12,roll:.3},
  melee_kukri:   {dur:2.9,swing:[.30,-.32,.36],spin:[.4,1.6,-.9],hold:.15,wrist:.6,ring:false,rise:.19,roll:.75},
  melee_m9:      {dur:2.7,swing:[.28,-.24,.32],spin:[0,1.8,-1.2],hold:.12,wrist:.5,ring:false,rise:.16,roll:.6},
  PISTOL:{dur:3.1,swing:[-.22,.09,-.18],spin:[0,.72,0],hold:.1,wrist:0,ring:false,rise:.06,roll:.42},
  SNIPER:{dur:3.6,swing:[-.24,.10,-.20],spin:[0,-.52,0],hold:.12,wrist:0,ring:false,rise:.07,roll:.28},
  SHOTGUN:{dur:3.0,swing:[-.22,.08,-.18],spin:[0,.35,0],hold:.1,wrist:0,ring:false,rise:.06,roll:.55},
  SMG:{dur:2.8,swing:[-.22,.09,-.18],spin:[0,.55,0],hold:.1,wrist:0,ring:false,rise:.06,roll:.5},
  RIFLE:{dur:3.2,swing:[-.24,.10,-.20],spin:[0,.24,0],hold:.1,wrist:0,ring:false,rise:.06,roll:.52},
  KNIFE:{dur:2.6,swing:[.30,-.26,.34],spin:[0,2.2,0],hold:.12,wrist:.5,ring:false,rise:.14,roll:.55}
};
function inspectProfile(cfg){
  if(cfg&&cfg.knife)return INSPECT_PROFILES[cfg.knifeId]||INSPECT_PROFILES[activeKnife().id]||INSPECT_PROFILES.melee_knife;
  return INSPECT_PROFILES[cfg&&cfg.hud]||INSPECT_PROFILES.RIFLE;
}
/* ---------- procedural rig posing ---------- */
const ARM_POSE={curl:{}};
function armsCurl(map,hand,amount){
  if(!map||!map[hand])return;
  const m=map[hand],a=Math.max(0,Math.min(1,amount));
  for(const k of ARM_KEYS){const b=m[k];if(!b)continue;
    const t=k.indexOf('thumb')===0?.7:1;
    b.rotation.x+=(b.userData.baseX!==undefined?b.userData.baseX:b.rotation.x)*0;
    if(b.userData.baseX===undefined){b.userData.baseX=b.rotation.x}
    b.rotation.x=b.userData.baseX+a*1.15*t}
}
function armsSetBone(b,x,y,z){if(!b)return;if(b.userData.bx===undefined){b.userData.bx=b.rotation.x;b.userData.by=b.rotation.y;b.userData.bz=b.rotation.z}
  b.rotation.x=b.userData.bx+(x||0);b.rotation.y=b.userData.by+(y||0);b.rotation.z=b.userData.bz+(z||0)}

function spawnTracer(from,to){const geo=new THREE.BufferGeometry().setFromPoints([from.clone(),to.clone()]),matl=new THREE.LineBasicMaterial({color:0xffd98a,transparent:true,opacity:.85});const line=new THREE.Line(geo,matl);line.frustumCulled=false;scene.add(line);tracers.push({line,until:elapsed+.1})}
function updateTracers(){for(let i=tracers.length-1;i>=0;i--){const tr=tracers[i],left=(tr.until-elapsed)/.1;if(left<=0){scene.remove(tr.line);tr.line.geometry.dispose();tr.line.material.dispose();tracers.splice(i,1)}else tr.line.material.opacity=.85*left}}
function makeBotTag(){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;const ctx=canvas.getContext('2d'),tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sprite.scale.set(1.15,.29,1);sprite.position.set(0,2.14,0);return {sprite,ctx,tex}}
function drawBotTag(bot){const tag=bot.tag;if(!tag)return;const c=tag.ctx;c.clearRect(0,0,256,64);c.font='600 21px "Barlow Condensed",Arial';c.textAlign='center';c.fillStyle=bot.team===match?.side?'#a9ddf7':'#ffa79c';c.fillText(bot.name||'BOT',128,22);const pct=Math.max(0,Math.min(1,(bot.hp||0)/100));c.fillStyle='rgba(6,10,8,.72)';c.fillRect(38,31,180,11);c.fillStyle=pct>.55?'#97d885':pct>.25?'#e6c264':'#e2685a';c.fillRect(40,33,176*pct,7);tag.tex.needsUpdate=true}
function updateBotTags(){if(elapsed<tagTimer)return;tagTimer=elapsed+.15;for(const b of bots)if(!b.dead)drawBotTag(b)}
function getFlameTexture(){if(flameTex)return flameTex;const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.clearRect(0,0,512,128);
for(let i=0;i<16;i++){const cx=Math.random()*512,h=46+Math.random()*66,w=16+Math.random()*24,grad=ctx.createLinearGradient(0,128-h,0,128);grad.addColorStop(0,'rgba(255,255,235,0)');grad.addColorStop(.22,'rgba(255,226,120,.9)');grad.addColorStop(.55,'rgba(255,132,26,.92)');grad.addColorStop(1,'rgba(126,24,0,.96)');ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(cx-w,128);ctx.quadraticCurveTo(cx-w*.3,128-h*.55,cx+w*.15,128-h);ctx.quadraticCurveTo(cx+w*.6,128-h*.5,cx+w,128);ctx.closePath();ctx.fill()}
ctx.globalCompositeOperation='destination-out';for(let i=0;i<26;i++){ctx.beginPath();ctx.ellipse(Math.random()*512,128-Math.random()*46,5+Math.random()*9,8+Math.random()*26,0,0,Math.PI*2);ctx.fillStyle='rgba(0,0,0,'+(.25+Math.random()*.45)+')';ctx.fill()}ctx.globalCompositeOperation='source-over';
flameTex=new THREE.CanvasTexture(c);flameTex.wrapS=flameTex.wrapT=THREE.RepeatWrapping;flameTex.colorSpace=THREE.SRGBColorSpace;return flameTex}
function muzzleFrame(object){const inv=new THREE.Matrix4().copy(camera.matrixWorld).invert(),m4=new THREE.Matrix4(),v=new THREE.Vector3(),pts=[];object.updateWorldMatrix(true,true);
object.traverse(n=>{if(!n.isMesh)return;const a=n.geometry.attributes.position;if(!a)return;m4.multiplyMatrices(inv,n.matrixWorld);for(let i=0;i<a.count;i+=2){v.fromBufferAttribute(a,i).applyMatrix4(m4);pts.push(v.x,v.y,v.z)}});
if(!pts.length)return null;const box=new THREE.Box3();for(let i=0;i<pts.length;i+=3)box.expandByPoint(v.set(pts[i],pts[i+1],pts[i+2]));const size=box.getSize(new THREE.Vector3()),maxDim=Math.max(size.x,size.y,size.z)||1;let best=null;
for(const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const dx=d[0],dy=d[1],dz=d[2];let ext=-Infinity;for(let i=0;i<pts.length;i+=3){const dot=pts[i]*dx+pts[i+1]*dy+pts[i+2]*dz;if(dot>ext)ext=dot}
const cut=ext-.075*maxDim,idx=dx?[1,2]:dy?[0,2]:[0,1];let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity,any=false;
for(let i=0;i<pts.length;i+=3){const dot=pts[i]*dx+pts[i+1]*dy+pts[i+2]*dz;if(dot<cut)continue;any=true;const pa=pts[i+idx[0]],pb=pts[i+idx[1]];if(pa<a0)a0=pa;if(pa>a1)a1=pa;if(pb<b0)b0=pb;if(pb>b1)b1=pb}
if(!any)continue;const area=(a1-a0)*(b1-b0);if(!best||area<best.area)best={area,dir:new THREE.Vector3(dx,dy,dz),ext,a0,a1,b0,b1,idx,maxDim}}
return best}
function addFireWrap(parent,object){const mf=muzzleFrame(object);if(!mf)return;const radius=Math.max(mf.a1-mf.a0,mf.b1-mf.b0)*.52,height=Math.max(.012,mf.maxDim*.075),tex=getFlameTexture().clone();tex.needsUpdate=true;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(2,1);
const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,opacity:.95,toneMapped:false});
const ring=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,30,1,true),mat);ring.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),mf.dir);
const idx=mf.idx,perpA=idx[0]===0?new THREE.Vector3(1,0,0):idx[0]===1?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1),perpB=idx[1]===0?new THREE.Vector3(1,0,0):idx[1]===1?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1);
ring.position.copy(new THREE.Vector3().addScaledVector(mf.dir,mf.ext-height*.55).addScaledVector(perpA,(mf.a0+mf.a1)/2).addScaledVector(perpB,(mf.b0+mf.b1)/2));
ring.renderOrder=3;parent.add(ring);weaponDecor.fireWrap={ring,tex}}

function save(){try{localStorage.setItem('tactical-fps-v1',JSON.stringify(prefs))}catch{}}
let lastCrossGap=-1;
function crosshairHTML(gap){const c=prefs.crosshair,col=c.color,th=Math.max(1,c.thickness),len=Math.max(5,Math.round(c.size*.32)),st=c.style||'cross-arcs';
const arc=side=>{const base='position:absolute;left:-7px;top:-7px;width:14px;height:14px;border:'+th+'px solid transparent;border-radius:50%;box-sizing:border-box;';
const map={top:'border-top-color:'+col+';transform:translate(0,'+(-(gap+13))+'px)',
bottom:'border-bottom-color:'+col+';transform:translate(0,'+(gap+13)+'px)',
left:'border-left-color:'+col+';transform:translate('+(-(gap+13))+'px,0)',
right:'border-right-color:'+col+';transform:translate('+(gap+13)+'px,0)'};
return '<i style="'+base+map[side]+'"></i>'};
const ticks='<i style="position:absolute;left:'+(-th/2)+'px;top:'+(-(gap+len))+'px;width:'+th+'px;height:'+len+'px;background:'+col+'"></i>'+
'<i style="position:absolute;left:'+(-th/2)+'px;top:'+gap+'px;width:'+th+'px;height:'+len+'px;background:'+col+'"></i>'+
'<i style="position:absolute;top:'+(-th/2)+'px;left:'+(-(gap+len))+'px;width:'+len+'px;height:'+th+'px;background:'+col+'"></i>'+
'<i style="position:absolute;top:'+(-th/2)+'px;left:'+gap+'px;width:'+len+'px;height:'+th+'px;background:'+col+'"></i>';
const dot=(c.dot!==false)?'<b style="position:absolute;left:-2px;top:-2px;width:4px;height:4px;border-radius:50%;background:'+col+';display:block"></b>':'';
const plus2='<i style="position:absolute;left:'+(-th/2)+'px;top:'+(-c.size*.5)+'px;width:'+th+'px;height:'+c.size+'px;background:'+col+'"></i>'+
'<i style="position:absolute;top:'+(-th/2)+'px;left:'+(-c.size*.5)+'px;width:'+c.size+'px;height:'+th+'px;background:'+col+'"></i>';
const shapes={
cross:plus2,tshape:plus2,
arcs:['top','right','bottom','left'].map(arc).join(''),
'cross-arcs':plus2+['top','right','bottom','left'].map(arc).join(''),
circle:'<i style="position:absolute;left:'+(-c.size*.45)+'px;top:'+(-c.size*.45)+'px;width:'+(c.size*.9)+'px;height:'+(c.size*.9)+'px;border:'+th+'px solid '+col+';border-radius:50%;box-sizing:border-box"></i>',
tshape:'<i style="position:absolute;left:'+(-th/2)+'px;top:0;width:'+th+'px;height:'+(c.size*.55)+'px;background:'+col+'"></i><i style="position:absolute;top:'+(-th/2)+'px;left:'+(-c.size*.5)+'px;width:'+c.size+'px;height:'+th+'px;background:'+col+'"></i>',
triangle:'<i style="position:absolute;left:-8px;top:-4px;width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:12px solid '+col+'"></i>',
square:'<i style="position:absolute;left:-8px;top:-8px;width:16px;height:16px;border:'+th+'px solid '+col+';box-sizing:border-box"></i>',
dot:'<i style="position:absolute;left:-3px;top:-3px;width:6px;height:6px;border-radius:50%;background:'+col+'"></i>'};
return (shapes[st]||shapes['cross-arcs'])+((c.dot||st==='dot')?dot:'')}
function applyCrosshairShape(gap){const g=Math.round((gap||prefs.crosshair.gap)*10)/10;if(g===lastCrossGap)return;lastCrossGap=g;
for(const el of [$('#crosshair'),$('#preview-crosshair')])if(el)el.innerHTML=crosshairHTML(g);document.documentElement.style.setProperty('--cross-gap',g+'px')}
function aimSpreadPx(){const cfg=player?equippedWeapon():weapons[0];if(!cfg)return 6;const r=spreadRadius(cfg),fov=((camera&&camera.fov)||76)*Math.PI/180,screen=Math.max(600,innerHeight||900);return Math.max(2,Math.min(112,r/Math.tan(fov/2)*(screen/2)))}
function drawAim(){const cv=$('#aim');if(cv)cv.classList.add('hidden');if(!cv||!player)return;const ctx=cv.getContext('2d');if(!ctx)return;const W=cv.width,H=cv.height;ctx.clearRect(0,0,W,H);
if(cv.classList.contains('hidden'))return;
const c=prefs.crosshair,col=c.color,th=Math.max(1,c.thickness),cx=W/2,cy=H/2,gap=Math.max(2,aimSpreadPx()),len=Math.max(7,Math.round(c.size*.5)),st=c.style||'cross-arcs';
ctx.save();ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=th;ctx.lineCap='round';ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=2;
const line=(x1,y1,x2,y2)=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()};
const cross=()=>{line(cx,cy-gap-len,cx,cy-gap);line(cx,cy+gap,cx,cy+gap+len);line(cx-gap-len,cy,cx-gap,cy);line(cx+gap,cy,cx+gap+len,cy)};
const arcs=()=>{const r=Math.max(16,gap+len*.8);for(const [a1,a2] of [[1.27,1.73],[1.77,2.23],[0.27,0.73],[-0.23,0.23]]){ctx.beginPath();ctx.arc(cx,cy,r,a1*Math.PI,a2*Math.PI);ctx.stroke()}};
if(st==='cross')cross();
else if(st==='arcs')arcs();
else if(st==='cross-arcs'){cross();arcs()}
else if(st==='circle'){ctx.beginPath();ctx.arc(cx,cy,gap+len,0,Math.PI*2);ctx.stroke()}
else if(st==='tshape'){line(cx,cy-gap-len,cx,cy+len*.55);line(cx-len,cy-gap-len,cx+len,cy-gap-len)}
else if(st==='triangle'){line(cx,cy-gap-len,cx-len,cy+gap*.55);line(cx,cy-gap-len,cx+len,cy+gap*.55);line(cx-len,cy+gap*.55,cx+len,cy+gap*.55)}
else if(st==='square'){const q=gap+len*.8;ctx.strokeRect(cx-q,cy-q,q*2,q*2)}
else if(st==='dot'){ctx.beginPath();ctx.arc(cx,cy,Math.max(2,th*1.2),0,Math.PI*2);ctx.fill()}
if(c.dot&&st!=='dot'){ctx.beginPath();ctx.arc(cx,cy,2,0,Math.PI*2);ctx.fill()}
ctx.restore()}
function applyCrosshair(){const c=prefs.crosshair,root=document.documentElement.style,preview=$('#preview-crosshair');
root.setProperty('--cross-color',c.color);root.setProperty('--cross-size',`${c.size}px`);root.setProperty('--cross-gap',`${c.gap}px`);root.setProperty('--cross-thickness',`${c.thickness}px`);
root.setProperty('--cross-length',`${Math.max(4,Math.round(c.size*.24))}px`);
const st=c.style||'cross-arcs';
for(const el of [$('#crosshair'),preview]){if(!el)continue;el.classList.toggle('dot',!!c.dot);[...el.classList].filter(x=>x.indexOf('style-')===0).forEach(x=>el.classList.remove(x));el.classList.add('style-'+st)}
if(preview){preview.style.setProperty('--cross-color',c.color);preview.style.setProperty('--cross-size',`${c.size}px`);preview.style.setProperty('--cross-gap',`${c.gap}px`);preview.style.setProperty('--cross-thickness',`${c.thickness}px`)}
const live=$('#crosshair');if(live){live.style.display='block';live.style.opacity='1'}
lastCrossGap=-1;applyCrosshairShape(c.gap)}

/* ==================== CROSSHAIR · ONE SOURCE OF TRUTH ====================
   The settings preview (#ch-preview), the menu mock (#preview-crosshair) and the
   in-match reticle (#crosshair) all draw from crosshairStyle() below. Nothing
   else is allowed to invent its own gap/length/thickness numbers. */
const CH_STYLE_IDS=['classic','cross','cross-arcs','dot','arcs','circle','tshape','triangle','square'];
function chClamp(v,a,b,d){const n=+v;return isFinite(n)?Math.min(b,Math.max(a,n)):d}
function crosshairStyle(gapOverride){
  const c=(prefs&&prefs.crosshair)||{};
  const gap=chClamp(gapOverride!==undefined?gapOverride:c.gap,0,160,4);
  const size=chClamp(c.size,2,24,10);
  const thickness=chClamp(c.thickness,1,6,2);
  return {gap,size,thickness,len:Math.max(4,Math.round(size*.85)),color:c.color||'#c6f06b',
          style:CH_STYLE_IDS.includes(c.style)?c.style:'classic',dot:!!c.dot,dynamic:c.dynamic!==false};
}
/* ---- canvas painter: used by the settings preview and the in-match overlay ---- */
function drawCrosshair2D(ctx,W,H,cx,cy,st,opts){
  const color=st.color,th=st.thickness,len=st.len,gap=st.gap,scale=(opts&&opts.scale)||1;
  const L=len*scale,G=Math.max(1,gap*scale),T=Math.max(1,th*scale);
  ctx.save();
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=T;ctx.lineCap='butt';
  if(opts&&opts.shadow){ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=2}
  const line=(x1,y1,x2,y2)=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()};
  const cross=()=>{line(cx,cy-G-L,cx,cy-G);line(cx,cy+G,cx,cy+G+L);line(cx-G-L,cy,cx-G,cy);line(cx+G,cy,cx+G+L,cy)};
  const arcs=(r)=>{const R=Math.max(8,r);const span=.23*Math.PI;
    for(const base of [1.5,0.5,-0.5,-1.5]){ctx.beginPath();ctx.arc(cx,cy,R,base*Math.PI-span/2,base*Math.PI+span/2);ctx.stroke()}};
  switch(st.style){
    case 'dot': ctx.beginPath();ctx.arc(cx,cy,Math.max(1.6,T*1.15),0,Math.PI*2);ctx.fill(); break;
    case 'circle': ctx.beginPath();ctx.arc(cx,cy,G+L,0,Math.PI*2);ctx.stroke(); break;
    case 'arcs': arcs(G+L*.8); break;
    case 'cross-arcs': cross(); arcs(G+L*1.25); break;
    case 'tshape': line(cx,cy-G-L,cx,cy+L*.55); line(cx-L,cy-G-L,cx+L,cy-G-L); break;
    case 'triangle': line(cx,cy-G-L,cx-L,cy+G*.55); line(cx,cy-G-L,cx+L,cy+G*.55); line(cx-L,cy+G*.55,cx+L,cy+G*.55); break;
    case 'square': {const q=G+L;ctx.strokeRect(cx-q,cy-q,q*2,q*2); break}
    case 'classic': line(cx-L-G,cy,cx-G,cy); line(cx+G,cy,cx+L+G,cy); line(cx,cy-L-G,cx,cy-G); line(cx,cy+G,cx,cy+G+L); break;
    case 'cross':
    default: cross(); break;
  }
  if(st.dot&&st.style!=='dot'){ctx.beginPath();ctx.arc(cx,cy,Math.max(1.4,T*.9),0,Math.PI*2);ctx.fill()}
  ctx.restore();
}
/* ---- live reticle gap: base gap + real aim spread, in the same pixel space ---- */
let _chSpreadPx=0;
function crosshairLiveGap(){
  const st=crosshairStyle();
  if(!st.dynamic)return st.gap;
  const size=Math.max(1,Math.round(st.size*.55));
  const px=Math.round((_chSpreadPx||0)*size*0.16);
  return st.gap+Math.max(0,px);
}
function drawCrosshairPreview(){
  const cv=$('#ch-preview');if(!cv)return;
  const ctx=cv.getContext('2d');if(!ctx)return;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const cssW=cv.clientWidth||360, cssH=cv.clientHeight||150;
  if(cv.width!==Math.round(cssW*dpr)||cv.height!==Math.round(cssH*dpr)){cv.width=Math.round(cssW*dpr);cv.height=Math.round(cssH*dpr)}
  const W=cv.width,H=cv.height;
  ctx.setTransform(1,0,0,1,0,0);
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1b241d');g.addColorStop(1,'#0a0f0b');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(150,170,140,.06)';ctx.fillRect(0,H*.62,W,H*.38);
  ctx.strokeStyle='rgba(198,240,107,.08)';ctx.beginPath();ctx.moveTo(0,H*.62);ctx.lineTo(W,H*.62);ctx.stroke();
  const st=crosshairStyle(),cx=W/2,cy=H*.5;
  /* a thin 100% reference frame so the user sees the same pixel scale as the game */
  ctx.save();ctx.setLineDash([3*dpr,4*dpr]);ctx.strokeStyle='rgba(198,240,107,.16)';ctx.lineWidth=dpr;
  ctx.strokeRect(cx-120*dpr,cy-40*dpr,240*dpr,80*dpr);ctx.restore();
  ctx.save();ctx.translate(cx,cy);ctx.scale(dpr,dpr);drawCrosshair2D(ctx,0,0,0,0,st,{});ctx.restore();
  ctx.fillStyle='rgba(233,240,223,.42)';ctx.font='600 '+(10*dpr)+'px "Barlow Condensed",sans-serif';
  ctx.fillText((st.color||'').toUpperCase()+' · '+st.style.toUpperCase()+' · GAP '+Math.round(st.gap)+' · LEN '+st.len+' · TH '+st.thickness,10*dpr,H-10*dpr);
}
/* ---- in-match overlay: the DOM #crosshair is driven by the same numbers ---- */




function disposeScene(){scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});bulletDecals.length=0}
/* ============ REALISTIC MAP MATERIALS (procedural, no downloads) ============ */
const MAT_CACHE=new Map();
function noiseCanvas(size,base,variance,grain){
 const c=document.createElement('canvas');c.width=c.height=size;
 const ctx=c.getContext('2d');
 const img=ctx.createImageData(size,size),d=img.data;
 for(let i=0;i<size*size;i++){
   const n=(Math.random()-.5)*variance;
   const g=grain?Math.sin((i%size)*grain)*6:0;
   d[i*4]=Math.max(0,Math.min(255,base[0]+n+g));
   d[i*4+1]=Math.max(0,Math.min(255,base[1]+n+g));
   d[i*4+2]=Math.max(0,Math.min(255,base[2]+n+g));
   d[i*4+3]=255;
 }
 ctx.putImageData(img,0,0);
 return c;
}
function concreteTexture(tint=[120,124,118]){
 const key='concrete'+tint.join('_');
 if(MAT_CACHE.has(key))return MAT_CACHE.get(key);
 const c=document.createElement('canvas');c.width=c.height=512;
 const ctx=c.getContext('2d');
 ctx.fillStyle=`rgb(${tint[0]},${tint[1]},${tint[2]})`;ctx.fillRect(0,0,512,512);
 // aggregate speckle
 for(let i=0;i<9000;i++){
   const x=Math.random()*512,y=Math.random()*512,r=Math.random()*1.7;
   const v=(Math.random()-.5)*46;
   ctx.fillStyle=`rgba(${tint[0]+v|0},${tint[1]+v|0},${tint[2]+v|0},.5)`;
   ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
 }
 // subtle form-work seams and stains
 ctx.strokeStyle='rgba(0,0,0,.14)';ctx.lineWidth=2;
 for(let y=0;y<512;y+=128){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke()}
 for(let i=0;i<26;i++){
   const x=Math.random()*512,y=Math.random()*512,r=20+Math.random()*70;
   const g=ctx.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,'rgba(0,0,0,.10)');g.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
 }
 const tex=new THREE.CanvasTexture(c);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4;
 MAT_CACHE.set(key,tex);return tex;
}
function groundTexture(kind,tint){
 const key='ground'+kind+tint.join('_');
 if(MAT_CACHE.has(key))return MAT_CACHE.get(key);
 const c=document.createElement('canvas');c.width=c.height=512;
 const ctx=c.getContext('2d');
 ctx.fillStyle=`rgb(${tint[0]},${tint[1]},${tint[2]})`;ctx.fillRect(0,0,512,512);
 if(kind==='sand'){
   for(let i=0;i<14000;i++){const v=(Math.random()-.5)*30;ctx.fillStyle=`rgba(${tint[0]+v|0},${tint[1]+v|0},${tint[2]+v|0},.55)`;ctx.fillRect(Math.random()*512,Math.random()*512,1.6,1.6)}
   for(let i=0;i<40;i++){const y=Math.random()*512;ctx.strokeStyle='rgba(255,240,210,.10)';ctx.lineWidth=1+Math.random()*2;ctx.beginPath();for(let x=0;x<512;x+=16)ctx.lineTo(x,y+Math.sin(x*.02+i)*4);ctx.stroke()}
 } else if(kind==='asphalt'){
   for(let i=0;i<20000;i++){const v=(Math.random()-.5)*26;ctx.fillStyle=`rgba(${tint[0]+v|0},${tint[1]+v|0},${tint[2]+v|0},.6)`;ctx.fillRect(Math.random()*512,Math.random()*512,1.8,1.8)}
   for(let i=0;i<14;i++){const x=Math.random()*512,y=Math.random()*512;ctx.strokeStyle='rgba(0,0,0,.20)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x,y);let cx=x,cy=y;for(let k=0;k<10;k++){cx+=(Math.random()-.5)*40;cy+=(Math.random()-.5)*40;ctx.lineTo(cx,cy)}ctx.stroke()}
 } else {
   // grass / dirt
   for(let i=0;i<22000;i++){const v=(Math.random()-.5)*38;ctx.fillStyle=`rgba(${tint[0]+v|0},${tint[1]+v*1.2|0},${tint[2]+v|0},.5)`;ctx.fillRect(Math.random()*512,Math.random()*512,2,2)}
   for(let i=0;i<900;i++){ctx.strokeStyle=`rgba(${tint[0]+20},${tint[1]+26},${tint[2]+8},.22)`;ctx.lineWidth=1;const x=Math.random()*512,y=Math.random()*512;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(Math.random()-.5)*4,y-3-Math.random()*5);ctx.stroke()}
 }
 const tex=new THREE.CanvasTexture(c);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4;
 MAT_CACHE.set(key,tex);return tex;
}
function environmentMap(renderer,sky){
 const pm=new THREE.PMREMGenerator(renderer);pm.compileEquirectangularShader();
 const c=document.createElement('canvas');c.width=256;c.height=128;
 const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,128);
 const hex='#'+new THREE.Color(sky).getHexString();
 g.addColorStop(0,hex);g.addColorStop(.55,'#8f9a90');g.addColorStop(1,'#3c4239');
 ctx.fillStyle=g;ctx.fillRect(0,0,256,128);
 const tex=new THREE.CanvasTexture(c);tex.mapping=THREE.EquirectangularReflectionMapping;
 const env=pm.fromEquirectangular(tex).texture;pm.dispose();tex.dispose();
 return env;
}

/* ===== city dressing: tall towers, windows, rooftop trim ===== */
function windowTexture(){
 const c=document.createElement('canvas');c.width=64;c.height=128;const x=c.getContext('2d');
 x.fillStyle='#2c3436';x.fillRect(0,0,64,128);
 for(let r=0;r<16;r++)for(let col=0;col<4;col++){
   const lit=Math.random()<.32;
   x.fillStyle=lit?'#d8c98a':'#1a2022';
   x.fillRect(6+col*15,5+r*8,9,5);
 }
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;
 return t;
}
function dressTowers(){
 const m=maps[match.map];if(!m)return;
 const tex=windowTexture();
 for(const [bx,bz,bw,bd,bh] of m.boxes){
  if(bh<8)continue;
  const mat=new THREE.MeshStandardMaterial({map:tex.clone(),color:0x8f9a9c,roughness:.82,metalness:.08});
  mat.map.repeat.set(Math.max(1,bw/2.4),Math.max(1,bh/3.2));mat.map.needsUpdate=true;
    const tower=new THREE.Mesh(new THREE.BoxGeometry(bw*1.02,bh*1.02,bd*1.02),mat);
  tower.position.set(bx,bh*.51,bz);tower.castShadow=tower.receiveShadow=true;
  scene.add(tower);
  const trim=new THREE.Mesh(new THREE.BoxGeometry(bw+.5,.5,bd+.5),new THREE.MeshStandardMaterial({color:0x5b6668,roughness:.7}));
  trim.position.set(bx,bh+.2,bz);scene.add(trim);
 }
}

function setScene(){scene=new THREE.Scene();const m=maps[match?.map||'city'];scene.background=new THREE.Color(m.sky);scene.fog=new THREE.Fog(m.sky,FOG_NEAR,FOG_FAR);try{if(!window.__weEnv)window.__weEnv=environmentMap(renderer,m.sky);scene.environment=window.__weEnv;scene.environmentIntensity=.55}catch(e){}camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.06,420);scene.add(camera);colliders=[];botMeshes=[];weaponView=null;weaponDecor=null;bombObject=null;if(!match){scene.add(new THREE.HemisphereLight(0xe5eddf,0x41483f,1.45));const sun=new THREE.DirectionalLight(0xffe3b5,2.2);sun.position.set(-14,20,13);scene.add(sun);const floor=new THREE.Mesh(new THREE.PlaneGeometry(72,72),mat(0x343b31));floor.rotation.x=-Math.PI/2;scene.add(floor);for(const [x,z,w,d,h,c] of [[-12,-1,8,7,7,0x424a41],[1,-8,11,6,5,0x3b433b],[13,2,7,9,8,0x394039],[-4,13,10,5,6,0x3a443c],[17,15,7,7,5,0x454b3f]]){const building=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));building.position.set(x,h/2,z);scene.add(building);for(let yy=1.5;yy<h;yy+=1.8)for(let xx=-w/2+1;xx<w/2;xx+=2.1){const win=new THREE.Mesh(new THREE.BoxGeometry(.85,.58,.06),new THREE.MeshBasicMaterial({color:0x9a9c6b,transparent:true,opacity:.24}));win.position.set(x+xx,yy,z+d/2+.04);scene.add(win)}}for(const [x,z] of [[-3,4],[8,-2],[-17,8],[4,17]]){const cover=new THREE.Mesh(new THREE.BoxGeometry(5,1.1,1),mat(0x59604c));cover.position.set(x,.55,z);scene.add(cover)}camera.position.set(0,5,25);camera.lookAt(0,2,0);createMenuAgent()}}
function createMenuAgent(){
  menuAgent=new THREE.Group();menuAgent.position.set(5.3,0,1.6);menuAgent.scale.setScalar(2.1);scene.add(menuAgent);
  try{buildRigAgent('uploads/agent_ct.glb')}catch(e){}const menuFill=new THREE.PointLight(0xe6ece5,30,17,2);menuFill.position.set(5.4,4.3,4.8);scene.add(menuFill);
  const cloth=new THREE.MeshStandardMaterial({color:0x35444a,roughness:.8});
  const vest=new THREE.MeshStandardMaterial({color:0x59635b,roughness:.72});
  const dark=new THREE.MeshStandardMaterial({color:0x202326,roughness:.82});
  const skin=new THREE.MeshStandardMaterial({color:0xb18b70,roughness:.9});
  const torso=new THREE.Mesh(new THREE.BoxGeometry(.64,.68,.34),cloth);torso.position.y=1.12;menuAgent.add(torso);
  const armor=new THREE.Mesh(new THREE.BoxGeometry(.52,.44,.37),vest);armor.position.set(0,1.12,-.025);menuAgent.add(armor);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.19,16,12),skin);head.position.y=1.62;menuAgent.add(head);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.215,16,10,0,Math.PI*2,0,Math.PI*.58),dark);helmet.position.y=1.69;menuAgent.add(helmet);
  for(const x of [-.18,.18]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.2,.62,.23),dark);leg.position.set(x,.43,0);menuAgent.add(leg)}
  for(const x of [-.39,.39]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.19,.62,.22),cloth);arm.position.set(x,1.13,-.03);arm.rotation.z=x<0?-.1:.1;menuAgent.add(arm)}
  const MENU_POOL=['rif_ak47','rif_m4a1_silencer','snip_awp','shot_nova','smg_ump45','pist_deagle','pist_glock18','snip_ssg08'];const cfg=weapons.find(w=>w.id===MENU_POOL[Math.floor(Math.random()*MENU_POOL.length)])||weapons[0];loadModel(cfg).then(source=>{if(!menuAgent||!scene.children.includes(menuAgent))return;const gun=source.scene.clone(true);gun.traverse(n=>{if(n.isMesh){n.geometry=n.geometry.clone();n.material=makeWeaponMaterial(n,cfg,null,n.material);n.castShadow=true}});const bounds=new THREE.Box3().setFromObject(gun),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),max=Math.max(size.x,size.y,size.z)||1;gun.scale.setScalar(1.5/max);gun.position.sub(center.multiplyScalar(gun.scale.x));gun.rotation.set(...cfg.rotation);gun.position.set(.03,1.24,-.37);menuAgent.add(gun);menuAgent.userData.gun=gun;menuAgent.userData.gunBase=gun.position.clone()}).catch(()=>{});
}
const WORLD_HALF=125,surfaceCache=new Map();
const FOG_NEAR=110,FOG_FAR=250;
function surfaceTexture(base,kind){const key=base+'|'+kind,cached=surfaceCache.get(key);if(cached)return cached;
const s=256,cv=document.createElement('canvas');cv.width=cv.height=s;const g=cv.getContext('2d'),col=new THREE.Color(base),rnd=(a,b)=>a+Math.random()*(b-a);
g.fillStyle='#'+col.getHexString();g.fillRect(0,0,s,s);
for(let i=0;i<1500;i++){const v=rnd(-.14,.14),shade=v<0?0:255;g.fillStyle='rgba('+shade+','+shade+','+shade+','+Math.abs(v).toFixed(2)+')';g.fillRect(rnd(0,s),rnd(0,s),rnd(1,4),rnd(1,4))}
if(kind==='ground'){for(let i=0;i<24;i++){g.strokeStyle='rgba(0,0,0,'+rnd(.04,.1).toFixed(2)+')';g.lineWidth=rnd(.6,2);const y=rnd(0,s);g.beginPath();g.moveTo(0,y);g.bezierCurveTo(s*.3,y+rnd(-9,9),s*.7,y+rnd(-9,9),s,y+rnd(-7,7));g.stroke()}}
if(kind==='wall'){for(let y=0;y<s;y+=32){g.fillStyle='rgba(0,0,0,.13)';g.fillRect(0,y,s,2);for(let x=(y/32%2)*24;x<s;x+=48)g.fillRect(x,y,2,32)}g.fillStyle='rgba(0,0,0,.15)';g.fillRect(0,s-24,s,24)}
if(kind==='metal'){for(let x=0;x<s;x+=42){g.fillStyle='rgba(0,0,0,.14)';g.fillRect(x,0,2,s)}for(let y=10;y<s;y+=40)for(let x=8;x<s;x+=42){g.fillStyle='rgba(255,255,255,.15)';g.beginPath();g.arc(x,y,1.6,0,7);g.fill()}}
if(kind==='snow'){for(let i=0;i<220;i++){g.fillStyle='rgba(255,255,255,'+rnd(.18,.5).toFixed(2)+')';g.beginPath();g.arc(rnd(0,s),rnd(0,s),rnd(.6,1.9),0,7);g.fill()}}
if(kind==='sand'){for(let i=0;i<18;i++){g.strokeStyle='rgba(255,255,255,.06)';g.lineWidth=rnd(1,3);const y=rnd(0,s);g.beginPath();g.moveTo(0,y);g.quadraticCurveTo(s/2,y+rnd(-10,10),s,y+rnd(-7,7));g.stroke()}}
const tex=new THREE.CanvasTexture(cv);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.colorSpace=THREE.SRGBColorSpace;surfaceCache.set(key,tex);return tex}
function mat(color,rough=.86){return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:.06})}
function box(x,y,z,w,h,d,color,solid=true,tex=null){const material=mat(color);if(tex){material.map=tex.clone();material.map.repeat.set(Math.max(1,Math.round(w/3)),Math.max(1,Math.round(h/3)));material.map.needsUpdate=true;material.color.set(0xffffff);material.roughness=.9}const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.castShadow=h>1;mesh.receiveShadow=true;scene.add(mesh);if(solid)colliders.push({x,z,w,d,top:h});return mesh;}
const DISTRICT_ROOMS=[[38,60,12,10,'sw'],[86,66,14,11,'w'],[118,70,12,11,'n'],[142,62,12,12,'nw'],[176,66,13,10,'e'],[218,66,13,10,'e'],[244,64,12,10,'e'],[272,60,12,11,'s'],[300,58,11,12,'n'],[318,64,13,12,'w']];
function districtRoom(cx,cz,w,d,h,color,kind,door){const tx=surfaceTexture(color,kind),th=.55;
const wallX=(z,skip)=>{if(skip){const L=(w-2.8)/2;box(cx-(1.4+L/2),h/2,z,L,h,th,color,true,tx);box(cx+(1.4+L/2),h/2,z,L,h,th,color,true,tx)}else box(cx,h/2,z,w,h,th,color,true,tx)};
const wallZ=(x,skip)=>{if(skip){const L=(d-2.8)/2;box(x,h/2,cz-(1.4+L/2),th,h,L,color,true,tx);box(x,h/2,cz+(1.4+L/2),th,h,L,color,true,tx)}else box(x,h/2,cz,th,h,d,color,true,tx)};
wallX(cz-d/2,door==='n');wallX(cz+d/2,door==='s');wallZ(cx-w/2,door==='w');wallZ(cx+w/2,door==='e');
box(cx,h+.2,cz,w+.7,.4,d+.7,color,false,tx)}
function makeWorld(){const m=maps[match.map];const LIGHTS={city:[0xe4efdc,0x515648,1.3,0xffedc9,2.1],industry:[0xd6e3e8,0x39424a,1.15,0xffe6c0,1.9],interior:[0xe9e2d0,0x484840,1.35,0xfff0d0,1.8],range:[0xe6efd2,0x535a44,1.4,0xfff2cc,2.2],desert:[0xf5e4c2,0x6a5638,1.2,0xffd79a,2.45],night:[0x66798c,0x1a1f26,.72,0x9db3d0,.75],arctic:[0xe2f0f8,0x6a7a80,1.55,0xdcecff,1.75]};const L=LIGHTS[match.map]||LIGHTS.city;
scene.add(new THREE.HemisphereLight(L[0],L[1],L[2]));const sun=new THREE.DirectionalLight(L[3],L[4]);sun.position.set(-12,28,17);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-WORLD_HALF-6;sun.shadow.camera.right=WORLD_HALF+6;sun.shadow.camera.top=WORLD_HALF+6;sun.shadow.camera.bottom=-WORLD_HALF-6;scene.add(sun);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF*2,WORLD_HALF*2),mat(m.ground));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;const groundKind=match.map==='desert'?'sand':(match.map==='industry'||match.map==='night'?'asphalt':(match.map==='arctic'?'snow':'grass'));const gTint=[(m.ground>>16)&255,(m.ground>>8)&255,m.ground&255];const floorTex=groundTexture(groundKind,gTint);floorTex.repeat.set(WORLD_HALF/2.2,WORLD_HALF/2.2);
const floorRough=groundTexture(groundKind+'-rough',gTint);floorRough.repeat.copy(floorTex.repeat);
floor.material.roughnessMap=floorRough;floor.material.bumpMap=floorTex;floor.material.bumpScale=.045;floor.material.map=floorTex;floor.material.color.set(0xffffff);floor.material.roughness=.96;floor.material.metalness=.02;floor.material.needsUpdate=true;scene.add(floor);
// Ground markings and modular low cover make each arena readable without closing routes.
for(let i=-WORLD_HALF;i<=WORLD_HALF;i+=4){const g=new THREE.Mesh(new THREE.PlaneGeometry(.035,WORLD_HALF*2-4),new THREE.MeshBasicMaterial({color:m.theme,transparent:true,opacity:.1}));g.rotation.x=-Math.PI/2;g.position.set(i,.012,0);scene.add(g);const cross=new THREE.Mesh(new THREE.PlaneGeometry(WORLD_HALF*2-4,.035),new THREE.MeshBasicMaterial({color:m.theme,transparent:true,opacity:.1}));cross.rotation.x=-Math.PI/2;cross.position.set(0,.012,i);scene.add(cross)}
for(const b of m.boxes){const [x,z,w,d,hh]=b,h=hh;const c=match.map==='industry'?0x646c69:match.map==='interior'?0x686d66:match.map==='desert'?0x9a805f:match.map==='night'?0x454f59:match.map==='arctic'?0x788990:match.map==='range'?0x697058:0x737365;const wallKind=match.map==='industry'||match.map==='night'?'metal':match.map==='arctic'?'snow':match.map==='desert'?'sand':'wall';const _tint=[(c>>16)&255,(c>>8)&255,c&255];box(x,h/2,z,w,h,d,c,true,concreteTexture(_tint));
if(h>7){box(x,h*1.0,z,w*.62,h*.55,d*.62,0x39434a,true,surfaceTexture(0x39434a,'metal'));for(let yy=h*1.02;yy<h*1.55;yy+=3.1)for(let xx=-w/2+1.1;xx<w/2;xx+=2.4){const win=new THREE.Mesh(new THREE.BoxGeometry(1.05,.9,.08),new THREE.MeshBasicMaterial({color:Math.random()<.45?0xd9c98d:0x1b2224,transparent:true,opacity:.85}));win.position.set(x+xx,yy,z+d/2+.05);scene.add(win);const w2=win.clone();w2.position.z=z-d/2-.05;scene.add(w2)}}
if(h>3.4){box(x,h+.22,z,w*1.02,.44,d*1.02,c,false,surfaceTexture(c,wallKind));const units=[[-.24,-.18],[.26,.2]];for(const [ox,oz] of units){const rw=w*.18+.7,rd=d*.18+.7;box(x+ox*w,h+.75,z+oz*d,rw,1.1,rd,0x8e9698,false,surfaceTexture(0x8e9698,'metal'))}if(w>4.5)box(x,h*.58,z+d/2+.4,Math.min(w*.6,4.6),.22,.8,0xa9aca0,false,surfaceTexture(0xa9aca0,'wall'))}
if(h>5.5)box(x+w*.32,h+2.1,z-d*.18,.22,3.2,.22,0x6a7276,false);if(h>=2.8){const floors=Math.max(1,Math.floor((h-.5)/1.65));for(let floor=0;floor<floors;floor++)for(let win=-w/2+1;win<w/2-0.6;win+=Math.max(2.2,w/5)){const windowColor=match.map==='night'?0xe6ad62:match.map==='arctic'?0x9dcfe0:0xc3ba8d;const windowMesh=new THREE.Mesh(new THREE.BoxGeometry(.78,.62,.06),new THREE.MeshBasicMaterial({color:windowColor,transparent:true,opacity:match.map==='night'?.45:.22}));windowMesh.position.set(x+win,.75+floor*1.65,z+d/2+.04);scene.add(windowMesh)}}if(match.map==='industry'&&h>2.5){box(x,h+.25,z,w*.96,.45,d*.94,0xa65336,false);for(const side of [-1,1])box(x+side*(w/2-.18),h/2,z+d/2+.12,.12,h*.82,.12,0x414947,false)}if(match.map==='interior'){box(x,h+.09,z,w*.9,.18,d*.9,0x989887,false)}if(match.map==='arctic'&&h>2){box(x,h+.05,z,w*1.02,.12,d*1.02,0xd8e1e2,false)}}

// Outer district: enterable houses around the arena, doors facing the centre.
{const pal=[0x6f6a60,0x5c6668,0x7d6a52,0x646b6f,0x6a6f62,0x746a5c];
const kind=match.map==='industry'||match.map==='night'?'metal':match.map==='arctic'?'snow':match.map==='desert'?'sand':'wall';
const rooms=DISTRICT_ROOMS;
for(let i=0;i<rooms.length;i++){const [ang,rad,w,d,door]=rooms[i],a=ang*Math.PI/180;
districtRoom(Math.cos(a)*rad,Math.sin(a)*rad,w,d,4.6,pal[i%pal.length],kind,door.includes('w')?'w':door[0]);}
}
// Scattered cover: crates, containers, sandbags and concrete blocks, seeded per map so layouts stay stable.
{let seed=7;for(const ch of String(match.map))seed=(seed*131+ch.charCodeAt(0))%100000;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
const palette={crate:0x8a6a45,container:0x5d6a6c,sandbag:0x9c8b62,barrier:0x8d8f86};
const fits=(x,z,w,d)=>{for(const c of colliders){if(Math.abs(x-c.x)<(c.w+w)/2+1.4&&Math.abs(z-c.z)<(c.d+d)/2+1.4)return false}for(const sp of m.spawnA.concat(m.spawnB))if(Math.hypot(x-sp[0],z-sp[1])<5.5)return false;for(const zn of siteZones(m))if(Math.hypot(x-zn[0],z-zn[1])<6)return false;if(Math.abs(x)>WORLD_HALF-4||Math.abs(z)>WORLD_HALF-4)return false;return true};
let placed=0;
for(let gx=-WORLD_HALF+6;gx<=WORLD_HALF-6&&placed<54;gx+=6)for(let gz=-WORLD_HALF+6;gz<=WORLD_HALF-6&&placed<54;gz+=6){
if(rnd()>.58)continue;const pick=rnd(),key=pick<.34?'crate':pick<.62?'container':pick<.82?'sandbag':'barrier';
let w,d,h;if(key==='crate'){w=d=1.2;h=1.2}else if(key==='container'){w=3.2;d=6.4;h=2.7}else if(key==='sandbag'){w=2.6;d=.95;h=1.05}else{w=2.3;d=1.05;h=1.4}
const px=gx+(rnd()-.5)*1.8,pz=gz+(rnd()-.5)*1.8;if(!fits(px,pz,w,d))continue;
const col=palette[key],tex=surfaceTexture(col,key==='container'?'metal':key==='sandbag'?'sand':key==='barrier'?'wall':'wall');
box(px,h/2,pz,w,h,d,col,true,tex);placed++}}

// Distinct landmarks make each expanded arena easier to read and navigate.
if(match.map==='city'){box(0,.48,0,3.6,.9,5.2,0x565a55);box(0,1.04,-.2,2.6,.28,2.5,0x6e7771,false);for(const x of [-1.15,1.15])for(const z of [-1.55,1.55]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,12),mat(0x202321));wheel.rotation.z=Math.PI/2;wheel.position.set(x,.3,z);scene.add(wheel)}}
if(match.map==='industry'){for(const [x,z,color] of [[-3.5,0,0x59615e],[3.5,0,0x7b5138]]){box(x,1.15,z,4.2,2.3,2.8,color);for(let yy=.35;yy<2.2;yy+=.46)box(x,yy,z+1.43,3.7,.035,.04,0xd29b55,false)}}
if(match.map==='desert'){for(const [x,z,r] of [[-3,-2,1.5],[4,3,1.8],[-5,6,1.2],[6,-6,1.35]]){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(r,1),mat(0xa98a63));rock.scale.set(1.35,.7,.9);rock.position.set(x,.45,z);rock.castShadow=true;scene.add(rock);colliders.push({x,z,w:r*2.1,d:r*1.6,top:r})}}
if(match.map==='interior'){for(const [x,z] of [[-3,-4],[3,4]]){const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.38,.46,2.8,8),mat(0x777b72));pillar.position.set(x,1.4,z);pillar.castShadow=true;scene.add(pillar);colliders.push({x,z,w:.85,d:.85,top:2.8})}}
if(match.map==='arctic'){for(const [x,z] of [[-4,0],[4,0],[0,5]]){const ice=new THREE.Mesh(new THREE.DodecahedronGeometry(1.2,1),new THREE.MeshStandardMaterial({color:0xb5d0d4,roughness:.3,metalness:.18,transparent:true,opacity:.78}));ice.scale.set(.75,1.6,.8);ice.position.set(x,.85,z);ice.castShadow=true;scene.add(ice);colliders.push({x,z,w:1.5,d:1.5,top:2})}}
if(match.map==='range'){for(const x of [-8,-4,0,4,8]){box(x,.75,10,.18,1.5,.18,0x41463b);const target=new THREE.Mesh(new THREE.CircleGeometry(.48,20),new THREE.MeshStandardMaterial({color:0xd8c38a,side:THREE.DoubleSide}));target.position.set(x,1.38,9.88);scene.add(target)}}
// Perimeter barriers are low enough to keep the perspective open, but block bullets.
for(const [x,z,w,d] of [[0,-WORLD_HALF,WORLD_HALF*2,1],[0,WORLD_HALF,WORLD_HALF*2,1],[-WORLD_HALF,0,1,WORLD_HALF*2],[WORLD_HALF,0,1,WORLD_HALF*2]])box(x,1.45,z,w,2.9,d,match.map==='range'?0x727a61:0x515951);
for(const [siteIndex,zone] of siteZones(m).entries()){
  for(const rot of [Math.PI/4,-Math.PI/4]){const bar=new THREE.Mesh(new THREE.BoxGeometry(3.4,.05,.24),new THREE.MeshBasicMaterial({color:siteIndex?0x75bce5:0xe4bd57,transparent:true,opacity:.85}));bar.rotation.y=rot;bar.position.set(zone[0],.04,zone[1]);scene.add(bar)}
  const ring=new THREE.Mesh(new THREE.RingGeometry(2.05,2.2,36),new THREE.MeshBasicMaterial({color:siteIndex?0x75bce5:0xe4bd57,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(zone[0],.025,zone[1]);scene.add(ring);for(let i=0;i<4;i++){const p=new THREE.Mesh(new THREE.BoxGeometry(.11,.55,.11),mat(siteIndex?0x75bce5:0xe1bc5b));p.position.set(zone[0]+Math.cos(i*Math.PI/2)*2.12,.27,zone[1]+Math.sin(i*Math.PI/2)*2.12);scene.add(p)}}
for(const [x,z] of m.spawnA.concat(m.spawnB)){const pad=new THREE.Mesh(new THREE.CircleGeometry(.65,20),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.08}));pad.rotation.x=-Math.PI/2;pad.position.set(x,.02,z);scene.add(pad)}
if(match.map==='industry'){for(const x of [-20,-14,14,20])box(x*MAP_SCALE,4,0,2,.2,7*MAP_SCALE,0x464c49,false)}if(match.map==='night'){for(const [x,z] of [[-13,-4],[13,4],[-2,14],[2,-14]]){const lamp=new THREE.PointLight(0xe8bd82,18,13,2);lamp.position.set(x*MAP_SCALE,5,z*MAP_SCALE);scene.add(lamp);const bulb=new THREE.Mesh(new THREE.SphereGeometry(.12,8,8),new THREE.MeshBasicMaterial({color:0xffd494}));bulb.position.set(x*MAP_SCALE,5,z*MAP_SCALE);scene.add(bulb)}}if(match.map==='desert'){for(const [x,z] of [[-23,15],[21,-15],[0,23],[0,-23]]){const dune=new THREE.Mesh(new THREE.DodecahedronGeometry(4,1),mat(0xb69a6c));dune.scale.set(1.8,.42,1.1);dune.position.set(x*MAP_SCALE,0,z*MAP_SCALE);scene.add(dune)}}if(match.map==='arctic'){for(const [x,z] of [[-23,15],[22,-14],[-3,23],[4,-23]]){const drift=new THREE.Mesh(new THREE.DodecahedronGeometry(3.2,1),mat(0xc8d4d6));drift.scale.set(1.6,.32,1);drift.position.set(x*MAP_SCALE,0,z*MAP_SCALE);scene.add(drift)}}
}
function siteZones(map){return [map.zone,map.zoneB||[-map.zone[0],-map.zone[1]]]}
function nearestSite(pos){const sites=siteZones(maps[match.map]);return sites.reduce((best,z,index)=>Math.hypot(pos.x-z[0],pos.z-z[1])<Math.hypot(pos.x-sites[best][0],pos.z-sites[best][1])?index:best,0)}
function equippedWeapon(slot=player?.slot){if(slot===5)return knifeCfg();return weapons.find(w=>w.id===player?.loadout?.[slot])||weapons[0]}
const wearTexCache={};
function getWearTexture(kind){
 const url=kind==='set'?'./assets/textures/wear/scratches_v1.png':'./assets/textures/wear/one_scratch.png';
 if(wearTexCache[kind])return wearTexCache[kind];
 const t=new THREE.TextureLoader().load(url);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;
 t.anisotropy=renderer.capabilities.getMaxAnisotropy();
 wearTexCache[kind]=t;return t;
}
function getSkinTexture(skin){if(skinTextures.has(skin.id))return skinTextures.get(skin.id);const t=new THREE.TextureLoader().load(skin.url);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();skinTextures.set(skin.id,t);return t}
const WEAPON_TINT={pist_deagle:[0xd9dde2,.92,.22],pist_elite:[0xcfd3d8,.9,.26],pist_revolver:[0xb9bec4,.9,.3],pist_glock18:[0x3a3f43,.5,.5],pist_usp_silencer:[0x40474c,.45,.62],rif_ak47:[0x4a3527,.35,.62],rif_m4a1_silencer:[0x555c60,.55,.5],rif_m4a4:[0x53595d,.55,.5],rif_aug:[0x4e5559,.5,.52],rif_sg556:[0x4b5155,.5,.52],rif_famas:[0x4f565a,.45,.55],rif_galilar:[0x4c4034,.4,.6],smg_mp5sd:[0x3f464a,.55,.5],smg_ump45:[0x474d51,.5,.55],smg_mac10:[0x3b4044,.45,.58],smg_p90:[0x444b4f,.5,.55],smg_bizon:[0x484f53,.45,.6],smg_mp7:[0x3f4549,.5,.55],smg_mp9:[0x424a4e,.5,.55],snip_awp:[0x6a6f74,.6,.45],snip_ssg08:[0x4a5054,.5,.5],snip_scar20:[0x4d5358,.55,.48],snip_g3sg1:[0x474d51,.5,.5],shot_nova:[0x3f4245,.45,.55],shot_mag7:[0x3c4145,.5,.5],shot_xm1014:[0x40464a,.5,.5],shot_sawedoff:[0x413a33,.4,.6],mach_m249:[0x3d4347,.55,.5],mach_negev:[0x3b4145,.55,.5]};
function makeWeaponMaterial(mesh,cfg,skinId=prefs.skinsByWeapon?.[cfg.id]||null,sourceMaterial=mesh.material){
const selected=uploadedSkins.find(s=>s.id===skinId&&s.weapon===cfg.id);if(selected&&mesh.geometry.getAttribute('uv')){const map=getSkinTexture(selected),fire=selected.name==='Fire Rate',wear=THREE.MathUtils.clamp(prefs.skinWearByWeapon?.[cfg.id]??0,0,1),fade=.08+wear*.68,material=new THREE.MeshStandardMaterial({color:new THREE.Color(1-fade,1-fade,1-fade),metalness:fire?.8:.12,roughness:Math.min(.98,(fire?.4:.5)+wear*.42),map,emissive:new THREE.Color(fire?0xff5c14:0x000000),emissiveMap:fire?map:null,emissiveIntensity:fire?.5:0});const wearSeed=((skinId||'x').split('').reduce((a,c)=>a+c.charCodeAt(0),0)%97)*.031;material.onBeforeCompile=shader=>{shader.uniforms.uScratchSet={value:getWearTexture('set')};shader.uniforms.uScratchOne={value:getWearTexture('one')};shader.uniforms.uWearSeed={value:wearSeed};shader.vertexShader='varying vec3 vObjPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvObjPos=position;');shader.fragmentShader='varying vec3 vObjPos;\nuniform sampler2D uScratchSet;uniform sampler2D uScratchOne;uniform float uWearSeed;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n#if defined(USE_MAP) && defined(WEAR_FX)\nfloat wearLevel=${wear.toFixed(3)};float wSeed=uWearSeed;float wBig=1.0-smoothstep(0.0,0.6,wearLevel);float chip=step(0.982,fract(sin(dot(vUv*vec2(173.1,91.7),vec2(12.9898,78.233)))*43758.5453));float scratchA=step(0.991,fract(sin(vUv.y*741.0+vUv.x*19.0)*91.17));float scratchB=step(0.994,fract(sin(vUv.y*311.0-vUv.x*7.0)*53.71));float longScratch=scratchB*smoothstep(0.12,0.18,fract(vUv.x*13.0))*(1.0-smoothstep(0.72,0.9,abs(fract(vUv.y*4.0)-0.5)));float damage=clamp(chip*0.28+scratchA*0.34+longScratch*0.62,0.0,1.0)*wearLevel;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.035,0.038,0.036),damage);\nfloat wLvl=wearLevel;float wSeed=uWearSeed;\nvec3 op=vObjPos;\nfloat band=step(0.55,fract(op.z*3.4+wSeed));\nfloat band2=step(0.62,fract(op.y*9.0+wSeed*1.7));\nfloat speck=step(0.86,fract(sin(dot(floor(op.xz*40.0),vec2(127.1,311.7)))*43758.5453));\nfloat scTotal=clamp(step(0.30,wLvl)*band*band2*0.9+step(0.55,wLvl)*speck,0.0,1.0);\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.58,0.56,0.52),scTotal*0.95);\ndiffuseColor.rgb*=mix(1.0,0.72,wLvl*0.8);\n#endif`)};return material}return new THREE.MeshStandardMaterial({color:0x090a0b,metalness:/barrel|metal|slide|receiver|sight|scope|bolt|trigger/i.test(mesh.name)?.72:.38,roughness:.72})}
function knifeMatFor(name,wearOverride){
 const key=(name||'').toLowerCase();
 // the knife wears whichever finish is equipped for it
 const skin=activeSkinFor(KNIFE_CFG);
 if(skin&&skin.url){
  const map=getSkinTexture(skin);
  const w=THREE.MathUtils.clamp(wearOverride!=null?wearOverride:(prefs.skinWearByWeapon?.[KNIFE_CFG.id]??0),0,1);
  const shade=new THREE.Color(1-w*.55,1-w*.55,1-w*.55);
  const mat=new THREE.MeshStandardMaterial({map,metalness:.72,roughness:.34+w*.4,color:shade});
  const wearSeed=((skin.id||'x').split('').reduce((a,c)=>a+c.charCodeAt(0),0)%97)*.031;
  mat.onBeforeCompile=shader=>{shader.uniforms.uScratchSet={value:getWearTexture('set')};shader.uniforms.uScratchOne={value:getWearTexture('one')};shader.uniforms.uWearSeed={value:wearSeed};
   shader.fragmentShader='uniform sampler2D uScratchSet;uniform sampler2D uScratchOne;uniform float uWearSeed;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n#ifdef USE_UV\nfloat wLvl=${w.toFixed(3)};float wSeed=uWearSeed;vec2 suv=fract(vUv*1.9+vec2(wSeed,wSeed*1.7));float setMask=texture2D(uScratchSet,suv).a*step(0.72,wLvl);float oneMask=clamp(texture2D(uScratchOne,fract(vUv*4.3+wSeed*2.3)).a*step(0.38,wLvl)+texture2D(uScratchOne,fract(vUv*6.1+wSeed*1.1)).a*step(0.55,wLvl)+texture2D(uScratchOne,fract(vUv*8.7+wSeed)).a*step(0.78,wLvl),0.0,1.0);float scTotal=clamp(setMask*0.9+oneMask,0.0,1.0);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.055,0.05,0.045),scTotal*0.55);diffuseColor.rgb*=mix(1.0,0.62,wLvl*0.75);\n#endif`)};
  return mat;
 }
 const w2=THREE.MathUtils.clamp(wearOverride!=null?wearOverride:(prefs.skinWearByWeapon?.[KNIFE_CFG.id]??0),0,1);
 const dim=(c)=>{const col=new THREE.Color(c).multiplyScalar(1-w2*.62);return col};
 const mk2=(c,mt,rg)=>{
  const m=new THREE.MeshStandardMaterial({color:dim(c),metalness:mt,roughness:rg+w2*.35,envMapIntensity:1.5});
  m.onBeforeCompile=sh=>{sh.uniforms.uScratchSet={value:getWearTexture('set')};sh.uniforms.uScratchOne={value:getWearTexture('one')};
   sh.fragmentShader='uniform sampler2D uScratchSet;uniform sampler2D uScratchOne;\n'+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n#ifdef USE_UV\nfloat wLvl=${w2.toFixed(3)};vec2 suv=fract(vUv*2.4);float sm=texture2D(uScratchSet,suv).a*step(0.55,wLvl);float om=texture2D(uScratchOne,fract(vUv*5.7)).a*step(0.3,wLvl);float tot=clamp(sm*0.9+om,0.0,1.0);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.05,0.045,0.04),tot*0.75);\n#endif`)};
  return m};
 if(key.includes('003')||key.includes('blade'))return mk2(0xd8e0e6,.9,.22);
 if(key.includes('001')||key.includes('handle')||key.includes('grip'))return mk2(0x3a3f44,.7,.38);
 return mk2(0x9aa3ab,.82,.32)
}
const fbxLoader=(typeof FBXLoader!=='undefined')?new FBXLoader():null;

/* every gun is shown standing upright in the inspection preview; knives keep their own view */
const INSPECT_UPRIGHT={};
function uprightRotation(cfg,base){
  if(cfg&&cfg.knife)return base.slice();
  const box=new THREE.Box3().setFromObject(cfg.__probe||new THREE.Object3D());
  return base.slice();
}
const KNIFE_VIEW={melee_knife:{scale:.34,off:[.31,-.17,-.68],rot:[0,Math.PI/2,0]},
 melee_karambit:{scale:.30,off:[.22,-.10,-.46],rot:[0,Math.PI/2,0]},
 melee_butterfly:{scale:.32,off:[.26,-.14,-.58],rot:[0,Math.PI/2,0]},
 melee_tactical:{scale:.36,off:[.28,-.16,-.62],rot:[0,Math.PI/2,0]},
 melee_kukri:{scale:.30,off:[.28,-.16,-.62],rot:[0,Math.PI/2,0]},
 melee_m9:{scale:.32,off:[.30,-.16,-.64],rot:[0,Math.PI/2,0]}};
function loadModel(cfg){if(cfg.fbx&&fbxLoader){cfg={...cfg,id:'m:'+cfg.fbx};if(modelCache.has(cfg.id)){const c=modelCache.get(cfg.id);modelCache.delete(cfg.id);modelCache.set(cfg.id,c);return c}const p=new Promise((res,rej)=>fbxLoader.load(cfg.fbx,o=>{o.traverse(n=>{if(n.isMesh){const ms=Array.isArray(n.material)?n.material:[n.material];const mp=ms.map(m=>knifeMatFor(m&&m.name));n.material=Array.isArray(n.material)?mp:mp[0]}});res({scene:o,animations:[]})},undefined,rej));modelCache.set(cfg.id,p);return p}if(cfg.obj){cfg={...cfg,id:'m:'+cfg.obj};if(modelCache.has(cfg.id)){const cached=modelCache.get(cfg.id);modelCache.delete(cfg.id);modelCache.set(cfg.id,cached);return cached}const objPromise=new Promise((resolve,reject)=>objLoader.load(cfg.obj,obj=>{obj.traverse(n=>{if(n.isMesh){const mats=Array.isArray(n.material)?n.material:[n.material];const mapped=mats.map(m=>knifeMatFor(m.name));n.material=Array.isArray(n.material)?mapped:mapped[0]}});resolve({scene:obj,animations:[]})},undefined,reject));modelCache.set(cfg.id,objPromise);return objPromise}cfg={...cfg,id:'m:'+(cfg.glb||cfg.model||cfg.id)};if(modelCache.has(cfg.id)){const cached=modelCache.get(cfg.id);modelCache.delete(cfg.id);modelCache.set(cfg.id,cached);return cached}if(!loader._meshopt){loader.setMeshoptDecoder(MeshoptDecoder);loader._meshopt=true}const __src=cfg.glb||cfg.model;const promise=new Promise((resolve,reject)=>loader.load(__src,gltf=>resolve({scene:gltf.scene,animations:gltf.animations||[]}),undefined,reject));modelCache.set(cfg.id,promise);const evict=()=>{while(modelCache.size>3)modelCache.delete(modelCache.keys().next().value)};promise.then(evict,evict);return promise}
function playWeaponClip(name){if(!weaponDecor?.actions?.size)return false;const key=name.toLowerCase(),action=weaponDecor.actions.get(key)||[...weaponDecor.actions.entries()].find(([clipName])=>clipName.includes(key))?.[1];if(!action)return false;for(const other of weaponDecor.actions.values())if(other!==action)other.stop();action.reset();action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();weaponDecor.activeAction=action;return true}
function clearWeaponView(){if(!weaponView&&!vmOffset)return;const old=vmOffset||weaponView;camera.remove(old);old.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()});weaponView=null;weaponDecor=null;vmOffset=null}

// ---------------------------------------------------------------
// VIEWMODEL CUSTOMISATION
// Purely visual: `vmOffset` sits between the camera and the whole
// arms+weapon rig, so X/Y/Z position, rotation and scale move the pair
// together. Nothing here is ever read by collision, movement, camera
// aim, damage or hit detection.
// ---------------------------------------------------------------
const VM_PRESETS=[
 {id:'default',name:'ПО УМОЛЧАНИЮ',v:{x:0,y:0,z:0,rx:0,ry:0,rz:0,scale:1}},
 {id:'centered',name:'ПО ЦЕНТРУ',v:{x:-0.09,y:0.02,z:0.02,rx:0,ry:0,rz:0,scale:1}},
 {id:'left',name:'СЛЕВА',v:{x:-0.16,y:0,z:0.02,rx:0,ry:0.06,rz:0,scale:1}},
 {id:'right',name:'СПРАВА',v:{x:0.06,y:-0.01,z:0,rx:0,ry:-0.06,rz:0,scale:1}},
 {id:'compact',name:'КОМПАКТНО',v:{x:-0.04,y:-0.03,z:0.1,rx:0.02,ry:0,rz:0,scale:0.86}},
];
function applyViewmodelOffsets(){
  if(!vmOffset)return;
  const v=prefs.viewmodel||defaults.viewmodel;
  const n=(x)=>typeof x==='number'&&isFinite(x)?x:0;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  vmOffset.position.set(n(v.x),n(v.y),n(v.z));
  vmOffset.rotation.set(n(v.rx)*Math.PI/180,n(v.ry)*Math.PI/180,n(v.rz)*Math.PI/180);
  vmOffset.scale.setScalar(clamp(n(v.scale)||1,0.5,2));
}
function setViewmodelPatch(patch,presetId){
  prefs.viewmodel={...(prefs.viewmodel||defaults.viewmodel),...patch};
  if(presetId)prefs.viewmodel.preset=presetId;
  applyViewmodelOffsets();save();renderViewmodelControls();
}
function renderViewmodelControls(){
  const v=prefs.viewmodel||defaults.viewmodel;
  const set=(id,val,label)=>{const el=$(id);if(!el)return;el.value=val;const out=$('#'+id+'-val');if(out)out.textContent=label;};
  set('vm-x',v.x,(+v.x).toFixed(2));
  set('vm-y',v.y,(+v.y).toFixed(2));
  set('vm-z',v.z,(+v.z).toFixed(2));
  set('vm-rx',v.rx,Math.round(v.rx)+'°');
  set('vm-ry',v.ry,Math.round(v.ry)+'°');
  set('vm-rz',v.rz,Math.round(v.rz)+'°');
  set('vm-scale',v.scale,(+v.scale).toFixed(2));
  document.querySelectorAll('#vm-presets .vm-preset').forEach(b=>b.classList.toggle('active',b.dataset.preset===(v.preset||'custom')));
  drawViewmodelPreview();
}
function setupViewmodel(){
  const box=$('#vm-presets');
  if(box&&!box.dataset.built){
    box.dataset.built='1';
    box.innerHTML=VM_PRESETS.map(p=>'<button class="vm-preset" data-preset="'+p.id+'">'+p.name+'</button>').join('')
      +'<button class="vm-preset" data-preset="custom">СВОЁ</button>';
    box.querySelectorAll('.vm-preset').forEach(b=>{
      b.onclick=()=>{
        if(b.dataset.preset==='custom'){setViewmodelPatch({},'custom');return}
        const preset=VM_PRESETS.find(p=>p.id===b.dataset.preset);
        if(preset)setViewmodelPatch({...preset.v},preset.id);
        playSound(VOICE.click,true,1,.5);
      };
    });
  }
  const bind=(id,key,transform=(x)=>x)=>{
    const el=$(id);if(!el)return;
    el.oninput=()=>{
      const raw=parseFloat(el.value);
      const out=$('#'+id+'-val');
      if(out)out.textContent=key==='rx'||key==='ry'||key==='rz'?Math.round(raw)+'°':raw.toFixed(2);
      setViewmodelPatch({[key]:transform(raw)},'custom');
    };
  };
  bind('vm-x','x');bind('vm-y','y');bind('vm-z','z');
  bind('vm-rx','rx');bind('vm-ry','ry');bind('vm-rz','rz');
  bind('vm-scale','scale');
  const reset=$('#vm-reset');
  if(reset)reset.onclick=()=>{setViewmodelPatch({...VM_PRESETS[0].v},'default');toast('ОТОБРАЖЕНИЕ СБРОШЕНО')};
  renderViewmodelControls();
}


/* ==================== VIEWMODEL PREVIEW · REAL 3D ====================
   A second renderer draws the same weapon + hands geometry the match uses, with the
   exact vmOffset transform and the real camera FOV. Drag rotates the model. */
const vmPrev={renderer:null,scene:null,camera:null,root:null,group:null,model:null,token:0,spin:0,dragging:false,lastX:0,lastY:0,yaw:0,pitch:0,raf:0};
function vmPrevInit(){
  const cv=$('#vm-preview');if(!cv)return null;
  if(vmPrev.renderer)return vmPrev;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const w=cv.clientWidth||360,h=cv.clientHeight||150;
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
  const r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:false,powerPreference:'low-power'});
  r.setPixelRatio(dpr);r.setSize(w,h,false);
  r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
  const sc=new THREE.Scene();sc.background=new THREE.Color(0x0c110d);
  sc.add(new THREE.HemisphereLight(0xdfe9d8,0x1a221c,1.35));
  const key=new THREE.DirectionalLight(0xffffff,2.1);key.position.set(-1.6,2.2,1.4);sc.add(key);
  const rim=new THREE.DirectionalLight(0xc6f06b,.85);rim.position.set(2.2,.6,-1.6);sc.add(rim);
  const cam=new THREE.PerspectiveCamera(76,w/h,.01,20);cam.position.set(0,0,0);cam.rotation.order='YXZ';
  vmPrev.renderer=r;vmPrev.scene=sc;vmPrev.camera=cam;vmPrev.root=new THREE.Group();sc.add(vmPrev.root);
  /* drag to spin */
  cv.addEventListener('pointerdown',e=>{vmPrev.dragging=true;vmPrev.lastX=e.clientX;vmPrev.lastY=e.clientY;cv.setPointerCapture?.(e.pointerId)});
  cv.addEventListener('pointermove',e=>{if(!vmPrev.dragging)return;
    vmPrev.yaw+=(e.clientX-vmPrev.lastX)*.008;vmPrev.pitch=Math.max(-.5,Math.min(.5,vmPrev.pitch+(e.clientY-vmPrev.lastY)*.005));
    vmPrev.lastX=e.clientX;vmPrev.lastY=e.clientY;vmPrevDraw()});
  const stop=()=>{vmPrev.dragging=false};
  cv.addEventListener('pointerup',stop);cv.addEventListener('pointercancel',stop);cv.addEventListener('pointerleave',stop);
  return vmPrev;
}
function vmPrevDispose(){
  if(vmPrev.group){vmPrev.root.remove(vmPrev.group);vmPrev.group.traverse(o=>{if(o.geometry&&!o.userData.shared)o.geometry.dispose()});vmPrev.group=null;vmPrev.model=null}
}
function vmPrevDraw(){
  if(!vmPrev.renderer)return;
  const cam=vmPrev.camera,root=vmPrev.root;
  const v=prefs.viewmodel||defaults.viewmodel;
  /* the very same transform the match applies to the weapon group */
  root.position.set(+v.x||0,+v.y||0,+v.z||0);
  root.rotation.set((+v.rx||0)*Math.PI/180+vmPrev.pitch,(+v.ry||0)*Math.PI/180+vmPrev.yaw,(+v.rz||0)*Math.PI/180);
  const sc=Math.max(.5,Math.min(2,+v.scale||1));
  root.scale.setScalar(sc);
  cam.fov=Math.max(40,Math.min(120,prefs.fov||76));cam.aspect=(vmPrev.renderer.domElement.clientWidth||360)/(vmPrev.renderer.domElement.clientHeight||150);cam.updateProjectionMatrix();
  vmPrev.renderer.render(vmPrev.scene,cam);
}
function vmPrevLoop(){vmPrev.raf=0;if(!vmPrev.renderer)return;
  const cv=$('#vm-preview');if(!cv||cv.offsetParent===null)return;
  vmPrev.raf=requestAnimationFrame(vmPrevLoop);
  if(!vmPrev.dragging){vmPrev.yaw*=0.94;vmPrev.pitch*=0.94}
  vmPrevDraw()}
function vmPrevRebuild(){
  /* inspection preview also uses the real rigged arms */
  const st=vmPrevInit();if(!st)return;
  const cfg=(typeof equippedWeapon==='function'&&state==='playing'&&player)?equippedWeapon():(weapons.find(w=>w.id===prefs.weapon)||weapons[0]);
  if(!cfg)return;
  const token=++vmPrev.token;
  vmPrevDispose();
  const group=new THREE.Group();vmPrev.root.add(group);vmPrev.group=group;
  const holder=new THREE.Group();group.add(holder);
  /* a dim ground grid so depth reads */
  if(!vmPrev.grid){const g=new THREE.GridHelper(3,.9,0x2a352c,0x1a221c);g.position.y=-.42;vmPrev.scene.add(g);vmPrev.grid=g}
  loadModel(cfg).then(source=>{
    if(token!==vmPrev.token)return;
    const object=source.scene.clone(true);
    object.traverse(n=>{if(n.isMesh){n.geometry=n.geometry.clone();n.material=makeWeaponMaterial(n,cfg,prefs.skinsByWeapon?.[cfg.id]||null,n.material)}});
    const box=new THREE.Box3().setFromObject(object),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    const max=Math.max(size.x,size.y,size.z)||1;
    const kView=(cfg&&cfg.knife)?(KNIFE_VIEW[activeKnife().id]||KNIFE_VIEW.melee_knife):null;
    const cfgV=kView?{...cfg,scale:kView.scale,offset:kView.off,rotation:kView.rot}:cfg;
    object.scale.setScalar(cfgV.scale*1.10/max);
    object.position.sub(center.multiplyScalar(object.scale.x));
    object.rotation.set(...cfgV.rotation);
    object.position.x+=cfgV.offset[0];object.position.y+=cfgV.offset[1];object.position.z+=cfgV.offset[2];
    holder.add(object);vmPrev.model=object;
    /* hands: reuse the in-match builder, hidden if it fails */
    loadArms().then(A=>{if(token!==vmPrev.token)return;let r;try{r=cloneSkinned(A.scene)}catch(e){r=A.scene}r.scale.setScalar(1/A.h*((cfg&&cfg.knife)?.46:.52));r.position.set(0,-.30,.02);r.rotation.set(0,Math.PI,0);holder.add(r);vmPrev.hands=r;vmPrevDraw()}).catch(()=>{})
    vmPrevDraw();
  }).catch(()=>{});
}
function drawViewmodelPreview(){vmPrevRebuild();if(!vmPrev.raf)vmPrevLoop()}
window.__vmPrevDbg=()=>({built:!!vmPrev.renderer,model:!!vmPrev.model,fov:vmPrev.camera&&vmPrev.camera.fov,raf:vmPrev.raf})
window.__chStyle=()=>crosshairStyle();
window.__weCh=(patch)=>{if(patch){prefs.crosshair={...prefs.crosshair,...patch};save()}applyCrosshair();renderCrosshairControls();return JSON.stringify(prefs.crosshair)}
window.__weUp=()=>{const r=[];for(const src of uploadedSkins){const p=upgradeChanceFor(src,uploadedSkins.find(t=>t.name==='Great Times'));if(p)r.push(src.name+'/'+src.weapon+' -> GT = '+p+'%')}return r.slice(0,12)}
window.__weUp2=()=>{const gt=uploadedSkins.find(s=>s.name==='Great Times');const out=[];for(const s of uploadedSkins.slice(0,14)){out.push(s.name+'('+skinBaseValue(s)+') -> '+gt.name+'('+skinBaseValue(gt)+') = '+upgradeChanceFor(s,gt)+'%')}return out}


/* ---------- attach the real arms to the viewmodel ---------- */
const ARMS_OFFSET={pos:[0,-.30,.02],rot:[0,Math.PI,0],scale:1};
function attachRealArms(holder,cfg){
  const token=(holder.userData.armToken=(holder.userData.armToken||0)+1);
  loadArms().then(A=>{
    if(token!==holder.userData.armToken)return;
    if(weaponDecor&&weaponDecor.hands&&weaponDecor.hands.root){holder.remove(weaponDecor.hands.root)}
    let root;
    try{root=cloneSkinned(A.scene)}catch(e){root=A.scene}
    root.traverse(n=>{
      if(n.isSkinnedMesh){n.frustumCulled=false;n.castShadow=false}
      /* arms.fbx also carries the source scene's knife / pistol / sculpt props.
         The viewmodel draws its own weapon, so those would be a second gun in
         the player's hands — hide every non-arm node. */
      if(n.name==='knife'||n.name==='pistol'||n.name==='sculpt')n.visible=false;
      if(n.isMesh&&!n.isSkinnedMesh)n.visible=false;
    });
    /* never rely on the source material: the rig was invisible in the game */
    root.traverse(n=>{
      if(!n.isSkinnedMesh)return;
      const mats=Array.isArray(n.material)?n.material:[n.material];
      for(const m of mats){
        if(!m)continue;
        m.side=THREE.DoubleSide; m.transparent=false; m.opacity=1;
        m.depthTest=true; m.depthWrite=true; m.alphaTest=0;
        m.color=m.color||new THREE.Color(0xffffff); m.color.setRGB(1,1,1);
        m.roughness=.86; m.metalness=.03; m.toneMapped=false;
        m.needsUpdate=true;
      }
    });
    const holder2=new THREE.Group();
    /* arms.fbx is authored at ~131 Blender units tall. Normalising by its own
       height made the rig the size of a fingernail, so scale from the model's
       actual bounding box instead and push it forward under the gun. */
    /* The FBX rig is ~131 units tall and its SkinnedMesh carries its own 100x
       scale, so sizing by the mesh bounding box came out at 0.0087 — the rig was
       literally a centimetre tall. Size by the SKELETON instead. */
    let sc=0.012;
    try{
      const bonesBox=new THREE.Box3();
      root.updateWorldMatrix(true,true);
      root.traverse(n=>{if(n.isBone)bonesBox.expandByPoint(n.getWorldPosition(new THREE.Vector3()))});
      const bh=bonesBox.max.y-bonesBox.min.y;
      if(bh>1e-4)sc=((cfg&&cfg.knife)?0.34:0.40)/bh;
    }catch(e){}
    root.scale.setScalar(sc);
    root.position.set(0,(cfg&&cfg.knife)?-0.30:-0.26,-0.06);
    root.rotation.set(0,Math.PI,0);
    window.__armsDbg={h:+A.h.toFixed(3),sc:sc};
    /* the gun is drawn by createWeaponView at offset [x,y,z]; the rig has to be
       placed there too, or the arms end up behind the camera. */
    try{
      window.__armsBox={ok:1};
    }catch(e){window.__armsBox={err:String(e&&e.message)}}
    try{
      /* the gun sits at cfg.offset in the viewmodel; the rig goes just behind
         and below it so both hands land on the weapon, not in front of the lens */
      /* the holder is placed in CAMERA space: just under and in front of the
         lens, where the gun is held. root keeps only its own skeleton offset. */
      /* placed in CAMERA space, just under and behind the gun */
      holder2.position.set(0.10,-0.30,-0.30);
      holder2.scale.setScalar(1.0);
      holder2.rotation.set(0,0,0);
      root.position.set(0,0,0);
    }catch(e){}
    holder2.add(root);holder.add(holder2);
    const bones=armsBoneIndex(root);
    weaponDecor.hands={root:holder2,real:root,bones,left:bones.L.hand,right:bones.R.hand,
      lBase:bones.L.hand?bones.L.hand.rotation.clone():new THREE.Euler(),
      rBase:bones.R.hand?bones.R.hand.rotation.clone():new THREE.Euler(),
      fBase:bones.L.forearm?bones.L.forearm.rotation.clone():new THREE.Euler(),
      frBase:bones.R.forearm?bones.R.forearm.rotation.clone():new THREE.Euler()};
    /* legacy fields so the old hand-animation code does not crash */
    if(!weaponDecor.hands.left)weaponDecor.hands.left=new THREE.Object3D();
    if(!weaponDecor.hands.right)weaponDecor.hands.right=new THREE.Object3D();
    weaponDecor.hands.left.userData=weaponDecor.hands.left.userData||{};
    weaponDecor.hands.right.userData=weaponDecor.hands.right.userData||{};
    if(!weaponDecor.hands.left.userData.base){weaponDecor.hands.left.userData.base=new THREE.Vector3();weaponDecor.hands.left.userData.rot=new THREE.Euler()}
    if(!weaponDecor.hands.right.userData.base){weaponDecor.hands.right.userData.base=new THREE.Vector3();weaponDecor.hands.right.userData.rot=new THREE.Euler()}
    armsCache.ready=armsCache.ready||A;
  }).catch(()=>{});
}
/* per-frame rig animation: called from the viewmodel update with the current action state */
function animateRealArms(dt,cfg){
  const H=weaponDecor&&weaponDecor.hands;
  if(!H||!H.real)return;
  const B=H.bones;
  const moving=Math.min(1,moveBlend||0);
  const t=elapsed;
  /* idle breathing + movement sway */
  const sway=Math.sin(t*1.6)*.012+Math.sin(t*3.1)*.005;
  const bob=Math.sin(t*7)*.01*moving;
  if(B.L.forearm){armsSetBone(B.L.forearm,0,0,0);B.L.forearm.position.y=0}
  const baseX=H.fBase.x,baseY=H.fBase.y;
  if(B.L.forearm){B.L.forearm.rotation.x=baseX+sway*.5; B.L.forearm.rotation.y=baseY+bob*.5}
  if(B.R.forearm){B.R.forearm.rotation.x=H.frBase.x-sway*.4; B.R.forearm.rotation.y=H.frBase.y-bob*.4}
  /* grip: fingers curl, tighter while firing */
  const firing=weaponDecor.fire>0?1:0;
  armsCurl(B,'R',.55+firing*.22);
  const twoHand=!cfg.knife;
  armsCurl(B,'L',twoHand?.5:.12);
  /* left hand leaves the frame during a knife inspect (right hand only) */
  /* the arm rig must stay in the frame while playing */
  if(H.root){H.root.visible=(state==='playing'&&actionType!=='inspect')}
  const knifeInspecting=cfg.knife&&actionType==='inspect';
  if(B.L.hand){
    const target=knifeInspecting?1:0;
    H._lHide=(H._lHide===undefined?0:H._lHide)+(target-H._lHide)*Math.min(1,dt*7);
    B.L.hand.rotation.z=H.lBase.z+H._lHide*1.25;
    B.L.hand.rotation.x=H.lBase.x-H._lHide*.55;
    if(B.L.arm)B.L.arm.rotation.z=(B.L.arm.userData.bz||0)+H._lHide*1.1;
    if(B.L.arm&&B.L.arm.userData.bz===undefined)B.L.arm.userData.bz=B.L.arm.rotation.z;
  }
  if(B.R.hand){B.R.hand.rotation.z=H.rBase.z+Math.sin(t*1.9)*.02}
  /* FIX: several clones of one FBX share the same Skeleton object, so the last
     copy's bones moved the first copy's skin — that is why the rig vanished.
     A SkinnedMesh must own its own skeleton after cloning. */
  if(!H.skeletonFixed){
    H.skeletonFixed=1;
    H.real.traverse(n=>{
      if(!n.isSkinnedMesh||!n.skeleton)return;
      try{
        const old=n.skeleton;
        const bones=old.bones.map(b=>{
          let found=null;
          H.real.traverse(o=>{if(!found&&o.isBone&&o.name===b.name)found=o});
          return found||b;
        });
        n.skeleton=new THREE.Skeleton(bones,old.boneInverses);
        n.bind(n.skeleton,new THREE.Matrix4());
      }catch(e){}
    });
  }
}

function createWeaponView(){if(!player||!camera)return;clearWeaponView();const offsetGroup=new THREE.Group();camera.add(offsetGroup);const group=new THREE.Group();offsetGroup.add(group);weaponView=group;vmOffset=offsetGroup;applyViewmodelOffsets();const cfg=equippedWeapon();const kView=(cfg&&cfg.knife)?(KNIFE_VIEW[activeKnife().id]||KNIFE_VIEW.melee_knife):null;
if(cfg&&cfg.knife&&kView){const handIdx=(()=>{let i=0;return weaponDecor&&weaponDecor.hands?0:-1})();}
if(cfg&&cfg.knife&&!inspStage._knifeWired){inspStage._knifeWired=1;}const cfgV=kView?{...cfg,scale:kView.scale,offset:kView.off,rotation:kView.rot}:cfg;
const placeholder=()=>{const root=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(.14,.15,.62),new THREE.MeshStandardMaterial({color:0x262a2d,metalness:.55,roughness:.46}));body.position.z=-.04;const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.025,.03,.35,8),new THREE.MeshStandardMaterial({color:0x899094,metalness:.82,roughness:.3}));barrel.rotation.x=Math.PI/2;barrel.position.z=-.42;const grip=new THREE.Mesh(new THREE.BoxGeometry(.12,.23,.14),new THREE.MeshStandardMaterial({color:0x17191b,roughness:.75}));grip.position.set(0,-.17,.12);root.add(body,barrel,grip);return root};
const fallback=placeholder();fallback.name='fallback';fallback.visible=false;fallback.position.set(...cfg.offset);group.add(fallback);weaponDecor={flash:null,model:fallback,baseY:cfg.offset[1],fire:0,reload:0,mixer:null,actions:new Map(),activeAction:null,fireWrap:null,guns:null,hands:null};if(cfg.id!=='pist_elite'){attachRealArms(group,cfg);
  {const magMat=new THREE.MeshStandardMaterial({color:0x2b2f33,roughness:.45,metalness:.55});
 const mag=new THREE.Mesh(new THREE.BoxGeometry(.06,.17,.10),magMat);
 mag.position.set(cfg.offset[0]-.012,cfg.offset[1]-.135,cfg.offset[2]+.02);mag.visible=false;group.add(mag);weaponDecor.mag=mag;
 const mag2=mag.clone();mag2.material=magMat.clone();mag2.visible=false;group.add(mag2);weaponDecor.mag2=mag2}}
const cfgKey=cfg.id,promise=loadModel(cfg)
promise.then(source=>{if(state!=='playing'||weaponView!==group||equippedWeapon()?.id!==cfgKey)return;const object=source.scene.clone(true);object.traverse(n=>{if(n.isMesh){n.geometry=n.geometry.clone();n.castShadow=true;n.material=makeWeaponMaterial(n,cfg,prefs.skinsByWeapon?.[cfg.id]||null,n.material)}});const box3=new THREE.Box3().setFromObject(object),size=box3.getSize(new THREE.Vector3()),center=box3.getCenter(new THREE.Vector3());const max=Math.max(size.x,size.y,size.z)||1;object.scale.setScalar(cfgV.scale*1.10/max);object.position.sub(center.multiplyScalar(object.scale.x));object.rotation.set(...cfgV.rotation);object.position.x+=cfgV.offset[0];object.position.y+=cfgV.offset[1];object.position.z+=cfgV.offset[2];group.remove(fallback);fallback.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()});group.add(object);weaponDecor.model=object;weaponDecor.baseY=cfg.offset[1];
if(cfg.id==='pist_elite'){const mirror=new THREE.Group(),obj2=object.clone(true);obj2.traverse(n=>{if(n.isMesh){n.geometry=n.geometry.clone();for(const m of Array.isArray(n.material)?n.material:[n.material])m.side=THREE.DoubleSide}});mirror.scale.x=-1;mirror.add(obj2);group.add(mirror);weaponDecor.guns=[{mount:object,side:1,kick:0,base:object.rotation.x,baseZ:object.position.z,baseY:object.position.y,baseX:object.position.x,baseRZ:object.rotation.z},{mount:mirror,side:-1,kick:0,base:0,baseZ:0,baseY:0,baseRZ:0}]}
const viewSkin=activeSkinFor(cfg);if(viewSkin&&viewSkin.name==='Fire Rate')addFireWrap(group,object);if(source.animations.length){weaponDecor.mixer=new THREE.AnimationMixer(object);weaponDecor.actions=new Map(source.animations.map(clip=>[clip.name.toLowerCase(),weaponDecor.mixer.clipAction(clip)]));if(actionType==='reload')playWeaponClip('reload');else if(actionType==='inspect')playWeaponClip('inspect')}}).catch(()=>{if(weaponView===group)fallback.visible=true});
const flash=new THREE.Mesh(new THREE.ConeGeometry(.07,.24,9),new THREE.MeshBasicMaterial({color:0xffd178,transparent:true,opacity:.9}));flash.rotation.x=-Math.PI/2;flash.position.set(cfg.offset[0],cfg.offset[1]+.01,cfg.offset[2]-.62);flash.visible=false;group.add(flash);weaponDecor.flash=flash;
}
function buildPlayer(){const m=maps[match.map],pos=match.side==='blue'?m.spawnA[0]:m.spawnB[0],loadout=isBombMode()?['pist_glock18',null,null,null,null]:(prefs.loadouts[match.side]||defaults.loadouts.blue).slice(),slotByHud={PISTOL:0,RIFLE:1,SMG:2,SHOTGUN:4,SNIPER:3,HEAVY:1};const list=loadout.map(id=>weapons.find(w=>w.id===id)||weapons[0]),selectedSlot=isBombMode()?0:1;player={pos:new THREE.Vector3(pos[0],1.65,pos[1]),velY:0,health:100,armor:50,slot:match.mode==='arms'?0:selectedSlot,armsIndex:0,loadout,ammo:list.map(w=>w.mag),reserve:list.map(w=>w.reserve),lastShot:-Infinity,reloading:false,reloadAt:0,kills:0,deaths:0,aim:false,pendingShot:0,fanFire:false,defuseKit:false,grenades:[]};camera.position.copy(player.pos);camera.rotation.order='YXZ';createWeaponView();}

/* ===== real agent models for bots (T / CT) ===== */
const AGENT_MODELS={blue:'uploads/agent_ct.glb',red:'uploads/agent_t.glb'};
const agentCache={},agentFailed={};
function agentFor(team){
 if(agentCache[team])return agentCache[team];
 if(agentFailed[team])return null;
 const url=AGENT_MODELS[team];
 const p=loadModel({id:'__agent_'+team,model:url}).then(src=>{
   const box=new THREE.Box3().setFromObject(src.scene),size=box.getSize(new THREE.Vector3());
   const h=size.y||1.8,scale=1.8/h;
   agentCache[team]={scene:src.scene,scale,yOff:-box.min.y*scale};
   return agentCache[team];
 }).catch(()=>{agentFailed[team]=true;return null});
 agentCache[team]=null;agentCache['p_'+team]=p;
 return null;
}
function dressBot(bot,team){
 agentFor(team);
 const p=agentCache['p_'+team];
 if(!p)return;
 p.then(agent=>{
  if(!agent||bot.dead)return;
  const rig=agent.scene.clone(true);
  rig.scale.setScalar(agent.scale);
  rig.position.y=agent.yOff;
  rig.rotation.y=Math.PI;
  const keep=[];bot.group.traverse(o=>{if(o.isMesh&&!(bot.hitMeshes||[]).includes(o)&&o!==rig)keep.push(o)});
  const gunGroup=bot.gun;
  bot.group.clear();bot.group.add(rig);keep.forEach(o=>{try{bot.group.add(o)}catch(e){}});bot.rig=true;
  if(gunGroup&&!gunGroup.parent){gunGroup.position.set(.05,1.14,.44);bot.group.add(gunGroup)}
  // hit boxes must stay part of the scene graph, otherwise shots cannot reach them
  (bot.hitMeshes||[]).forEach(m=>{if(m&&!m.parent)bot.group.add(m)});
  // keep the blocky hit boxes for hit detection, just do not draw them
  (bot.hitMeshes||[]).forEach(m=>{if(m)m.visible=false});
  const gm=(bot.gunMeshes||[]).find(m=>m&&m.parent);
  if(gm){const wp=new THREE.Vector3();rig.getWorldPosition(wp);bot.group.attach(gm);
   gm.position.set(0.17,1.12,0.30);gm.rotation.set(0,0,0);gm.scale.setScalar(1);gm.visible=true}
  bot.rigModel=rig;
 });
}

function createBot(team,index){const m=maps[match.map],arr=team==='blue'?m.spawnA:m.spawnB,start=arr[(index+1)%arr.length],group=new THREE.Group(),uniform=mat(team==='blue'?0x557d93:0x9a5147),armor=mat(team==='blue'?0x405e6b:0x713a35),skin=mat(0xb99776),dark=mat(0x272b27);const torso=new THREE.Mesh(new THREE.BoxGeometry(.65,.65,.38),uniform);torso.position.y=1.12;torso.castShadow=true;const vest=new THREE.Mesh(new THREE.BoxGeometry(.49,.42,.405),armor);vest.position.set(0,1.12,-.012);const head=new THREE.Mesh(new THREE.SphereGeometry(.2,10,8),skin);head.position.y=1.62;head.castShadow=true;const helmet=new THREE.Mesh(new THREE.SphereGeometry(.215,10,7,0,Math.PI*2,0,Math.PI*.55),dark);helmet.position.y=1.68;const legs=[];for(const x of [-.18,.18]){const l=new THREE.Mesh(new THREE.BoxGeometry(.19,.56,.22),dark);l.position.set(x,.45,0);l.castShadow=true;group.add(l);legs.push(l)}const limbs=[];for(const side of [-1,1]){const shoulder=new THREE.Group();shoulder.position.set(side*.34,1.42,.04);shoulder.rotation.x=-.72;shoulder.rotation.z=side*-.06;const upper=new THREE.Mesh(new THREE.BoxGeometry(.14,.32,.15),uniform);upper.position.y=-.16;upper.castShadow=true;const elbow=new THREE.Group();elbow.position.y=-.32;elbow.rotation.x=-.95;const fore=new THREE.Mesh(new THREE.BoxGeometry(.12,.3,.13),uniform);fore.position.y=-.15;fore.castShadow=true;const hand=new THREE.Mesh(new THREE.BoxGeometry(.11,.12,.12),skin);hand.position.y=-.31;hand.castShadow=true;elbow.add(fore,hand);shoulder.add(upper,elbow);group.add(shoulder);limbs.push(shoulder,fore,hand)}
const bw=botWeaponFor(index,team),gunLen=bw.hud==='SNIPER'?.6:bw.hud==='RIFLE'?.5:bw.hud==='SHOTGUN'?.46:.34,gunGroup=new THREE.Group();const gunBody=new THREE.Mesh(new THREE.BoxGeometry(.07,.09,gunLen),dark);gunBody.position.z=gunLen*.5;const gunMag=new THREE.Mesh(new THREE.BoxGeometry(.06,bw.hud==='SMG'?.19:.14,.09),dark);gunMag.position.set(0,-.09,gunLen*.16);gunGroup.add(gunBody,gunMag);
gunGroup.position.set(.05,1.14,.44);group.add(gunGroup);
const muzzle=new THREE.Mesh(new THREE.ConeGeometry(.05,.16,7),new THREE.MeshBasicMaterial({color:0xffd58a,transparent:true,opacity:.9,toneMapped:false}));muzzle.rotation.x=Math.PI/2;muzzle.position.set(0,1.2,.34+gunLen+.02);muzzle.visible=false;group.add(muzzle);
group.add(torso,vest,head,helmet);
if(team==='blue'){const mask=new THREE.Mesh(new THREE.BoxGeometry(.23,.17,.13),dark);mask.position.set(0,1.6,.13);group.add(mask);const visor=new THREE.Mesh(new THREE.BoxGeometry(.19,.05,.02),new THREE.MeshStandardMaterial({color:0x9fe3ff,emissive:0x2f7a94,emissiveIntensity:.75,roughness:.18,metalness:.2}));visor.position.set(0,1.64,.195);group.add(visor);for(const sx of [-.062,.062]){const filt=new THREE.Mesh(new THREE.CylinderGeometry(.034,.034,.055,10),dark);filt.rotation.x=Math.PI/2;filt.position.set(sx,1.54,.2);group.add(filt)}}
if(team==='red'){const hood=new THREE.Mesh(new THREE.SphereGeometry(.216,14,12),new THREE.MeshStandardMaterial({color:0x1c2023,roughness:.95}));hood.position.set(0,1.62,0);hood.scale.set(1,1.07,1.02);group.add(hood);const eyeBand=new THREE.Mesh(new THREE.BoxGeometry(.14,.05,.02),skin);eyeBand.position.set(0,1.645,.196);group.add(eyeBand);for(const sx of [-.034,.034]){const pupil=new THREE.Mesh(new THREE.SphereGeometry(.012,6,6),new THREE.MeshStandardMaterial({color:0x0a0c0c}));pupil.position.set(sx,1.646,.208);group.add(pupil)}const mouth=new THREE.Mesh(new THREE.BoxGeometry(.05,.015,.02),new THREE.MeshStandardMaterial({color:0x6d3f39,roughness:.8}));mouth.position.set(0,1.566,.204);group.add(mouth)}group.position.set(start[0],0,start[1]);scene.add(group);const bot={id:`${team}-${index}-${Date.now()}`,team,index,group,mesh:torso,hp:100,dead:false,respawnAt:0,state:'patrol',target:null,nextThink:Math.random(),nextShot:Math.random(),reaction:0,route:[],routeAt:0,searchAt:0,ammo:24,legs,muzzle,gun:gunGroup,arms:limbs,name:botNameFor(index,team),weapon:botWeaponFor(index,team),seed:Math.random()*9,plantAt:0,defuseAt:0};bot.tag=makeBotTag();group.add(bot.tag.sprite);drawBotTag(bot);{const gh=bot.weapon?.hud||'RIFLE',g=bot.gun;g.scale.setScalar(gh==='PISTOL'?.5:gh==='SMG'?.78:gh==='SHOTGUN'?1.05:gh==='SNIPER'?1.3:gh==='HEAVY'?1.15:1);
const part=(w,hh,dd,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,hh,dd),new THREE.MeshStandardMaterial({color:0x23282b,roughness:.5,metalness:.55}));m.position.set(x,y,z);g.add(m)};
if(gh==='SNIPER')part(.05,.055,.24,0,.085,.05);
if(gh==='HEAVY')part(.1,.2,.1,0,-.15,.03);
if(gh==='SHOTGUN')part(.085,.085,.26,0,0,.42);
if(gh==='PISTOL')g.position.set(.05,1.16,.32);
bot.muzzle.position.set(.05,1.16,.44+(gh==='SNIPER'?1.35:gh==='PISTOL'?.42:.86))}try{const g2=new THREE.CapsuleGeometry(.42,1.05,4,8);bot.hitProxy=new THREE.Mesh(g2,new THREE.MeshBasicMaterial({visible:false}));bot.hitProxy.userData.botPart=true;bot.hitProxy.material.colorWrite=false;bot.hitProxy.material.depthWrite=false;bot.hitProxy.renderOrder=-1;bot.hitProxy.position.y=.92;bot.hitProxy.userData.bot=bot;group.add(bot.hitProxy)}catch(e){}bot.hitMeshes=[torso,vest,head,helmet,...legs,...limbs];bot.hitMeshes.forEach(m=>{m.userData.hitBox=true});bot.gunMeshes=(gunGroup&&gunGroup.children)||[];bots.push(bot);botMeshes.push(torso,vest,head,helmet,...legs,...limbs,muzzle);try{dressBot(bot,team)}catch(e){}return bot;}
const CH_PRESETS=[
 {id:'classic',name:'КЛАССИК',v:{size:10,gap:4,thickness:2,color:'#c6f06b',style:'cross-arcs',dot:false,spreadEnabled:true}},
 {id:'dot',name:'ТОЧКА',v:{size:6,gap:0,thickness:4,color:'#ffffff',style:'dot',dot:true,spreadEnabled:false}},
 {id:'tight',name:'ПЛОТНЫЙ',v:{size:6,gap:2,thickness:2,color:'#7ef0c8',style:'cross-arcs',dot:false,spreadEnabled:true}},
 {id:'wide',name:'ШИРОКИЙ',v:{size:16,gap:8,thickness:2,color:'#ff8a6b',style:'cross-arcs',dot:true,spreadEnabled:true}},
 {id:'cross',name:'КРЕСТ',v:{size:14,gap:4,thickness:2,color:'#eaf0e3',style:'cross',dot:false,spreadEnabled:true}},
 {id:'circle',name:'КРУГ',v:{size:14,gap:5,thickness:2,color:'#c6f06b',style:'circle',dot:true,spreadEnabled:true}}
];
const CH_COLORS=['#c6f06b','#ffffff','#ff5f5f','#63c9ff','#ffd166','#b48cff','#7ef0c8'];
function renderCrosshairControls(){
 const c=prefs.crosshair||defaults.crosshair;
 const box=$('#ch-presets');
 if(box&&!box.dataset.built){
   box.dataset.built='1';
   box.innerHTML=CH_PRESETS.map(p=>`<button class="vm-preset" data-ch-preset="${p.id}">${p.name}</button>`).join('');
   box.querySelectorAll('.vm-preset').forEach(b=>b.onclick=()=>{
     const p=CH_PRESETS.find(x=>x.id===b.dataset.chPreset);if(!p)return;
     prefs.crosshair={...prefs.crosshair,...p.v};save();applyCrosshair();renderCrosshairControls();drawCrosshairPreview();
   });
 }
 const colBox=$('#ch-colors');
 if(colBox&&!colBox.dataset.built){
   colBox.dataset.built='1';
   colBox.innerHTML=CH_COLORS.map(col=>`<button class="ch-swatch" data-col="${col}" style="background:${col}" aria-label="${col}"></button>`).join('');
   colBox.querySelectorAll('.ch-swatch').forEach(b=>b.onclick=()=>{prefs.crosshair.color=b.dataset.col;save();applyCrosshair();renderCrosshairControls();drawCrosshairPreview()});
 }
 const bind=(id,key,parse=(x)=>x)=>{const el=document.getElementById(id);if(!el){window.__log&&window.__log('missing #'+id);return}
   el.oninput=()=>{const v=parse(el.type==='checkbox'?el.checked:el.value);prefs.crosshair[key]=v;
     const out=$('#'+id+'-val');if(out)out.textContent=v;
     save();
     /* applyCrosshair() repaints the preview itself — the separate call below was a no-op
        because drawCrosshairPreview read prefs before the field was written */
     applyCrosshair();
     drawCrosshairPreview();
     const lv=$('#ch-preview-label');if(lv)lv.textContent=crosshairStyle().style.toUpperCase()};
   if(el.type==='checkbox')el.checked=!!c[key];else el.value=c[key];
   const out=$('#'+id+'-val');if(out)out.textContent=c[key];
 };
 bind('ch-size','size',Number);bind('ch-gap','gap',Number);bind('ch-thick','thickness',Number);
 bind('ch-dot','dot');bind('ch-spread','spreadEnabled');
 document.querySelectorAll('#ch-colors .ch-swatch').forEach(b=>b.classList.toggle('active',b.dataset.col===c.color));
 document.querySelectorAll('#ch-presets .vm-preset').forEach(b=>{
   const p=CH_PRESETS.find(x=>x.id===b.dataset.chPreset);
   b.classList.toggle('active',!!p&&p.v.color===c.color&&p.v.style===(c.style||'cross-arcs')&&p.v.size===+c.size);
 });
 drawCrosshairPreview();
}
function spawnBots(){bots=[];const n=match.mode==='training'?Math.max(2,match.teamSize):match.teamSize;for(let i=0;i<n-1;i++)createBot(match.side,i);const opposite=match.side==='blue'?'red':'blue';for(let i=0;i<n;i++)createBot(opposite,i);}
function isBombMode(){return ['bomb','competitive','casual'].includes(match?.mode)}
function isFragMode(){return ['tdm','dm','arms'].includes(match?.mode)}
let mmTimer=null,mmLeft=0;
function drawMapPreview(mapId){const c=$('#mm-preview');if(!c)return;const ctx=c.getContext('2d'),w=c.width,h=c.height,m=maps[mapId];if(!m){ctx.clearRect(0,0,w,h);return}
const sc=Math.min(w,h)/(WORLD_HALF*2.1),cx=w/2,cy=h/2,px=x=>cx+x*sc,pz=z=>cy+z*sc;
ctx.clearRect(0,0,w,h);const grd=ctx.createLinearGradient(0,0,w,h);grd.addColorStop(0,'#1a241c');grd.addColorStop(1,'#0c1210');ctx.fillStyle=grd;ctx.fillRect(0,0,w,h);
ctx.strokeStyle='rgba(150,180,150,.09)';ctx.lineWidth=1;for(let n=-60;n<=60;n+=20){ctx.beginPath();ctx.moveTo(px(n),pz(-WORLD_HALF));ctx.lineTo(px(n),pz(WORLD_HALF));ctx.stroke();ctx.beginPath();ctx.moveTo(px(-WORLD_HALF),pz(n));ctx.lineTo(px(WORLD_HALF),pz(n));ctx.stroke()}
ctx.fillStyle='rgba(168,186,168,.42)';for(const b of m.boxes){const [x,z,bw,bd]=b;ctx.fillRect(px(x-bw/2),pz(z-bd/2),bw*sc,bd*sc)}
const tint={city:'#7f8b74',industry:'#6b7a80',interior:'#6d6f68',range:'#7c856a',desert:'#a98a5d',night:'#5c6f86',arctic:'#9db4bd'}[mapId]||'#8a947f';
ctx.fillStyle=tint;ctx.globalAlpha=.22;for(const [ang,rad,w,d] of DISTRICT_ROOMS){const a=ang*Math.PI/180;ctx.fillRect(px(Math.cos(a)*rad-w/2),pz(Math.sin(a)*rad-d/2),w*sc,d*sc)}ctx.globalAlpha=1;
ctx.strokeStyle=tint;ctx.lineWidth=1.5;ctx.strokeRect(px(-WORLD_HALF),pz(-WORLD_HALF),WORLD_HALF*2*sc,WORLD_HALF*2*sc);
const sites=siteZones(m);sites.forEach((z,i)=>{const x=px(z[0]),y=pz(z[1]);ctx.strokeStyle=i?'#78c7ef':'#ebc15d';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x-9,y-9);ctx.lineTo(x+9,y+9);ctx.moveTo(x+9,y-9);ctx.lineTo(x-9,y+9);ctx.stroke();ctx.fillStyle=i?'#78c7ef':'#ebc15d';ctx.font='700 14px Barlow Condensed,Arial';ctx.fillText(i?'B':'A',x+12,y+5)});
ctx.fillStyle='#9fd6f2';for(const sp of m.spawnA){ctx.beginPath();ctx.arc(px(sp[0]),pz(sp[1]),3.4,0,7);ctx.fill()}
ctx.fillStyle='#ff9b90';for(const sp of m.spawnB){ctx.beginPath();ctx.arc(px(sp[0]),pz(sp[1]),3.4,0,7);ctx.fill()}}
function openMatchmaking(){const mapId=$('#map').value;document.exitPointerLock?.();playVoice(VOICE.finding,.75);
$('#matchmaking').classList.remove('hidden');$('#mm-map').textContent=$('#map').selectedOptions[0].textContent;$('#mm-mode').textContent=$('#mode').selectedOptions[0].textContent;drawMapPreview(mapId);
mmLeft=5;$('#mm-timer').textContent='5';if(mmTimer)clearInterval(mmTimer);
mmTimer=setInterval(()=>{mmLeft-=1;$('#mm-timer').textContent=String(Math.max(0,mmLeft));if(mmLeft<=0){clearInterval(mmTimer);mmTimer=null;$('#matchmaking').classList.add('hidden');startMatch()}},1000)}
function cancelMatchmaking(){if(mmTimer)clearInterval(mmTimer);mmTimer=null;$('#matchmaking').classList.add('hidden')}
function startMatch(){if(match)cleanupMatch();disposeScene();$('#round-blackout')?.classList.remove('active');clearTimeout(winRound._bt);stopMenuMusic();elapsed=0;lookYaw=0;lookPitch=0;recoil=0;aim=false;match={mode:$('#mode').value,map:$('#map').value,side:$('#side').value,difficulty:$('#difficulty').value,teamSize:+$('#teamsize').value,target:+$('#target').value,blue:0,red:0,roundsBlue:0,roundsRed:0,round:1,time:['tdm','dm','arms'].includes($('#mode').value)?600:['bomb','competitive','casual'].includes($('#mode').value)?$('#mode').value==='competitive'?120:180:Infinity,bomb:null,bombTime:0,planting:0,defusing:0,roundEnd:0,buyUntil:15};prefs.cash=800;save();state='playing';setScene();makeWorld();buildPlayer();spawnBots();playVoice(VOICE.round,.85);
setTimeout(()=>{if(state==='playing')playVoice(VOICE.ready,.7)},900);
if(match.side==='red'){setTimeout(()=>{if(state==='playing')playVoice(VOICE.go,.75)},1500);setTimeout(()=>{if(state==='playing')playVoice(VOICE.brothers,.7)},2600)}$('#menu').classList.remove('active');$('#menu').classList.add('hidden');$('#hud').classList.remove('hidden');$('#pause').classList.add('hidden');$('#result').classList.add('hidden');$('#hud').classList.add('hidden');$('#hud').classList.remove('hidden');if(!touchDevice)document.body.requestPointerLock?.();$('#lock-hint').classList.toggle('hidden',touchDevice);updateHud();showMessage(match.mode==='training'?'ТРЕНИРОВОЧНАЯ СЕССИЯ':'РАУНД 1',isBombMode()?'Установите заряд или остановите атаку':'',1800);}
function cleanupMatch(){setAim(false);closeBuyMenu();closeWeaponPreview();state='menu';if(respawnTimer)clearTimeout(respawnTimer);if(roundTimer)clearTimeout(roundTimer);respawnTimer=null;roundTimer=null;actionProgress=0;actionType='';mouseDown=false;keys={};document.exitPointerLock?.();$('#hud').classList.add('hidden');$('#pause').classList.add('hidden');$('#result').classList.add('hidden');$('#lock-hint').classList.add('hidden');$('#interaction-hint').textContent='';bots=[];colliders=[];botMeshes=[];disposeScene();match=null;setScene();renderer.render(scene,camera);startMenuMusic();}
function endMatch(winner){if(state!=='playing')return;{const _st=ensureStats();_st.matches++;if(winner===match.side)_st.wins++;save();checkAchievements()}state='result';document.exitPointerLock?.();$('#hud').classList.add('hidden');$('#lock-hint').classList.add('hidden');$('#result').classList.remove('hidden');$('#result-title').textContent=winner==='draw'?'Ничья':winner===match.side?'Победа вашей команды':winner==='blue'?'Победа синих':'Победа красных';const bombMode=isBombMode(),left=bombMode?match.roundsBlue:match.blue,right=bombMode?match.roundsRed:match.red;$('#result-score').textContent=`${left}  —  ${right}`;$('#stat-kills').textContent=player.kills;$('#stat-deaths').textContent=player.deaths;}
function showMessage(title,sub='',ms=1400){const e=$('#center-message');e.innerHTML=title+(sub?`<small>${sub}</small>`:'');e.style.opacity='1';clearTimeout(showMessage.t);showMessage.t=setTimeout(()=>e.style.opacity='0',ms)}
function toast(txt){const e=$('#toast');e.textContent=txt;e.style.opacity='1';clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.style.opacity='0',1150)}
function setTab(id){if(menuAgent)menuAgent.visible=id==='play';$$('.nav-item,.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));$$('.tab-content').forEach(el=>el.classList.toggle('hidden',el.id!==`tab-${id}`));if(id==='profile')renderProfile();if(id==='games'){setupMinigames();const b=$('#mg-balance');if(b)b.textContent=INFINITE_CRYSTALS?'∞':fmtCredits(prefs.credits||0)}if(id==='settings'){renderViewmodelControls();renderCrosshairControls()}}
function setupMenu(){
$$('.nav-item,.tab').forEach(button=>button.onclick=()=>setTab(button.dataset.tab));
const catMap={'Pistols':'pistol','SMG':'smg','Rifles':'rifle','Sniper Rifles':'sniper','Shotguns':'shotgun','Machine Guns':'heavy','Knives':'knife','Grenades':'grenade'},catNames=Object.keys(catMap);const catRoot=$('#weapon-categories');catNames.forEach(cat=>{const b=document.createElement('button');b.className='category-chip';b.textContent=cat;b.onclick=()=>{activeCategory=cat;renderChoices()};catRoot.append(b)});
const list=$('#weapon-list');weapons.forEach((w,i)=>{const b=document.createElement('button');b.className='weapon-choice';b.dataset.weapon=w.id;b.draggable=true;b.innerHTML=`<span class="weapon-icon">▰</span><b>${w.name}</b><small>${w.category} · $${weaponPrice(w)}</small>`;b.onclick=()=>{prefs.weapon=w.id;const slot=({PISTOL:0,RIFLE:1,SMG:2,SNIPER:3,SHOTGUN:4,HEAVY:1}[w.hud]??1);prefs.loadouts[activeTeam][slot]=w.id;save();renderChoices()};b.ondragstart=e=>e.dataTransfer.setData('text/plain',w.id);list.append(b)});
function renderChoices(){$$('.category-chip').forEach(b=>b.classList.toggle('active',b.textContent===activeCategory));$$('.weapon-choice').forEach(b=>{const w=weapons.find(x=>x.id===b.dataset.weapon);b.classList.toggle('hidden',categoryFor(w)!==activeCategory)});let empty=$('#arsenal-empty');if(!empty){empty=document.createElement('p');empty.id='arsenal-empty';empty.className='subtle';list.append(empty)}const available=weapons.some(w=>categoryFor(w)===activeCategory);empty.textContent=available?'':`No imported ${activeCategory.toLowerCase()} model is available yet.`;empty.classList.toggle('hidden',available);renderLoadoutSlots()}
function renderLoadoutSlots(){const root=$('#arsenal-slots');root.innerHTML='';const team=prefs.loadouts[activeTeam],labels=['SIDEARM','RIFLE','SMG','SNIPER','SHOTGUN'];team.forEach((id,i)=>{const w=weapons.find(x=>x.id===id)||weapons[0],slot=document.createElement('div');slot.className='arsenal-slot';slot.dataset.slot=i;slot.innerHTML=`<small>${labels[i]}</small><b>${w.name}</b><span>$${weaponPrice(w)}</span>`;slot.ondragover=e=>{e.preventDefault();slot.classList.add('drag-over')};slot.ondragleave=()=>slot.classList.remove('drag-over');slot.ondrop=e=>{e.preventDefault();slot.classList.remove('drag-over');const chosen=weapons.find(x=>x.id===e.dataTransfer.getData('text/plain'));if(chosen){team[i]=chosen.id;save();renderLoadoutSlots()}};root.append(slot)})}
$$('.team-pick').forEach(b=>b.onclick=()=>{activeTeam=b.dataset.team;$$('.team-pick').forEach(x=>x.classList.toggle('active',x===b));renderLoadoutSlots()});renderChoices();
const skinRoot=$('#skin-list');
let skinQuery='',skinWeapon='all',skinOwned='all';
function skinWeaponLabel(id){return id==='melee_knife'?'Нож':(weapons.find(w=>w.id===id)?.name||id)}
function renderSkinShop(){
 if(!skinRoot)return;
 const q=skinQuery.trim().toLowerCase();
 const rows=uploadedSkins.filter(s=>{
   const owned=prefs.ownedSkins.includes(s.id);
   if(skinOwned==='owned'&&!owned)return false;
   if(skinOwned==='locked'&&owned)return false;
   if(skinWeapon!=='all'&&s.weapon!==skinWeapon)return false;
   if(q&&!(s.name||'').toLowerCase().includes(q)&&!skinWeaponLabel(s.weapon).toLowerCase().includes(q))return false;
   return true;
 });
 skinRoot.innerHTML='';
 rows.forEach(s=>{
   const owned=prefs.ownedSkins.includes(s.id),equipped=prefs.skinsByWeapon[s.weapon]===s.id;
   const b=document.createElement('div');
   b.className='skin-card'+(owned?' skin-owned':' skin-locked')+(equipped?' is-equipped':'');
   b.dataset.skinId=s.id;
   const bestTier=3;b.innerHTML=`<img src="${s.url}" alt="${s.name}"><span>${s.name}</span><small>${skinWeaponLabel(s.weapon)}${equipped?' · НАДЕТО':owned?' · В ИНВЕНТАРЕ':''}</small><small class="skin-odds">${RARITIES[skinRarityOf(s)].name} · ШАНС ${skinChance(s,bestTier).toFixed(2)}%</small>`
     +`<div class="skin-actions"><button class="inspect">ОСМОТР</button><button class="buy">${owned?'НАДЕТЬ':'КУПИТЬ'}</button></div>`;
   b.querySelector('.inspect').onclick=()=>openWeaponPreview({weapon:s.weapon,skin:s.id,owned:true});
   b.querySelector('.buy').onclick=()=>{
     if(!prefs.ownedSkins.includes(s.id)){openSkinBuy(s);return}
     prefs.skinsByWeapon[s.weapon]=s.id;save();renderSkinShop();
     $$('.skin-card').forEach(c=>{});
     toast('СКИН НАДЕТ: '+s.name);
   };
   skinRoot.append(b);
 });
 const empty=$('#skin-empty');if(empty)empty.classList.toggle('hidden',rows.length>0);
}
function openSkinBuy(skin){
 const price=skin.price||60;
 openWeaponPreview({weapon:skin.weapon,skin:skin.id,owned:false,buyPrice:price});
 toast(`СКИН «${skin.name}» — ${price} CR. КУПИТЬ МОЖНО В ОКНЕ ОСМОТРА`);
}
const skinSearch=$('#skin-search');
if(skinSearch)skinSearch.oninput=()=>{skinQuery=skinSearch.value;renderSkinShop()};
{const wf=$('#skin-weapon-filter');if(wf){
  const ids=['all',...new Set(uploadedSkins.map(s=>s.weapon))];
  wf.innerHTML='';
  ids.forEach(id=>{const b=document.createElement('button');b.className='category-chip'+(id==='all'?' active':'');b.dataset.weaponFilter=id;b.textContent=id==='all'?'ВСЁ ОРУЖИЕ':skinWeaponLabel(id).toUpperCase();b.onclick=()=>{skinWeapon=id;$$('#skin-weapon-filter .category-chip').forEach(x=>x.classList.toggle('active',x.dataset.weaponFilter===id));renderSkinShop()};wf.append(b)});
}}
$$('[data-owned-filter]').forEach(b=>b.onclick=()=>{skinOwned=b.dataset.ownedFilter;$$('[data-owned-filter]').forEach(x=>x.classList.toggle('active',x===b));renderSkinShop()});
renderSkinShop();
setupProfile();
$$('.skin-tab').forEach(b=>b.onclick=()=>{activeSkinTab=b.dataset.skinsTab;$$('.skin-tab').forEach(x=>x.classList.toggle('active',x===b));$('#skins-pane').classList.toggle('hidden',activeSkinTab!=='skins');$('#knives-pane').classList.toggle('hidden',activeSkinTab!=='knives');$('#inventory-pane').classList.toggle('hidden',activeSkinTab!=='inventory');if(activeSkinTab==='inventory')renderInventory();if(activeSkinTab==='knives')renderKnifePicker()});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#menu,#pause,#result')&&prefs.fx>0)playSound(VOICE.click,true,1,.5)});{const root=$('#voice-list');if(root){root.innerHTML='';const keys=['go','brothers','nice','ready','finding','jumpthrow','one','two','round','swat','terror','planted','defused','ticking','explosion','planting','click'];for(let i=0;i<keys.length;i++){const b=document.createElement('button');b.className='secondary';b.textContent=VOICE_LINES[i];b.onclick=()=>playVoice(VOICE[keys[i]],.9);root.appendChild(b)}}}
$('#buy-close').onclick=closeBuyMenu;$('#preview-back').onclick=closeWeaponPreview;$('#preview-equip').onclick=()=>{if(!selectedInventory)return;if(selectedInventory.skin&&!selectedInventory.owned&&!prefs.ownedSkins.includes(selectedInventory.skin)){const sk=uploadedSkins.find(x=>x.id===selectedInventory.skin);if(sk){prefs.ownedSkins=[...new Set([...prefs.ownedSkins,sk.id])];selectedInventory.owned=true;save();renderSkinShop();renderInventory();toast('СКИН КУПЛЕН: '+sk.name)}return}const w=weapons.find(x=>x.id===selectedInventory.weapon),slot=({PISTOL:0,RIFLE:1,SMG:2,SNIPER:3,SHOTGUN:4,HEAVY:1}[w?.hud]??1);prefs.loadouts[activeTeam][slot]=selectedInventory.weapon;prefs.weapon=selectedInventory.weapon;if(selectedInventory.skin){prefs.skinsByWeapon[selectedInventory.weapon]=selectedInventory.skin;if(typeof selectedInventory.float==='number'){prefs.skinWearByWeapon=prefs.skinWearByWeapon||{};prefs.skinWearByWeapon[selectedInventory.weapon]=selectedInventory.float}}else{delete prefs.skinsByWeapon[selectedInventory.weapon];if(prefs.skinWearByWeapon)delete prefs.skinWearByWeapon[selectedInventory.weapon];}save();renderLoadoutSlots();$$('.skin-card').forEach(card=>{const skin=uploadedSkins.find(x=>x.id===card.dataset.skinId);if(!skin)return;card.classList.toggle('is-equipped',prefs.skinsByWeapon[skin.weapon]===skin.id);const small=card.querySelector('small');if(small)small.textContent=`${weapons.find(w=>w.id===skin.weapon)?.name||skin.weapon}${prefs.skinsByWeapon[skin.weapon]===skin.id?' · EQUIPPED':prefs.ownedSkins.includes(skin.id)?' · В ИНВЕНТАРЕ':' · ТОЛЬКО ИЗ КЕЙСОВ'}`});closeWeaponPreview();toast('EQUIPPED')};
const pw=$('#preview-wear');if(pw)pw.oninput=()=>{const v=+pw.value,cfg=(inspStage&&inspStage.cfg)||null,id=cfg?cfg.id:prefs.weapon;prefs.skinWearByWeapon={...(prefs.skinWearByWeapon||{}),[id]:v};save();const lbl=$('#preview-wear-val');if(lbl)lbl.textContent=v.toFixed(2)+' · '+Math.round(v*100)+'%';const nm=$('#preview-wear-name');if(nm)nm.textContent=wearForFloat(v).name;if(typeof inspStageRebuild==='function')setTimeout(()=>inspStageRebuild(),60);};

$('#start').onclick=openMatchmaking;if($('#mm-cancel'))$('#mm-cancel').onclick=cancelMatchmaking;$('#mode').onchange=()=>$('#target-wrap').classList.toggle('hidden',['training','competitive','casual'].includes($('#mode').value));
$('#sensitivity').value=prefs.sensitivity;$('#invert').checked=!!prefs.invert;$('#volume-fx').value=prefs.fx;$('#volume-ui').value=prefs.ui;$('#volume-music').value=prefs.music;
const values=[['sensitivity','sens-value',v=>`${(+v).toFixed(1)}`],['volume-fx','fx-value',v=>`${Math.round(v*100)}%`],['volume-ui','ui-value',v=>`${Math.round(v*100)}%`],['volume-music','music-value',v=>`${Math.round(v*100)}%`]];for(const [id,out,format] of values){const el=$(`#${id}`);el.oninput=()=>{const v=el.value;$('#'+out).textContent=format(v);prefs[id==='sensitivity'?'sensitivity':id==='volume-fx'?'fx':id==='volume-ui'?'ui':'music']=+v;save()};el.oninput()}
$('#invert').onchange=()=>{prefs.invert=$('#invert').checked;save()};if($('#volume-music'))$('#volume-music').oninput=()=>{prefs.music=+$('#volume-music').value;$('#music-value').textContent=Math.round(prefs.music*100)+'%';setMusicVolume();save()};if($('#music-track')){$('#music-track').value=String(musicIndex());$('#music-track').onchange=()=>{const v=+$('#music-track').value;prefs.musicTrack=v;save();if(state==='menu')startMenuMusic();toast('МУЗЫКА СМЕНЕНА')}};applyCrosshair();$('#resume').onclick=resumeMatch;$('#hud-pause').onclick=pauseMatch;$('#restart').onclick=startMatch;$('#to-menu').onclick=()=>{cleanupMatch();$('#menu').classList.remove('hidden')};$('#result-menu').onclick=()=>{cleanupMatch();$('#menu').classList.remove('hidden')};$('#play-again').onclick=startMatch;setupCases();}
window.__weSkins=uploadedSkins;window.__wePrefs=prefs;window.__weSave=save;window.__weReload=()=>{if(typeof buildViewmodel==='function')buildViewmodel();if(typeof refreshViewmodel==='function')refreshViewmodel()};
window.__weBots=()=>bots;window.__weSide=()=>match&&match.side;window.__wePreview=(it)=>{try{openWeaponPreview(it);return true}catch(e){return String(e&&e.message||e)}};window.__weInsp=()=>window.__inspDbg;window.__weTHREE=THREE;window.__weCam=()=>camera;window.__weAimAt=(target)=>{if(!camera||!target)return false;const wp=new THREE.Vector3();target.getWorldPosition(wp);camera.lookAt(wp.x,wp.y,wp.z);camera.updateMatrixWorld(true);return true};window.__wePlaceBot=(i,x,y,z)=>{const b=bots[i];if(!b)return false;b.group.position.set(x,y||0,z);b.group.updateMatrixWorld(true);return true};window.__we={reload:()=>reload(),start:()=>startMatch(),state:()=>state,fire:()=>fireWeapon(false),e:()=>({a:actionType,p:actionProgress,r:elapsed,ammo:player&&player.ammo[player.slot],reloading:player&&player.reloading})};
function weaponPrice(w){return w.hud==='PISTOL'?500:w.id==='snip_awp'?4750:w.hud==='SNIPER'?1700:w.hud==='SMG'?1250:w.hud==='SHOTGUN'?1050:w.hud==='HEAVY'?5200:riflePrice(w)}function riflePrice(w){return w.id==='rif_m4a1_silencer'?2900:w.id==='rif_ak47'?2700:2500}
function categoryFor(w){return w.hud==='PISTOL'?'Pistols':w.hud==='SMG'?'SMG':w.hud==='RIFLE'?'Rifles':w.hud==='SNIPER'?'Sniper Rifles':w.hud==='SHOTGUN'?'Shotguns':'Machine Guns'}
function renderInventory(){const root=$('#inventory-list');root.innerHTML='';const owned=[...weapons.map(w=>({weapon:w.id,skin:null,owned:true})),...prefs.caseInventory.map(it=>({weapon:it.weapon,skin:it.skinId,float:it.float,wearName:it.wearName,uid:it.uid,owned:true}))];for(const item of owned){const w=weapons.find(x=>x.id===item.weapon),skin=uploadedSkins.find(x=>x.id===item.skin),b=document.createElement('button');b.className='inventory-card'+(skin&&prefs.skinsByWeapon[item.weapon]===skin.id?' is-equipped':'');b.innerHTML=`<span class="inventory-thumb">${skin?`<img src="${skin.url}">`:'▰'}</span><b>${w?.name||item.weapon}</b><small>${skin?.name||'Default finish'}${skin?' · '+(item.wearName||'Float —')+(typeof item.float==='number'?' · '+item.float.toFixed(4):''):''}${skin&&prefs.skinsByWeapon[item.weapon]===skin.id?' · EQUIPPED':''}</small>`;b.onclick=()=>openWeaponPreview({...item,owned:true});root.append(b)}}
const CASES=[
 {id:'starter',name:'STARTER CASE',price:10,color:'#aab4bd',tier:0,note:'Базовые скины · стартовая коллекция',image:'assets/cases/starter.png'},
 {id:'warrior',name:'WARRIOR CASE',price:25,color:'#c47b52',tier:1,note:'Боевые финиши и редкие находки',image:'assets/cases/warrior.png'},
 {id:'strike',name:'STRIKE CASE',price:35,color:'#d95a48',tier:2,note:'Более редкие тактические скины',image:'assets/cases/strike.png'},
 {id:'silver',name:'SILVER CASE',price:45,color:'#b9c5d1',tier:1,note:'Серебряная коллекция',image:'assets/cases/silver.png'},
 {id:'apex',name:'APEX CASE',price:75,color:'#d2a64b',tier:2,note:'Премиальные финиши',image:'assets/cases/apex.png'},
 {id:'great',name:'GREAT CASE',price:100,color:'#e2c27a',tier:3,note:'Самая редкая коллекция Wild Era',image:'assets/cases/great.png'}
];

/* base skin value: rarity sets the class, the weapon category scales it, so an
   AK Legend really is worth ~10x an ordinary pistol finish */
const WEAPON_TIER_VALUE={pistol:1,smg:1.35,shotgun:1.15,rifle:2.1,sniper:3.2,heavy:2.6,knife:4.2};
const RARITY_VALUE=[60,150,380,900,2600];
function weaponCategoryValue(id){const w=(weapons||[]).find(x=>x.id===id);const hud=String((w&&(w.hud||w.category||w.type))||'').toLowerCase();return WEAPON_TIER_VALUE[hud]||1.2}
function skinBaseValue(skin){const ri=skinRarityOf(skin);return Math.round(RARITY_VALUE[ri]*weaponCategoryValue(skin?.weapon))}
const RARITIES=[
 {id:'common',name:'ОБЫЧНЫЙ',color:'#9aa5ad',value:80},
 {id:'uncommon',name:'НЕОБЫЧНЫЙ',color:'#6fbf5a',value:150},
 {id:'rare',name:'РЕДКИЙ',color:'#5b9cf6',value:260},
 {id:'epic',name:'ЭПИЧЕСКИЙ',color:'#b06cf5',value:560},
 {id:'legend',name:'ЛЕГЕНДА',color:'#ffc23d',value:1400}
];
const RARITY_WEIGHTS=[[56,26,12,5,1],[38,32,20,8,2],[20,30,30,15,5],[8,20,32,28,12]];
// drop rate for a *specific* skin: rare finishes are far rarer than common ones.
const SKIN_RARITY={
  // 0 обычный · 1 необычный · 2 редкий · 3 эпический · 4 легендарный
  'Puppy Time':0,'Puppet Time':0,'Urban Concrete':0,'Brushed Steel':0,'Ocean Mesh':0,
  'Military Spec':0,'Desert Dust':0,'Digital Desert':0,'Carbon Alloy':0,'Night Riot':0,'Industrial Rust':0,
  'Toxic Waste':1,'Digital Camo Frost':1,'Blackout Carbon':1,'Neon Grid':1,'Urban Warface':1,'Hexagon Grid':1,'Graffiti Street':1,
  'Carbon Syndicate':2,'Stellar Nebula':2,'Red Rage':2,'Flame God':2,'Matrix Circuit':2,'Tactical Grid':2,'Redline Carbon':2,'Underground Pop':2,
  'Cyber Oni':3,'Asphalt Spec':3,'Fire Raid':3,'Neon Hazard':3,
  'Great Times':4
};
const SKIN_RARITY_DEFAULT=0;
const WEAR_STATES=[{id:'fn',name:'ПРЯМО С ЗАВОДА',min:0,max:.07},{id:'mw',name:'НЕМНОГО ПОНОШЕННОЕ',min:.07,max:.15},{id:'ft',name:'ПОСЛЕ ПОЛЕВЫХ ИСПЫТАНИЙ',min:.15,max:.38},{id:'ww',name:'ПОНОШЕННОЕ',min:.38,max:.45},{id:'bs',name:'ЗАКАЛЁННОЕ В БОЯХ',min:.45,max:1}];
function rollWear(){const f=Math.random(),w=WEAR_STATES.find(x=>f>=x.min&&f<x.max)||WEAR_STATES[4];return {float:f,wear:w.id,wearName:w.name}}
function wearForFloat(f){return WEAR_STATES.find(x=>f>=x.min&&f<x.max)||WEAR_STATES[4]}
let caseRun=null,caseTimer=null,caseArtSeed=0,upgradePick=null,upgradeTargetId=null,upgradeMode='wheel',upgradeMult=2,upgradeBusy=false,rollTickNodes=[];let audioReady=false,audioRetry=[],audioHinted=false;
function rarityFor(tier){const w=RARITY_WEIGHTS[Math.max(0,Math.min(3,tier))],total=w.reduce((a,b)=>a+b,0);let r=Math.random()*total;for(let i=0;i<w.length;i++){if(r<w[i])return RARITIES[i];r-=w[i]}return RARITIES[0]}
function randomLoot(tier){
 // roll a rarity, then pick a skin of that rarity — so a rare skin really is rarer
 const rarity=rarityFor(tier);
 const ri=RARITIES.findIndex(r=>r.id===rarity.id);
 let pool=uploadedSkins.filter(s=>skinRarityOf(s)===ri);
 if(!pool.length)pool=uploadedSkins.filter(s=>skinRarityOf(s)<=ri);
 if(!pool.length)pool=uploadedSkins.slice();
 const skin=pool[Math.floor(Math.random()*pool.length)];
 return {kind:'skin',skin,rarity,...rollWear()};
}
function skinRarityOf(skin){
 const named=SKIN_RARITY[skin?.name];
 if(typeof named==='number')return named;
 const name=(skin?.name||'').toLowerCase();
 for(const key of Object.keys(SKIN_RARITY)){
   if(name.includes(key.toLowerCase()))return SKIN_RARITY[key];
 }
 return SKIN_RARITY_DEFAULT;
}
function skinChance(skin,tier){
 // percentage chance of this exact skin from a case of the given tier
 const ri=skinRarityOf(skin),w=RARITY_WEIGHTS[Math.max(0,Math.min(3,tier))];
 const total=w.reduce((a,b)=>a+b,0),rw=w[ri]||0;
 const sameRarity=uploadedSkins.filter(s=>skinRarityOf(s)===ri).length||1;
 return (rw/total)*(1/sameRarity)*100;
}function fmtCredits(n){return Math.round(n).toLocaleString('ru-RU').replace(/\u00a0/g,' ')}
function renderWallet(){const el=$('#credits');if(el)el.textContent=INFINITE_CRYSTALS?'∞':fmtCredits(prefs.credits)}
function renderCases(){const root=$('#case-grid');if(!root)return;root.innerHTML='';const artV=++caseArtSeed;CASES.forEach(c=>{const b=document.createElement('button');b.className='case-card';b.style.setProperty('--case-color',c.color);const legendChance=(()=>{const w=RARITY_WEIGHTS[Math.max(0,Math.min(3,c.tier))],t=w.reduce((a,b)=>a+b,0);return (w[3]/t*100).toFixed(1)})();b.innerHTML='<img class="case-art" src="'+c.image+'?v='+artV+'" alt="'+c.name+'" draggable="false"><b>'+c.name+'</b><small>'+c.note+'</small><span class="case-odds">ЛЕГЕНДА '+legendChance+'%</span><span class="case-price">'+(c.price?fmtCredits(c.price):'FREE')+' <em>CR</em></span>';b.onclick=()=>openCase(c.id);root.append(b)});renderWallet()}
function caseCardHTML(item){if(item.kind==='music')return '<div class="case-item music-drop" style="--rarity:'+item.rarity.color+'"><span class="music-drop-icon">♫</span><span>'+item.pack.name+' MUSIC</span><em></em></div>';return '<div class="case-item" style="--rarity:'+item.rarity.color+'"><img src="'+item.skin.url+'" alt=""><span>'+item.skin.name+'</span><small>'+item.wearName+'</small><em></em></div>'}
function openCase(caseId){
 const box=CASES.find(c=>c.id===caseId);if(!box||caseRun)return;
 {const _st=ensureStats();_st.casesOpened++;save()}
 if(!INFINITE_CRYSTALS&&prefs.credits<box.price){toast('НЕ ХВАТАЕТ КРИСТАЛЛОВ');return}
 if(!INFINITE_CRYSTALS)prefs.credits-=box.price;save();renderWallet();
 const win=randomLoot(box.tier);
 const open=$('#case-open');if(!open)return;
 {const im=$('#case-spin-img');if(im){im.style.position='';im.style.left='';im.style.top='';im.style.width='';im.style.height='';im.style.maxWidth='';im.style.maxHeight='';im.style.transform=''}}
 {const sp=$('#case-spinner'),st=$('#case-strip');if(sp){sp.classList.add('hidden');sp.style.display='none'}if(st){st.style.display='flex';st.innerHTML=''}}
 $('#case-modal-title').textContent=box.name;
 $('#case-modal-sub').textContent=box.note||'Открытие набора';
 const stage=$('#case-stage'),spin=$('#case-spinner'),img=$('#case-spin-img'),lab=$('#case-stage-label'),res=$('#case-result');
 res.className='case-result hidden';res.innerHTML='';
 open.classList.remove('hidden');
 const strip=$('#case-strip');
 if(strip){const N=44,WIN=38;let h='';
  for(let i=0;i<N;i++){const it=i===WIN?win:randomLoot(box.tier);
   h+='<div class="case-cell'+(i===WIN?' win':'')+'"><img src="'+(it.kind==='skin'?it.skin.url:'assets/ui/icon.svg')+'"></div>'}
  strip.innerHTML=h;strip.style.transition='none';strip.style.transform='translate3d(0,0,0)';
  void strip.offsetWidth;
  const cellW=(strip.children[0]?.offsetWidth||96)+10;
  const target=-(WIN*cellW)-(cellW/2)+($('#case-stage')?.clientWidth||360)/2;
  strip.style.transition='transform 4.2s cubic-bezier(.08,.72,.12,1)';strip.style.transform='translate3d('+target+'px,0,0)';}
 stage.className='case-stage spinning';
 img.src=win.kind==='skin'?win.skin.url:'assets/ui/icon.svg';
 lab.textContent='КРУТИМ…';
 caseRun={box,win,done:false};
 playRollTicks(4200,'case');playSound(VOICE.click,true,1,.5);
 if(caseTimer)clearTimeout(caseTimer);
 caseTimer=setTimeout(finishCase,4300);
}
function finishCase(){
 if(!caseRun||caseRun.done)return;caseRun.done=true;stopRollTicks();
 if(caseTimer)clearTimeout(caseTimer);caseTimer=null;
 const win=caseRun.win,stage=$('#case-stage'),img=$('#case-spin-img'),lab=$('#case-stage-label'),res=$('#case-result');
 stage.className='case-stage landed';
 {const im=$('#case-spin-img');if(im){im.style.position='absolute';im.style.left='50%';im.style.top='50%';im.style.width='104px';im.style.height='104px';im.style.maxWidth='104px';im.style.maxHeight='104px';im.style.transform='translate(-50%,-50%)'}}
 {const sp=$('#case-spinner');if(sp){sp.classList.remove('hidden');sp.style.display='grid'}
  const strip=$('#case-strip');if(strip)strip.style.display='none';}
 img.src=win.kind==='skin'?win.skin.url:'assets/ui/icon.svg';
 if(win.kind==='skin'&&win.rarity&&win.rarity.id==='legend'){const _st=ensureStats();_st.legends=(_st.legends||0)+1;save()}
 if(win.kind==='music'){
   lab.textContent=win.pack.name;
   if(prefs.musicPacks.includes(win.pack.id)){prefs.credits+=60;res.innerHTML='<b>ДУБЛИКАТ · '+win.pack.name+'</b><small>Компенсация: +60 кристаллов</small>'}
   else{prefs.musicPacks.push(win.pack.id);res.innerHTML='<b style="color:#b6e85b">МУЗЫКАЛЬНЫЙ НАБОР · '+win.pack.name+'</b><small>Теперь доступен в настройках</small>'}
   save();renderWallet();renderMusicPacks();caseRun=null;return;
 }
 const skin=win.skin,rar=win.rarity||RARITIES[skinRarityOf(skin)];
 lab.textContent=skin.name;
 res.innerHTML='<b style="color:'+rar.color+'">'+rar.name+'</b><small>'+(weapons.find(w=>w.id===skin.weapon)?.name||skin.weapon)+' · '+(win.wear?.wearName||'')+'</small>';
 const uid='ci-'+Date.now()+'-'+Math.floor(Math.random()*999);
 caseRun={box:caseRun.box,win,uid,skin,rar,done:true};
 save();
}
function caseKeep(){
 if(!caseRun||!caseRun.uid){closeCase();return}
 const {skin,rar,win,uid}=caseRun;
 if(!prefs.caseInventory.some(i=>i.uid===uid))prefs.caseInventory.push({uid,skinId:skin.id,weapon:skin.weapon,name:skin.name,url:skin.url,rarity:rar.id,float:win.wear?.float??Math.random(),wear:win.wear?.wear||'ft'});
 prefs.ownedSkins=[...new Set([...prefs.ownedSkins,skin.id])];
 save();renderInventory();renderWallet();toast('СКИН В ИНВЕНТАРЕ');closeCase();
}
function caseSell(){
 if(!caseRun||!caseRun.uid){closeCase();return}
 const {rar}=caseRun,price=Math.round((rar?.value||80)*.6);
 const dustGain=Math.max(5,Math.round(dustPrice(caseRun.skin)*.35));prefs.credits+=price;prefs.dust=(prefs.dust||0)+dustGain;save();renderWallet();renderDustShop();toast('ПРОДАНО · +'+price+' CR · +'+dustGain+' ПЫЛИ');closeCase();
}
function caseToUpgrader(){
 if(!caseRun||!caseRun.uid){closeCase();return}
 const {skin,rar,win,uid}=caseRun;
 if(!prefs.caseInventory.some(i=>i.uid===uid))prefs.caseInventory.push({uid,skinId:skin.id,weapon:skin.weapon,name:skin.name,url:skin.url,rarity:rar.id,float:win.wear?.float??Math.random(),wear:win.wear?.wear||'ft'});
 prefs.ownedSkins=[...new Set([...prefs.ownedSkins,skin.id])];
 save();renderInventory();renderWallet();closeCase();
 upgradePick=upgradeItems().find(i=>i.uid===uid)||null;upgradeTargetId=null;
 document.querySelector('.nav-item[data-tab="upgrade"]')?.click();
 toast('СКИН ОТПРАВЛЕН В АПГРЕЙДЕР');
}
function closeCase(){if(caseTimer)clearTimeout(caseTimer);stopRollTicks();caseTimer=null;caseRun=null;const open=$('#case-open');if(open)open.classList.add('hidden')}
function upgradeItems(){return prefs.caseInventory.map(it=>{const skin=uploadedSkins.find(s=>s.id===it.skinId)||{id:it.skinId,name:it.name,url:it.url,weapon:it.weapon};const rar=RARITIES.find(r=>r.id===it.rarity)||RARITIES[0];const wear=wearForFloat(typeof it.float==='number'?it.float:.25);return {...it,skin,rar,wear}})}

/* ==================== UPGRADER · ONE CHANCE FUNCTION ====================
   value ratio  = target value / source value  (base value, rarity x weapon class)
   rarity gap   = target rarity index - source rarity index
   chance = 86 * (ratio ^ -0.85) * 0.80 ^ rarityGap, clamped to [0.5 , 85]
   The dial, the sector, the number and the roll all call upgradeChance(). */
const UPGRADE_MAX=85, UPGRADE_MIN=0.5;
function upgradeChanceFor(srcSkin,tgtSkin){
  if(!srcSkin||!tgtSkin||srcSkin.id===tgtSkin.id)return 0;
  const vS=Math.max(1,skinBaseValue(srcSkin)), vT=Math.max(1,skinBaseValue(tgtSkin));
  const ratio=vT/vS;
  const gap=Math.max(0,skinRarityOf(tgtSkin)-skinRarityOf(srcSkin));
  let p=UPGRADE_MAX*Math.pow(ratio,-0.85)*Math.pow(0.80,gap);
  if(ratio<=1.06)p=Math.max(p,70);            /* same value and class: 70–85 % */
  p=Math.min(UPGRADE_MAX,Math.max(UPGRADE_MIN,p));
  return Math.round(p*10)/10;
}
function upgradeChance(){
  if(!upgradePick)return 0;
  const pool=upgradeCandidates().pool;
  const tgt=pool.find(s=>s.id===upgradeTargetId)||pool[0];
  if(!tgt)return 0;
  return upgradeChanceFor(upgradePick.skin,tgt);
}
function upgradeSector(){
  const p=upgradeChance();
  return {chance:p,sector:Math.max(1,Math.min(359.9,p*3.6))};
}
function upgradeCandidates(){
 const current=upgradePick?Math.max(0,RARITIES.findIndex(r=>r.id===upgradePick.rarity)):0;
 const next=RARITIES[Math.min(4,current+1)];
 let pool=uploadedSkins.filter(s=>s.name!=='Great Times');
 if(upgradePick){const base=skinRarityOf(upgradePick.skin);pool=pool.filter(s=>s.id!==upgradePick.skin.id&&skinRarityOf(s)>base)}
 if(next.id==='legend')pool=[...pool,...uploadedSkins.filter(s=>s.name==='Great Times')]
 return {next,pool:pool.length?pool:uploadedSkins.filter(s=>!upgradePick||s.id!==upgradePick.skin.id)};
}
function updateUpgradeSector(){
 const arrow=$('#upgrade-arrow'),visual=$('#upgrade-visual');
 const p=upgradeChance(),deg=(p*3.6).toFixed(2);
 if(visual){visual.style.setProperty('--upgrade-sector',deg+'deg');visual.style.setProperty('--upgrade-sector-pct',deg+'deg');visual.dataset.chance=p}
 /* the sector element gets the conic gradient directly, so it is visible even if the
    CSS custom property is not inherited (that is why it stayed dark before) */
 const sec=$('#upgrade-sector');
 if(sec)sec.style.background='conic-gradient(from -90deg, rgba(182,232,91,.92) 0deg, '+deg+'deg, rgba(120,150,90,.16) '+deg+'deg, rgba(120,150,90,.16) 360deg)';
 for(const id of ['#upgrade-arrow-zone','#upgrade-bar-zone']){const el=$(id);if(el)el.style.width=Math.max(1,p)+'%'}
 if(arrow)arrow.style.setProperty('--dial-arrow',deg+'deg');
 /* mode stages (arrow / bar) share the same number */
 const tgt=$('#upgrade-target');
 const {pool}=upgradeCandidates(),t=pool.find(x=>x.id===upgradeTargetId)||pool[0];
 const pct=Math.round(p)+'%';
 for(const id of ['#upgrade-chance','#upgrade-pct','#upgrade-arrow-pct','#upgrade-bar-pct']){const el=$(id);if(el)el.textContent=pct}
 for(const id of ['#upgrade-arrow-fill','#upgrade-bar-fill']){const el=$(id);if(el)el.style.width=pct}
 for(const id of ['#upgrade-arrow-zone','#upgrade-bar-zone']){const el=$(id);if(el)el.style.width=pct}
 if(t&&typeof upgradeTargetHint==='function')upgradeTargetHint(p);
}

function renderUpgrade(){
 const owned=$('#upgrade-owned'),prize=$('#upgrade-prize'),picker=$('#upgrade-picker'),targetPicker=$('#upgrade-target');
 if(!owned||!prize)return;
 const items=upgradeItems();
 if(!items.length)upgradePick=null;
 else if(!upgradePick||!items.some(i=>i.uid===upgradePick.uid)){upgradePick=items[0];upgradeTargetId=null}
 if(picker){
  picker.innerHTML='<option value="">Выбери скин из инвентаря</option>';
  items.forEach(it=>{const o=document.createElement('option');o.value=it.uid;o.textContent=it.skin.name+' · '+it.wear.name+' · '+(weapons.find(w=>w.id===it.weapon)?.name||it.weapon);picker.append(o)});
  picker.value=upgradePick?.uid||'';
  picker.onchange=()=>{upgradePick=items.find(i=>i.uid===picker.value)||null;upgradeTargetId=null;renderUpgrade()}
 }
 owned.className='upgrade-owned';
 if(upgradePick)owned.innerHTML='<img class="upgrade-thumb" src="'+upgradePick.skin.url+'" alt="" onerror="this.style.display=\'none\'"><span>'+upgradePick.skin.name+'</span><small style="color:'+upgradePick.rar.color+';font-size:8px">'+upgradePick.rar.name+' · '+upgradePick.wear.name+' · Float '+(typeof upgradePick.float==='number'?upgradePick.float.toFixed(4):'—')+'</small>';
 else owned.innerHTML='<span style="color:#7c857c">Инвентарь пуст · открой кейс</span>';
 const {next,pool}=upgradeCandidates();
 if(targetPicker){
  targetPicker.innerHTML='<option value="">Выбери целевой скин</option>';
  pool.forEach(s=>{const o=document.createElement('option');o.value=s.id;o.textContent=s.name+' · '+(weapons.find(w=>w.id===s.weapon)?.name||s.weapon);targetPicker.append(o)});
  if(!pool.some(s=>s.id===upgradeTargetId))upgradeTargetId=pool[0]?.id||null;
  targetPicker.value=upgradeTargetId||'';
  targetPicker.onchange=()=>{upgradeTargetId=targetPicker.value||null;renderUpgrade()}
 }
 const target=pool.find(s=>s.id===upgradeTargetId)||pool[0];
 if(target)prize.innerHTML='<img src="'+target.url+'" alt=""><span>'+target.name+'</span><small style="color:'+next.color+';font-size:8px">'+next.name+' · при успехе</small>';
 else prize.innerHTML='<span>Нет доступных целей</span>';
 const chanceNow=upgradeChance();const chEl=$('#upgrade-chance');if(chEl)chEl.textContent=chanceNow+'%';
 const topCh=$('#upgrade-pct');if(topCh)topCh.textContent=chanceNow+'%';{const g0=$('#upgrade-go');if(g0)g0.disabled=!upgradePick||!target||upgradeBusy;}
 const go=$('#upgrade-go');if(go)go.disabled=!upgradePick||!target||upgradeBusy||(!INFINITE_CRYSTALS&&prefs.credits<cost);
 setupUpgradeModes();updateUpgradeSector();
}

/* mode switch for the upgrader visual: wheel / arrow / bar */
function setupUpgradeModes(){
  const box=$('#upgrade-mode');if(!box||box.dataset.built)return;box.dataset.built='1';
  const apply=m=>{upgradeMode=m;const v=$('#upgrade-visual');if(v)v.dataset.mode=m;
    box.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.mode===m));
    prefs.upgradeMode=m;save();updateUpgradeSector()};
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{apply(b.dataset.mode);playSound(VOICE.click,true,1,.5)});
  apply(prefs.upgradeMode||upgradeMode||'wheel');
}
function upgradeTargetHint(p){
  const cap=$('#upgrade-caption');if(!cap)return;
  const {pool}=upgradeCandidates(),t=pool.find(x=>x.id===upgradeTargetId)||pool[0];
  if(!t){cap.textContent='Выберите целевой скин.';return}
  const vS=skinBaseValue(upgradePick?.skin),vT=skinBaseValue(t);
  const mult=vS?(vT/vS).toFixed(1):'—';
  cap.innerHTML='Цель дороже в <b>'+mult+'×</b> · шанс <b style="color:#c6f06b">'+p.toFixed(1)+'%</b> · зелёная зона всегда равна этому шансу.';
}

function doUpgrade(){
 if(upgradeBusy)return;
 const items=upgradeItems();
 if(!upgradePick||!items.some(i=>i.uid===upgradePick.uid)){toast('ВЫБЕРИ ПРЕДМЕТ');return}
 const {next,pool}=upgradeCandidates(),target=pool.find(s=>s.id===upgradeTargetId)||pool[0];
 if(!target){toast('НЕТ ДОСТУПНЫХ ЦЕЛЕЙ');return}
 const pick=upgradePick,idx=prefs.caseInventory.findIndex(i=>i.uid===pick.uid);if(idx<0)return;
 upgradeBusy=true;
 const log=$('#upgrade-log'),wheel=$('#upgrade-wheel'),go=$('#upgrade-go'),visual=$('#upgrade-visual');
 if(go)go.disabled=true;
 log.innerHTML='<b style="color:#b6e85b">УЛУЧШЕНИЕ ЗАПУЩЕНО…</b><small>Дождись результата</small>';
 const chance=upgradeChance(),roll=Math.random()*100,success=roll<chance;
 /* the needle must land where the roll landed: success -> inside the green sector, fail -> outside it */
 const stop=success?Math.max(.4,Math.min(chance-.4,roll)):Math.max(chance+.6,Math.min(99.4,roll));
 const sector=upgradeSector().sector;
 const duration=4700;visual?.style.setProperty('--upgrade-stop',stop+'%');visual?.style.setProperty('--upgrade-sector',sector+'deg');visual?.style.setProperty('--upgrade-sector-pct',(chance/100*360)+'deg');
 const dial=$('#upgrade-arrow');
 if(dial){dial.classList.remove('running');void dial.offsetWidth;dial.style.setProperty('--dial-start',(1080+Math.random()*360)+'deg');dial.style.setProperty('--dial-end',(1080+360*6+stop*3.6)+'deg');dial.classList.add('running')}
 playRollTicks(duration,'upgrade');
 const selectedWear=$('#upgrade-wear')?.value||'random',band=selectedWear==='random'?null:WEAR_STATES.find(w=>w.id===selectedWear);
 const float=band?band.min+Math.random()*(band.max-band.min):Math.random(),wear=wearForFloat(float);
 setTimeout(()=>{
  stopRollTicks();upgradeBusy=false;prefs.caseInventory.splice(idx,1);
  if(success){
   prefs.caseInventory.push({uid:'ci-'+Date.now()+'-'+Math.floor(Math.random()*999),skinId:target.id,weapon:target.weapon,name:target.name,url:target.url,rarity:next.id,float,wear:wear.id,wearName:wear.name});
   prefs.ownedSkins=[...new Set([...prefs.ownedSkins,target.id])];
   log.innerHTML='<b style="color:#b6e85b">УСПЕШНО УЛУЧШЕНО</b> · '+target.name+' <span style="color:'+next.color+'">'+next.name+'</span><small>'+wear.name+' · Float '+float.toFixed(4)+' · шанс '+chance+'%</small>';
  }else log.innerHTML='<b style="color:#e07a69">НЕУДАЧА</b> · Предмет потерян <small>Шанс был '+chance+'% · выпало '+roll.toFixed(1)+'</small>';
  upgradePick=null;upgradeTargetId=null;save();renderUpgrade();renderInventory();renderWallet();
 },duration+150);
}
const MUSIC_PACKS=[{id:0,name:'CLASSIC',price:0,file:'Classic'},{id:1,name:'CLUB',price:0,file:'Club'},{id:2,name:'ROCK',price:0,file:'Rock'},{id:3,name:'TRAP',price:0,file:'Trap'},{id:4,name:'DUBSTEP',price:0,file:'Dubstep'}];

/* ===== daily contracts: three jobs a day, small crystal reward ===== */
const CONTRACT_POOL=[
 {id:'kills',name:'Убить %n врагов',n:10,reward:250,stat:'kills'},
 {id:'hs',name:'Сделать %n хедшотов',n:4,reward:300,stat:'headshots'},
 {id:'wins',name:'Выиграть %n раунда',n:2,reward:350,stat:'roundWins'},
 {id:'cases',name:'Открыть %n кейса',n:2,reward:200,stat:'casesOpened'},
 {id:'upg',name:'Провести %n апгрейда',n:2,reward:220,stat:'upgrades'},
 {id:'defuse',name:'Разминировать/заложить %n раз',n:1,reward:400,stat:'defuses'}
];
function todayKey(){const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
function ensureContracts(){
 const st=ensureStats();
 if(!prefs.contracts||prefs.contracts.day!==todayKey()){
  const pool=[...CONTRACT_POOL].sort(()=>Math.random()-.5).slice(0,3);
  prefs.contracts={day:todayKey(),list:pool.map(c=>({id:c.id,name:c.name.replace('%n',c.n),n:c.n,reward:c.reward,stat:c.stat,base:st[c.stat]||0,claimed:false}))};
  save();
 }
 return prefs.contracts.list;
}
function contractProgress(c){const st=ensureStats();return Math.min(c.n,(st[c.stat]||0)-(c.base||0))}
function renderContracts(){
 const root=$('#contract-list');if(!root)return;
 const list=ensureContracts();root.innerHTML='';
 list.forEach(c=>{
  const p=contractProgress(c),done=p>=c.n;
  const row=document.createElement('div');row.className='contract-row'+(done?' done':'');
  row.innerHTML='<b>'+c.name+'</b><span>'+p+' / '+c.n+'</span>'+(done&&!c.claimed?'<button class="contract-claim">ЗАБРАТЬ '+c.reward+' CR</button>':(c.claimed?'<i>ПОЛУЧЕНО</i>':''));
  const btn=row.querySelector('.contract-claim');
  if(btn)btn.onclick=()=>{c.claimed=true;prefs.credits+=c.reward;save();renderWallet();renderContracts();toast('КОНТРАКТ ВЫПОЛНЕН +'+c.reward)};
  root.append(row);
 });
}
/* ===== dust: sold skins turn into dust, dust buys a chosen skin ===== */
function dustPrice(skin){const r=skinRarityOf(skin);return [60,140,320,700,1600][r]||60}
function renderDustShop(){
 const root=$('#dust-shop');if(!root)return;
 root.innerHTML='';
 const list=[...uploadedSkins].sort((a,b)=>skinRarityOf(a)-skinRarityOf(b));
 list.forEach(s=>{
  const price=dustPrice(s),owned=prefs.ownedSkins.includes(s.id),can=(prefs.dust||0)>=price;
  const b=document.createElement('button');b.className='dust-item'+(owned?' owned':'');
  b.innerHTML='<img src="'+s.url+'" alt=""><b>'+s.name+'</b><small>'+(owned?'КУПЛЕНО':price+' ПЫЛИ')+'</small>';
  b.onclick=()=>{if(owned)return;if(!can){toast('НЕ ХВАТАЕТ ПЫЛИ');return}
   prefs.dust-=price;prefs.ownedSkins=[...new Set([...prefs.ownedSkins,s.id])];save();renderWallet();renderDustShop();toast('КУПЛЕНО · '+s.name)};
  root.append(b);
 });
}

function renderKnifePicker(){
 const root=$('#knife-picker');if(!root)return;root.innerHTML='';
 KNIVES.forEach(k=>{
  const b=document.createElement('button');
  b.className='knife-chip'+((prefs.knifeModel||'melee_knife')===k.id?' active':'');
  b.textContent=k.name;
  b.onclick=()=>{prefs.knifeModel=k.id;save();renderKnifePicker();
   if(state==='playing'&&player&&player.slot===5)createWeaponView();
   toast('НОЖ · '+k.name)};
  root.append(b);
 });
}
function renderMusicPacks(){const root=$('#music-pack-list');if(!root)return;root.innerHTML='';MUSIC_PACKS.forEach(p=>{const b=document.createElement('button');b.className='music-pack'+(prefs.musicTrack===p.id?' owned':'');b.innerHTML='<b>'+p.name+'</b><span>БЕСПЛАТНО</span>';b.onclick=()=>{prefs.musicTrack=p.id;save();if($('#music-track'))$('#music-track').value=String(p.id);if(state==='menu')startMenuMusic();toast('НАБОР '+p.name);renderMusicPacks()};root.append(b)})}

const TUTORIAL_STEPS=[
 {title:'Добро пожаловать в Wild Era',text:'Я инструктор Wild Era. Покажу основы: как двигаться и стрелять, что такое разброс, где открывать кейсы и как улучшать свои скины. В матче играй в горизонтальном режиме.'},
 {title:'Стрельба и разброс',text:'На ПК используй WASD для движения, ЛКМ для стрельбы и R для перезарядки. На телефоне двигайся левым стиком, а правой частью экрана поворачивай камеру. При длительной стрельбе разброс растёт: короткие очереди помогают точнее контролировать оружие.'},
 {title:'Кейсы и музыкальные наборы',text:'Открой вкладку «Кейсы». Скины и музыкальные наборы теперь можно только выбить из кейсов. У каждого предмета есть редкость и степень износа. Музыкальные наборы нельзя купить напрямую.' ,tab:'cases'},
 {title:'Апгрейдер',text:'В апгрейдере выбери предмет из инвентаря. Зелёный сектор остаётся на месте, а стрелка вращается. 25%, 50%, 75% и 100% — шанс успеха. Чем выше шанс, тем шире зелёный сектор.',tab:'upgrade'},
 {title:'Износ и экипировка',text:'У каждого выпавшего скина есть Float и степень износа: от «Прямо с завода» до «Закалённое в боях». Можно выбрать желаемую степень при апгрейде. После получения скина открой инвентарь и нажми «Надеть».',tab:'skins'}
];
let tutorialIndex=0;
function grantTutorialSkin(){if(prefs.tutorialStarterGranted||!uploadedSkins.length)return;const skin=uploadedSkins.find(x=>x.name!=='Great Times')||uploadedSkins[0],float=.04,wear=wearForFloat(float);prefs.caseInventory.push({uid:'tutorial-'+Date.now(),skinId:skin.id,weapon:skin.weapon,name:skin.name,url:skin.url,rarity:'common',float,wear:wear.id,wearName:wear.name});prefs.ownedSkins=[...new Set([...prefs.ownedSkins,skin.id])];prefs.tutorialStarterGranted=true;save();renderUpgrade();renderInventory();toast('ПЕРВЫЙ СКИН ДОБАВЛЕН В ИНВЕНТАРЬ')}
/* ================= PROFILE · STATS · ACHIEVEMENTS ================= */
function ensureStats(){
 if(!prefs.stats)prefs.stats={totalKills:0,headshots:0,airKills:0,noscopeKills:0,roundsWon:0,matches:0,wins:0,defuses:0,plants:0,casesOpened:0,skinsOwned:0,legends:0,bestStreak:0,bombWins:0,weapon:{}};
 const st=prefs.stats;st.weapon=st.weapon||{};
 st.totalKills=st.totalKills||0;st.headshots=st.headshots||0;st.matches=st.matches||0;st.wins=st.wins||0;st.roundsWon=st.roundsWon||0;
 st.currentStreak=st.currentStreak||0;st.bestStreak=st.bestStreak||0;st.deaths=st.deaths||0;st.accuracyShots=st.accuracyShots||0;st.accuracyHits=st.accuracyHits||0;
 st.skinsOwned=Math.max(st.skinsOwned||0,(prefs.ownedSkins||[]).length);
 st.playSeconds=st.playSeconds||0;
 return st;
}
function bumpStat(key,n=1){const st=ensureStats();st[key]=(st[key]||0)+n;checkAchievements()}
function bumpWeaponStat(id,n=1){const st=ensureStats();st.weapon[id]=(st.weapon[id]||0)+n;checkAchievements()}
function checkAchievements(){
 const st=ensureStats();prefs.achievements=prefs.achievements||[];
 let earnedNow=[];
 for(const a of achievementProgress(st)){
   if(a.done&&!prefs.achievements.includes(a.id)){
     prefs.achievements.push(a.id);
     if(!INFINITE_CRYSTALS)prefs.credits=(prefs.credits||0)+a.crystals;
     earnedNow.push(a);
   }
 }
 if(earnedNow.length){save();renderWallet();renderProfile();
   const a=earnedNow[0];toast('ДОСТИЖЕНИЕ · '+a.name+(INFINITE_CRYSTALS?'':` · +${a.crystals} CR`));playSound(VOICE.nice,true,.8,.5)}
 return earnedNow;
}
function renderProfile(){renderContracts();renderDustShop();const dc=$('#dust-count');if(dc)dc.textContent=(prefs.dust||0)+' ПЫЛИ';
 const root=$('#pf-ach');if(!root)return;
 const st=ensureStats(),xp=st.totalKills+(st.headshots||0)*2+(st.wins||0)*20+(st.roundsWon||0)*5;
 const rank=rankFor(xp),nxt=nextRank(xp),lvl=Math.max(1,Math.floor(xp/10)+1);
 const set=(id,v)=>{const el=$(id);if(el)el.textContent=v};
 set('#pf-level',lvl);set('#pf-rank',rank.name);
 set('#pf-credits',INFINITE_CRYSTALS?'∞':fmtCredits(prefs.credits||0));
 const prev=rank.min,next=nxt?nxt.min:rank.min+1;
 const pct=nxt?Math.max(4,Math.min(100,(xp-prev)/(next-prev)*100)):100;
 if($('#pf-xp-bar'))$('#pf-xp-bar').style.width=pct+'%';
 set('#pf-xp-text',nxt?`${xp} / ${next} XP`:`${xp} XP · МАКСИМУМ`);
 const acc=st.accuracyShots?Math.round(st.accuracyHits/st.accuracyShots*100):0;
 const kd=st.deaths?((st.totalKills/st.deaths).toFixed(2)):(st.totalKills?st.totalKills.toFixed(2):'0.00');
 const cards=[
   ['УСТРАНЕНИЯ',st.totalKills],['В ГОЛОВУ',st.headshots],['СМЕРТИ',st.deaths],['K/D',kd],
   ['МАТЧИ',st.matches],['ПОБЕДЫ',st.wins],['РАУНДЫ',st.roundsWon],['ТОЧНОСТЬ',acc+'%'],
   ['СЕРИЯ',st.bestStreak],['КЕЙСЫ',st.casesOpened],['СКИНЫ',(prefs.ownedSkins||[]).length],['ЗАРЯДЫ',`${st.plants||0} / ${st.defuses||0}`]
 ];
 const wrap=$('#pf-stats');
 if(wrap)wrap.innerHTML=cards.map(([k,v])=>`<div class="pf-stat"><small>${k}</small><b>${v}</b></div>`).join('');
 const list=achievementProgress(st);
 const got=prefs.achievements||[];
 if($('#pf-ach-count'))$('#pf-ach-count').textContent=got.length+' / '+list.length;
 root.innerHTML=list.map(a=>{
   const done=got.includes(a.id),p=Math.round(a.value/a.goal*100);
   return `<div class="pf-ach-row${done?' done':''}"><div class="pf-ach-ic">${done?'✓':'◇'}</div><div class="pf-ach-main"><b>${a.name}</b><small>${a.desc}</small><div class="pf-ach-bar"><i style="width:${p}%"></i></div></div><em>${done?'ПОЛУЧЕНО':`+${a.crystals} CR`}</em></div>`;
 }).join('');
}
function setupProfile(){
 renderProfile();
 const refresh=$('#pf-refresh');if(refresh)refresh.onclick=()=>{renderProfile();toast('ПРОФИЛЬ ОБНОВЛЁН')};
 const reset=$('#pf-reset');
 if(reset)reset.onclick=()=>{if(!reset.dataset.armed){reset.dataset.armed='1';reset.textContent='ТОЧНО СБРОСИТЬ?';setTimeout(()=>{reset.dataset.armed='';reset.textContent='СБРОСИТЬ СТАТИСТИКУ'},4000);return}
   prefs.stats={totalKills:0,headshots:0,airKills:0,noscopeKills:0,roundsWon:0,matches:0,wins:0,defuses:0,plants:0,casesOpened:0,skinsOwned:0,legends:0,bestStreak:0,bombWins:0,weapon:{}};
   prefs.achievements=[];save();renderProfile();toast('СТАТИСТИКА СБРОШЕНА')};
}
function renderTutorial(){const step=TUTORIAL_STEPS[tutorialIndex],title=$('#tutorial-title'),body=$('#tutorial-text'),bar=$('#tutorial-progress-bar'),next=$('#tutorial-next');if(!step)return;title.textContent=step.title;body.textContent=step.text;bar.style.width=((tutorialIndex+1)/TUTORIAL_STEPS.length*100)+'%';next.textContent=tutorialIndex===TUTORIAL_STEPS.length-1?'ЗАВЕРШИТЬ ✓':'ДАЛЕЕ →';if(step.tab)setTab(step.tab)}
function startTutorial(){const panel=$('#tutorial');if(!panel)return;tutorialIndex=0;renderTutorial();panel.classList.remove('hidden');$('#tutorial-next').onclick=()=>{if(tutorialIndex===2)grantTutorialSkin();tutorialIndex++;if(tutorialIndex>=TUTORIAL_STEPS.length){grantTutorialSkin();panel.classList.add('hidden');setTab('play');toast('ОБУЧЕНИЕ ЗАВЕРШЕНО · УДАЧНОЙ ИГРЫ');return}renderTutorial()};$('#tutorial-skip').onclick=()=>{grantTutorialSkin();panel.classList.add('hidden');setTab('play');toast('ОБУЧЕНИЕ ПРОПУЩЕНО')};}
const TOUCH_PRESETS={
 strace:{scale:1,alpha:1,stick:1,dead:.18,hidden:{},pos:{}},
 classic:{scale:1.06,alpha:1,stick:1,dead:.2,hidden:{},pos:{}},
 lefty:{scale:1,alpha:1,stick:1,dead:.18,hidden:{},pos:{stick:{x:.78,y:.72},fire:{x:.16,y:.72},aim:{x:.2,y:.42},swap:{x:.2,y:.2},reload:{x:.16,y:.3}}},
 minimal:{scale:.86,alpha:.82,stick:.9,dead:.22,hidden:{buy:1,use:1},pos:{}}
};
function touchCfg(){if(!prefs.touch)prefs.touch={preset:'strace',scale:1,alpha:1,stick:1,dead:.18,hidden:{}};const t=prefs.touch;t.pos=t.pos||{};t.hidden=t.hidden||{};return t}
function applyTouchLayout(){
 const t=touchCfg(),root=$('#touch-controls');if(!root)return;
 const sc=Math.max(.7,Math.min(1.5,t.scale||1)),al=Math.max(.3,Math.min(1,t.alpha||1)),st=Math.max(.7,Math.min(1.5,t.stick||1));
 root.style.setProperty('--tl-scale',sc);root.style.setProperty('--tl-alpha',al);root.style.setProperty('--tl-stick',st);
 $$('.touch-action').forEach(el=>{
   const key=el.dataset.touch,saved=(prefs.touchLayout||{})[key]||t.pos[key];
   el.style.opacity=al;
   el.classList.toggle('tl-hidden',!!t.hidden[key]);
   if(saved){root.classList.add('custom-layout');el.style.left=(saved.x*100)+'%';el.style.top=(saved.y*100)+'%';el.style.right='auto';el.style.bottom='auto'}
   else if(t.pos[key]){const p=t.pos[key];root.classList.add('custom-layout');el.style.left=(p.x*100)+'%';el.style.top=(p.y*100)+'%';el.style.right='auto';el.style.bottom='auto'}
 });
 const stick=$('#touch-stick');if(stick){stick.style.opacity=al;const base=126*st;stick.style.width=base+'px';stick.style.height=base+'px';const knob=stick.querySelector('i');if(knob){knob.style.width=(48*st)+'px';knob.style.height=(48*st)+'px'}}
}
function setTouchPreset(name,silent){
 const p=TOUCH_PRESETS[name];if(!p)return;
 const t=touchCfg();Object.assign(t,{preset:name,scale:p.scale,alpha:p.alpha,stick:p.stick,dead:p.dead,hidden:{...p.hidden},pos:{...(p.pos||{})}});
 if(name==='strace'||name==='classic'){prefs.touchLayout={}}
 save();applyTouchLayout();syncTouchControls();
 if(!silent)toast('РАСКЛАДКА: '+name.toUpperCase());
}
function syncTouchControls(){
 const t=touchCfg();
 const set=(id,val)=>{const el=$('#'+id);if(el)el.value=val};
 const out=(id,val)=>{const el=$('#'+id);if(el)el.textContent=val};
 [[['tl-scale','st-scale'],Math.round(t.scale*100)+'%'],[[ 'tl-alpha','st-alpha'],Math.round(t.alpha*100)+'%'],[['tl-stick','st-stick'],Math.round(t.stick*100)+'%'],[['tl-dead','st-dead'],(+t.dead).toFixed(2)]].forEach(([ids,v])=>{ids.forEach(id=>{set(id,parseFloat(v));out(id+'-out',v)})});
 const sens=$('#sensitivity')?$('#sensitivity').value:1;
 set('st-sens',sens);out('st-sens-out',(+sens).toFixed(1));
 const fx=$('#volume-fx')?$('#volume-fx').value:1;
 set('st-fx',fx);out('st-fx-out',Math.round(fx*100)+'%');
 const vm=prefs.viewmodel||defaults.viewmodel;
 set('st-vmx',vm.x||0);out('st-vmx-out',(+vm.x||0).toFixed(2));
 set('st-vmy',vm.y||0);out('st-vmy-out',(+vm.y||0).toFixed(2));
 set('st-vms',vm.scale||1);out('st-vms-out',(+vm.scale||1).toFixed(2));
 $$('[data-touch-preset]').forEach(b=>b.classList.toggle('active',b.dataset.touchPreset===t.preset));
 renderTouchList();
}
function renderTouchList(){
 const root=$('#tl-list');if(!root)return;
 const t=touchCfg();
 root.innerHTML='';
 $$('.touch-action').forEach(el=>{
   const key=el.dataset.touch,row=document.createElement('div');row.className='tl-row';
   row.innerHTML=`<b>${(el.textContent||key).toUpperCase()}</b><input type="range" min="0" max="100" value="${t.hidden[key]?0:100}"><button aria-label="Сбросить">↺</button>`;
   const rng=row.querySelector('input');
   rng.oninput=()=>{const v=+rng.value;if(v===0)t.hidden[key]=1;else delete t.hidden[key];el.style.opacity=Math.max(.3,(t.alpha||1)*v/100);save()};
   row.querySelector('button').onclick=()=>{delete t.hidden[key];delete (prefs.touchLayout||{})[key];delete t.pos[key];rng.value=100;save();applyTouchLayout()};
   root.append(row);
 });
}
function setupTouchPanel(){
 const bind=(ids,key,parse)=>{ids.forEach(id=>{const el=$('#'+id);if(!el)return;el.oninput=()=>{const v=parse(el.value);touchCfg()[key]=v;ids.forEach(x=>{const o=$('#'+x+'-out');if(o)o.textContent=key==='dead'?(+v).toFixed(2):Math.round(v*100)+'%'});applyTouchLayout();save()}})};
 bind(['tl-scale','st-scale'],'scale',Number);bind(['tl-alpha','st-alpha'],'alpha',Number);bind(['tl-stick','st-stick'],'stick',Number);bind(['tl-dead','st-dead'],'dead',Number);
 $$('[data-touch-preset]').forEach(b=>b.onclick=()=>setTouchPreset(b.dataset.touchPreset));
 const reset=()=>setTouchPreset('strace');
 if($('#tl-reset'))$('#tl-reset').onclick=reset;
 if($('#st-reset'))$('#st-reset').onclick=reset;
 const move=()=>{const ed=$('#touch-edit');if(ed)ed.click();const sheet=$('#st-sheet');if(sheet)sheet.classList.add('hidden')};
 if($('#tl-move'))$('#tl-move').onclick=move;
 if($('#st-move'))$('#st-move').onclick=move;
 syncTouchControls();
}
function syncStraceNumbers(){
 const set=(sel,val)=>{const el=$(sel);if(el)el.textContent=val};
 const r1=$$('.st-ring span')[0],r2=$$('.st-ring span')[1];
 if(r1)r1.textContent=($('#weapon-slot')?.textContent||'1').trim()||'1';
 if(r2)r2.textContent=($('#round-number')?.textContent||$('#timer')?.textContent||'2').trim().split(':')[0]||'2';
}
function setupStraceSheet(){
 const sheet=$('#st-sheet'),open=$('#st-settings'),close=$('#st-close');
 if(!sheet)return;
 if(open)open.onclick=()=>{sheet.classList.remove('hidden');syncTouchControls()};
 if(close)close.onclick=()=>sheet.classList.add('hidden');
 $$('#st-tabs button').forEach(b=>b.onclick=()=>{$$('#st-tabs button').forEach(x=>x.classList.toggle('active',x===b));$$('[data-st-pane]').forEach(p=>p.classList.toggle('hidden',p.dataset.stPane!==b.dataset.stTab))});
 const wire=(id,apply,fmt)=>{const el=$('#'+id);if(!el)return;el.oninput=()=>{apply(+el.value);const o=$('#'+id+'-out');if(o)o.textContent=fmt(+el.value)}};
 wire('st-sens',v=>{prefs.sensitivity=v;save();const m=$('#sensitivity');if(m){m.value=v;const mo=$('#sens-value');if(mo)mo.textContent=v.toFixed(1)}},v=>v.toFixed(1));
 wire('st-fx',v=>{prefs.fx=v;save();const m=$('#volume-fx');if(m){m.value=v;const mo=$('#fx-value');if(mo)mo.textContent=Math.round(v*100)+'%'}},v=>Math.round(v*100)+'%');
 const vmSet=(k,v,fmt)=>{const el=$('#'+k);if(!el)return;el.oninput=()=>{const vv=+el.value;setViewmodelPatch({[v.replace('st-vm','')]:vv});const o=$('#'+k+'-out');if(o)o.textContent=fmt(vv)}};
 vmSet('st-vmx','x',v=>v.toFixed(2));vmSet('st-vmy','y',v=>v.toFixed(2));vmSet('st-vms','scale',v=>v.toFixed(2));
}

/* ===== phone button layout editor: drag buttons on a black board ===== */
const TL_ICONS={fire:'assets/ui/touch/fire.jpg',aim:'assets/ui/touch/scope.jpg',grenade:'assets/ui/touch/grenade.jpg',buy:'assets/ui/touch/buy.jpg',move:'assets/ui/touch/central_button_joystick.jpg'};
const TL_LABELS={fire:'ОГОНЬ',aim:'ПРИЦЕЛ',jump:'ПРЫЖОК',reload:'ПЕРЕЗАРЯДКА',swap:'СМЕНА',use:'ДЕЙСТВИЕ',grenade:'ГРАНАТА',buy:'МАГАЗИН'};
function tlEditorOpen(){
 const ov=$('#tl-editor'),stage=$('#tl-editor-stage');if(!ov||!stage)return;
 const keys=$$('.touch-action').map(b=>b.dataset.touch);
 stage.innerHTML='';
 const stick=document.createElement('div');
 stick.className='tl-node tl-node-stick';stick.dataset.key='move';
 stick.innerHTML='<img src="'+TL_ICONS.move+'" alt=""><span>СТИК</span>';
 stage.append(stick);
 keys.forEach(k=>{
  const n=document.createElement('div');
  n.className='tl-node';n.dataset.key=k;
  n.innerHTML=(TL_ICONS[k]?'<img src="'+TL_ICONS[k]+'" alt="">':'<b>'+(TL_LABELS[k]||k).slice(0,4)+'</b>')+'<span>'+(TL_LABELS[k]||k)+'</span>';
  stage.append(n);
 });
 const saved=prefs.touchLayout||{};
 stage.querySelectorAll('.tl-node').forEach((n,i)=>{
  const p=saved[n.dataset.key];
  n.style.left=p?((p.x*100)+'%'):((12+(i%4)*24)+'%');
  n.style.top=p?((p.y*100)+'%'):((18+Math.floor(i/4)*30)+'%');
 });
 ov.classList.remove('hidden');
 let drag=null;
 stage.onpointerdown=e=>{
  const n=e.target.closest('.tl-node');if(!n)return;
  e.preventDefault();drag={n,id:e.pointerId};n.setPointerCapture?.(e.pointerId);n.classList.add('dragging');
 };
 stage.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const r=stage.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));
  drag.n.style.left=(x*100)+'%';drag.n.style.top=(y*100)+'%';
 };
 const drop=e=>{
  if(!drag)return;const n=drag.n,r=stage.getBoundingClientRect(),b=n.getBoundingClientRect();
  const key=n.dataset.key;
  if(key==='move'){prefs.touch=touchCfg();prefs.touch.pos=prefs.touch.pos||{};}
  else{prefs.touchLayout[key]={x:(b.left-r.left)/r.width,y:(b.top-r.top)/r.height}}
  n.classList.remove('dragging');drag=null;save();
 };
 stage.onpointerup=drop;stage.onpointercancel=drop;
}
function setupLayoutEditor(){
 const open=$('#tl-editor-open');if(open)open.onclick=tlEditorOpen;
 const done=$('#tl-editor-done');if(done)done.onclick=()=>{$('#tl-editor')?.classList.add('hidden');applyTouchLayout();toast('РАСКЛАДКА СОХРАНЕНА')};
 const reset=$('#tl-editor-reset');if(reset)reset.onclick=()=>{prefs.touchLayout={};save();tlEditorOpen()};
}

function setupTouchCustomization(){
 const root=$('#touch-controls'),edit=$('#touch-edit');if(!root||!edit)return;let editing=false,drag=null;const controls=$$('.touch-action');
 function applySaved(){const has=controls.some(el=>prefs.touchLayout[el.dataset.touch]);if(!has)return;root.classList.add('custom-layout');controls.forEach(el=>{const saved=prefs.touchLayout[el.dataset.touch];if(saved){el.style.left=(saved.x*100)+'%';el.style.top=(saved.y*100)+'%';el.style.right='auto';el.style.bottom='auto'}})}
 function move(e){if(!drag||drag.id!==e.pointerId)return;const rr=root.getBoundingClientRect(),r=drag.el.getBoundingClientRect(),x=Math.max(0,Math.min(rr.width-r.width,e.clientX-rr.left-r.width/2)),y=Math.max(0,Math.min(rr.height-r.height,e.clientY-rr.top-r.height/2));drag.el.style.left=(x/rr.width*100)+'%';drag.el.style.top=(y/rr.height*100)+'%';drag.el.style.right='auto';drag.el.style.bottom='auto'}
 function toggle(){if(!editing){const rr=root.getBoundingClientRect();controls.forEach(el=>{if(prefs.touchLayout[el.dataset.touch])return;const r=el.getBoundingClientRect();el.style.left=((r.left-rr.left)/rr.width*100)+'%';el.style.top=((r.top-rr.top)/rr.height*100)+'%';el.style.right='auto';el.style.bottom='auto'});root.classList.add('custom-layout','editing');editing=true;edit.textContent='ГОТОВО · СОХРАНИТЬ'}else{editing=false;root.classList.remove('editing');edit.textContent='РАССТАВИТЬ КНОПКИ';save()}}
 edit.onclick=toggle;root.addEventListener('pointerdown',e=>{if(!editing)return;const el=e.target.closest('.touch-action');if(!el)return;e.preventDefault();e.stopImmediatePropagation();drag={el,id:e.pointerId};el.setPointerCapture?.(e.pointerId);move(e)},true);root.addEventListener('pointermove',e=>{if(editing)move(e)},true);
 const stop=e=>{if(drag&&drag.id===e.pointerId){const rr=root.getBoundingClientRect(),r=drag.el.getBoundingClientRect();prefs.touchLayout[drag.el.dataset.touch]={x:(r.left-rr.left)/rr.width,y:(r.top-rr.top)/rr.height};if(touchCfg().pos)drag.el.dataset.touch&&(touchCfg().pos[drag.el.dataset.touch]=null);drag=null;save();syncTouchControls()}};root.addEventListener('pointerup',stop,true);root.addEventListener('pointercancel',stop,true);root.addEventListener('click',e=>{if(editing){e.preventDefault();e.stopImmediatePropagation()}},true);applySaved();applyTouchLayout();const cur=$('#touch-edit');if(cur)cur.textContent=prefs.touch&&prefs.touch.preset?prefs.touch.preset.toUpperCase()+' · НАСТРОЙКА':'НАСТРОЙКА';
}


/* ============ MINI-GAMES · EARN CRYSTALS ============ */
const MG={mode:'reaction',running:false,phase:'idle',t0:0,bet:10,best:{},raf:0,target:null,score:0,seq:[],input:[]};
function mgCtx(){const c=$('#mg-canvas');if(!c)return null;const x=c.getContext('2d');if(!x)return null;return {c,x}}
function mgSetOverlay(title,text,btn){
 const o=$('#mg-overlay');if(!o)return;
 if(title===null){o.classList.add('hidden');return}
 o.classList.remove('hidden');
 const t=$('#mg-title'),p=$('#mg-text'),b=$('#mg-start');
 if(t)t.textContent=title;if(p)p.textContent=text;if(b)b.textContent=btn||'СТАРТ';
}
function mgAward(n,label){
 if(!n)return;
 prefs.credits=(prefs.credits||0)+n;
 const last=$('#mg-last');if(last)last.textContent='+'+n+' CR';
 const key=MG.mode;MG.best[key]=Math.max(MG.best[key]||0,n);
 const best=$('#mg-best');if(best)best.textContent=MG.best[key]+' CR';
 save();renderWallet();
 toast((label||'ВЫИГРЫШ')+' · +'+n+' CR');
}
function mgBetValue(){
 if(INFINITE_CRYSTALS)return MG.bet;
 const bal=Math.max(0,prefs.credits||0);
 return Math.max(0,Math.min(MG.bet,bal));
}
function mgCharge(){
 const bet=mgBetValue();
 if(!INFINITE_CRYSTALS){
   if(bet<=0){mgSetOverlay('НЕДОСТАТОЧНО','Не хватает кристаллов на ставку. Открой кейс или сыграй бесплатно.','СТАРТ');return false}
   prefs.credits-=bet;save();renderWallet();
 }
 return true;
}
function mgLoop(){cancelAnimationFrame(MG.raf);const step=()=>{MG.raf=requestAnimationFrame(step);mgDraw()};step()}
function mgStart(){
 if(MG.running)return;
 if(!mgCharge())return;
 MG.running=true;MG.input=[];MG.score=0;
 if(MG.mode==='reaction'){
   MG.phase='wait';MG.goAt=0;MG.t0=performance.now()+900+Math.random()*1600;
   mgSetOverlay(null);
   toast('ЖДИ ЗЕЛЁНЫЙ СИГНАЛ');
 }else if(MG.mode==='aim'){
   MG.phase='aim';MG.target={x:.15+Math.random()*.7,y:.15+Math.random()*.7,r:.06,ttl:performance.now()+2200};MG.score=0;MG.hits=0;
   mgSetOverlay(null);
 }else{
   MG.phase='memory';MG.seq=[];MG.input=[];MG.round=0;
   mgNextMemory();mgSetOverlay(null);
 }
 mgLoop();mgDraw();
}
function mgNextMemory(){
 MG.round=(MG.round||0)+1;
 const pool=[[.2,.3],[.5,.3],[.8,.3],[.2,.7],[.5,.7],[.8,.7]];
 MG.seq=[];for(let i=0;i<Math.min(6,2+MG.round);i++)MG.seq.push(pool[Math.floor(Math.random()*pool.length)]);
 MG.showAt=performance.now()+300;MG.showIdx=0;MG.input=[];
}
function mgClick(e){
 if(!MG.running)return;
 const c=$('#mg-canvas');if(!c)return;
 const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
 if(MG.mode==='reaction'){
   if(MG.phase==='wait'){MG.running=false;mgSetOverlay('СЛИШКОМ РАНО','Сигнал ещё не появился. Попробуй снова — реакция тренируется.','ЕЩЁ РАЗ');return}
   if(MG.phase==='go'){
     const ms=Math.max(1,Math.round(performance.now()-(MG.goAt||performance.now())));MG.running=false;MG.phase='idle';
     const win=ms<180?MG.bet*6:ms<260?MG.bet*4:ms<380?MG.bet*2:ms<550?MG.bet:0;
     mgSetOverlay('РЕАКЦИЯ '+Math.round(ms)+' МС',win?'Отличная скорость! Награда: '+win+' CR':'Слишком медленно. Нужно быстрее 550 мс.','ЕЩЁ РАЗ');
     mgAward(win,'РЕАКЦИЯ');
   }
 }else if(MG.mode==='aim'){
   if(MG.phase!=='aim'||!MG.target)return;
   const d=Math.hypot(x-MG.target.x,y-MG.target.y);
   MG.hits=(MG.hits||0)+1;
   if(d<MG.target.r){
     MG.score++;MG.award+=MG.bet;
     MG.target={x:.1+Math.random()*.8,y:.1+Math.random()*.8,r:Math.max(.035,.075-MG.score*.004),ttl:performance.now()+Math.max(700,2200-MG.score*120)};
     if(MG.score>=10){MG.running=false;mgAward(MG.award,'ТИР');mgSetOverlay('10 ИЗ 10',"Награда: "+MG.award+" CR",'ЕЩЁ РАЗ')}
   }else{
     MG.running=false;mgAward(Math.round(MG.award*.5)||0,'ТИР');mgSetOverlay('ПРОМАХ',"Попаданий: "+MG.score+" · награда "+Math.round(MG.award*.5)+" CR",'ЕЩЁ РАЗ');
   }
 }else if(MG.mode==='memory'){
   const left=MG.seq.length-MG.input.length;
   const hit=MG.seq[MG.input.length];
   if(!hit)return;
   if(Math.hypot(x-hit[0],y-hit[1])<.11){
     MG.input.push(hit);
     if(MG.input.length>=MG.seq.length){
       MG.score++;mgAward(MG.bet,'ПАМЯТЬ');
       if(MG.score>=5){MG.running=false;mgSetOverlay('КОД ВЗЛОМАН','5 кодов подряд · '+MG.bet*5+' CR','ЕЩЁ РАЗ');return}
       mgNextMemory();
     }
   }else{
     MG.running=false;mgSetOverlay('КОД НЕВЕРНЫЙ',"Кодов пройдено: "+MG.score,'ЕЩЁ РАЗ');
   }
 }
}
function mgDraw(){
 const g=mgCtx();if(!g)return;
 if(!MG.running){const o=$('#mg-overlay');if(o&&!o.classList.contains('hidden')){g.x.setTransform(1,0,0,1,0,0);g.x.fillStyle='#0b100c';g.x.fillRect(0,0,g.c.width,g.c.height);return}}
 const {c,x:ctx}=g,W=c.width,H=c.height,now=performance.now();
 if(MG.running&&MG.phase==='wait'&&MG.t0&&now>=MG.t0){MG.phase='go';MG.goAt=performance.now()}
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
 if(MG.phase==='go'){ctx.fillStyle='rgba(198,240,107,.22)';ctx.fillRect(0,0,W,H)}
 const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#131b15');bg.addColorStop(1,'#0a0f0b');
 ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 ctx.strokeStyle='rgba(198,240,107,.08)';ctx.lineWidth=1;
 for(let gx=0;gx<W;gx+=32){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,H);ctx.stroke()}
 for(let gy=0;gy<H;gy+=32){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(W,gy);ctx.stroke()}
 if(MG.mode==='reaction'){
   if(MG.phase==='wait'){
     ctx.fillStyle='rgba(224,122,105,.16)';ctx.fillRect(0,0,W,H);
     ctx.fillStyle='#e07a69';ctx.font='700 34px "Barlow Condensed",sans-serif';ctx.textAlign='center';
     ctx.fillText('ЖДИ...',W/2,H/2+10);
     const left=Math.max(0,MG.t0-now);
     ctx.fillStyle='rgba(224,122,105,.5)';ctx.fillRect(0,H-6,W*(1-left/2500),6);
   }else if(MG.phase==='go'){
     ctx.fillStyle='rgba(198,240,107,.22)';ctx.fillRect(0,0,W,H);
     ctx.fillStyle='#c6f06b';ctx.font='700 44px "Barlow Condensed",sans-serif';ctx.textAlign='center';
     ctx.fillText('ЖМИ!',W/2,H/2+14);
   }else{
     ctx.fillStyle='rgba(233,240,223,.5)';ctx.font='700 22px "Barlow Condensed",sans-serif';ctx.textAlign='center';
     ctx.fillText('СТАВКА '+MG.bet+' CR · ЖМИ «СТАРТ»',W/2,H/2+8);
   }
 }else if(MG.mode==='aim'&&MG.target){
   if(now>MG.target.ttl){MG.running=false;mgSetOverlay('ВРЕМЯ ВЫШЛО','Попаданий: '+(MG.score||0),'ЕЩЁ РАЗ')}
   const tx=MG.target.x*W,ty=MG.target.y*H,tr=MG.target.r*Math.min(W,H);
   ctx.strokeStyle='rgba(198,240,107,.5)';ctx.lineWidth=2;
   ctx.beginPath();ctx.arc(tx,ty,tr,0,Math.PI*2);ctx.stroke();
   ctx.fillStyle='rgba(198,240,107,.22)';ctx.fill();
   ctx.beginPath();ctx.arc(tx,ty,tr*.18,0,Math.PI*2);ctx.fillStyle='#c6f06b';ctx.fill();
   ctx.fillStyle='rgba(233,240,223,.6)';ctx.font='700 16px "Barlow Condensed",sans-serif';ctx.textAlign='left';
   ctx.fillText('ПОПАДАНИЙ '+(MG.score||0)+' / 10 · '+Math.max(0,Math.ceil((MG.target.ttl-now)/1000))+' с',14,26);
 }else if(MG.mode==='memory'){
   const t=now-(MG.showAt||0),step=520;
   const showing=Math.floor(t/step)<MG.seq.length&&t>=0;
   const idx=Math.floor(t/step);
   if(showing&&idx<MG.seq.length&&idx>=0){
     const [nx,ny]=MG.seq[idx],pulse=1-Math.min(1,(t%step)/step);
     ctx.fillStyle='rgba(198,240,107,'+(0.2+0.6*pulse)+')';
     ctx.beginPath();ctx.arc(nx*W,ny*H,44*pulse+18,0,Math.PI*2);ctx.fill();
   }else{
     for(const [nx,ny] of [[.2,.3],[.5,.3],[.8,.3],[.2,.7],[.5,.7],[.8,.7]]){
       ctx.strokeStyle='rgba(198,240,107,.35)';ctx.lineWidth=2;
       ctx.beginPath();ctx.arc(nx*W,ny*H,40,0,Math.PI*2);ctx.stroke();
     }
     ctx.fillStyle='rgba(233,240,223,.6)';ctx.font='700 16px "Barlow Condensed",sans-serif';ctx.textAlign='left';
     ctx.fillText('ПОВТОРИ КОД · '+MG.input.length+' / '+(MG.seq.length||0),14,26);
   }
 }
}
function mgSelect(mode){
 MG.mode=mode;MG.running=false;MG.phase='idle';
 $$('.mg-tab').forEach(b=>b.classList.toggle('active',b.dataset.mg===mode));
 const copy={reaction:['РЕАКЦИЯ','Жди зелёный сигнал и кликни как можно быстрее. Быстрее 180 мс — x6 ставки.'],
             aim:['ТИР · ПРИЦЕЛ','10 целей подряд, каждая появляется быстрее. Попадание = +ставка.'],
             memory:['ПАМЯТЬ КОДА','Смотри последовательность и повтори её. Каждый код = +ставка.']};
 const [t,p]=copy[mode]||copy.reaction;
 mgSetOverlay(t,p,'СТАРТ');
 mgDraw();
}
function setupMinigames(){
 const cv=$('#mg-canvas');if(!cv)return;
 $$('.mg-tab').forEach(b=>b.onclick=()=>mgSelect(b.dataset.mg));
 const start=$('#mg-start');if(start)start.onclick=()=>{start.blur();mgStart()};
 const onClick=e=>{e.preventDefault();mgClick(e)};
 cv.addEventListener('pointerdown',onClick);cv.addEventListener('click',onClick);
 const rng=$('#mg-bet-range'),out=$('#mg-bet-out'),bet=$('#mg-bet');
 const sync=()=>{MG.bet=+rng.value;if(out)out.textContent=MG.bet+' CR';if(bet)bet.textContent=MG.bet+' CR'};
 if(rng){rng.oninput=sync;sync()}
 const bal=$('#mg-balance');if(bal)bal.textContent=INFINITE_CRYSTALS?'∞':fmtCredits(prefs.credits||0);
 mgSelect('reaction');
}


/* ============ INSPECT STAGE: weapon showcase in its own scene ============ */
const inspStage={renderer:null,scene:null,camera:null,model:null,guns:[],light:null,raf:0,start:0,glow:null};
function inspStageBoot(){
 if(inspStage.renderer)return true;
 const cv=$('#inspect-canvas');if(!cv)return false;
 try{
  const r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  r.setPixelRatio(Math.min(devicePixelRatio,2));r.outputColorSpace=THREE.SRGBColorSpace;
  inspStage.renderer=r;
  inspStage.scene=new THREE.Scene();
  inspStage.camera=new THREE.PerspectiveCamera(34,1,.01,60);inspStage.camera.position.set(0,.35,3.4);
  inspStage.scene.add(new THREE.HemisphereLight(0xf2f7ff,0x3a4038,2.1));
  const key=new THREE.DirectionalLight(0xffffff,3.4);key.position.set(-2.2,3.4,3.2);inspStage.scene.add(key);
  const rim=new THREE.DirectionalLight(0x9fc4b0,2.2);rim.position.set(2.6,1.4,-2.6);inspStage.scene.add(rim);
  const front=new THREE.DirectionalLight(0xffffff,2.0);front.position.set(0,1.2,4.5);inspStage.scene.add(front);
  const glow=new THREE.PointLight(0xc6f06b,1.4,7,2);glow.position.set(0,-.6,1.2);inspStage.scene.add(glow);inspStage.glow=glow;
  inspStage.scene.add(new THREE.AmbientLight(0xffffff,.35));
  const floor=new THREE.Mesh(new THREE.CircleGeometry(1.5,48),new THREE.MeshBasicMaterial({color:0xc6f06b,transparent:true,opacity:.06}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.62;inspStage.scene.add(floor);
  return true;
 }catch(e){return false}
}
function inspStageResize(){
 if(!inspStage.renderer)return;
 const cv=$('#inspect-canvas'),w=cv.clientWidth||520,h=cv.clientHeight||260;
 inspStage.renderer.setSize(w,h,false);
 inspStage.camera.aspect=w/h;inspStage.camera.updateProjectionMatrix();
}
function inspStageFrame(){
 inspStage.raf=0;
 if(!inspStage.renderer||!inspStage.model)return;
 const t=(performance.now()-(inspStage.start||performance.now()))/1000;
 const wrap=inspStage.model;
 const shown=performance.now()-(inspStage.shownAt||performance.now());
 if(shown<1400){wrap.visible=false;if(inspStage.renderer)inspStage.renderer.render(inspStage.scene,inspStage.camera);inspStage.raf=requestAnimationFrame(inspStageFrame);return}
 wrap.visible=true;
 const now=performance.now();
 if(inspStage.rotY==null)inspStage.rotY=0;
 if(inspStage.rotX==null)inspStage.rotX=0;
 if(inspStage.idleSpin==null)inspStage.idleSpin=0;
 /* drag to turn the item; after 3 s without touch it eases back to level and
    starts a slow horizontal spin */
 const idle=now-(inspStage.lastDrag||0);
 const spinning=idle>3000&&!previewDrag;
 if(spinning){
   inspStage.idleSpin+=0.0060;                 /* slow, constant */
   inspStage.rotY+= (inspStage.rotY>0?Math.min(0.0060,inspStage.rotY):Math.max(-0.0060,inspStage.rotY));
   inspStage.rotX+= (inspStage.rotX>0?Math.min(0.0060,inspStage.rotX):Math.max(-0.0060,inspStage.rotX));
 }else{
   inspStage.idleSpin=0;
 }
 wrap.rotation.set(0,0,0);
 wrap.rotation.order='YXZ';
 wrap.rotation.y=inspStage.rotY+(spinning?inspStage.idleSpin:0);
 wrap.rotation.x=inspStage.rotX;
 wrap.position.set(0,.42,0);
 if(inspStage.glow)inspStage.glow.intensity=1.1+Math.sin(t*2.4)*.35;
 inspStage.renderer.render(inspStage.scene,inspStage.camera);
 inspStage.raf=requestAnimationFrame(inspStageFrame);
}
function inspStageRebuild(){if(inspStage.cfg)inspStageShow(inspStage.cfg,inspStage.skinId)}
function inspStageShow(cfg,skinId){
 if(!inspStageBoot())return;
 if(cfg&&(cfg.knife||cfg.melee))cfg=knifeCfg();
 else if(!cfg){cfg=knifeCfg()}

 inspStage.cfg=cfg;inspStage.skinId=skinId||null;
 const pwEl=$('#preview-wear');
 if(pwEl){const wv=THREE.MathUtils.clamp(prefs.skinWearByWeapon?.[cfg.id]??0,0,1);pwEl.value=String(wv);
  const lv=$('#preview-wear-val');if(lv)lv.textContent=wv.toFixed(2);
  const pct=Math.round(wv*100);if(lv)lv.textContent=wv.toFixed(2)+' · '+pct+'%';
  const nm=$('#preview-wear-name');if(nm)nm.textContent=wearForFloat(wv).name}
 const cv=$('#inspect-canvas');
 if(inspStage.model){inspStage.scene.remove(inspStage.model);inspStage.model=null}
 window.__inspDbg={};
 const wrap=new THREE.Group();inspStage.scene.add(wrap);inspStage.model=wrap;inspStage.shownAt=performance.now();
 inspStageResize();
 let done=false;
 const useFallback=()=>{
   if(done)return;done=true;
   const f=new THREE.Group();
   const body=new THREE.Mesh(new THREE.BoxGeometry(.62,.11,.09),new THREE.MeshStandardMaterial({color:0x2a2f2a,metalness:.7,roughness:.42}));
   const mag=new THREE.Mesh(new THREE.BoxGeometry(.09,.24,.06),new THREE.MeshStandardMaterial({color:0x1e2320,metalness:.5,roughness:.6}));mag.position.set(.02,-.15,-.02);mag.rotation.z=.16;
   const grip=new THREE.Mesh(new THREE.BoxGeometry(.09,.2,.07),new THREE.MeshStandardMaterial({color:0x23282a,roughness:.8}));grip.position.set(-.22,-.13,0);grip.rotation.z=.3;
   const stock=new THREE.Mesh(new THREE.BoxGeometry(.2,.07,.06),new THREE.MeshStandardMaterial({color:0x2a2f2a,roughness:.7}));stock.position.set(-.42,-.03,0);
   f.add(body,mag,grip,stock);wrap.add(f);
   if(!inspStage.raf)inspStage.raf=requestAnimationFrame(inspStageFrame);
 };
 window.__inspDbg.cfg=cfg.id;
 loadModel(cfg).then(source=>{
   window.__inspDbg.loaded=true;window.__inspDbg.n=source.scene.children.length;
   if(inspStage.model!==wrap)return;
   done=true;
   const object=source.scene.clone(true);
   const _knife=!!(cfg.knife||cfg.melee);
   object.traverse(n=>{if(n.isMesh){n.geometry=n.geometry.clone();
     n.material=_knife?knifeMatFor(n.material&&n.material.name,prefs.skinWearByWeapon?.[cfg.id]??0):makeWeaponMaterial(n,cfg,skinId||null,n.material);
     n.castShadow=false}});
   if(object.skeleton){object.skeleton.pose()}
   object.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(object),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   const _isKnife=!!(cfg.knife||cfg.melee);
   const horiz=Math.max(size.x,size.y,size.z)||1,scale=(_isKnife?1.45:2.6)/horiz;
   window.__inspDbg.size=[+size.x.toFixed(2),+size.y.toFixed(2),+size.z.toFixed(2)];window.__inspDbg.ctr=[+center.x.toFixed(2),+center.y.toFixed(2),+center.z.toFixed(2)];
   object.rotation.set(0,0,0);
   const bb=new THREE.Box3().setFromObject(object),sz=bb.getSize(new THREE.Vector3());
   const isKnife=!!(cfg.knife||cfg.melee);
   if(isKnife){const ax=[sz.x,sz.y,sz.z],m=Math.max(...ax),mi=ax.indexOf(m);const knifeUp=!!(activeKnife()&&activeKnife().tipUp!==false);
     if(mi===0)object.rotation.z=Math.PI/2;else if(mi===2)object.rotation.x=Math.PI/2;
     if(knifeUp){object.rotation.x+=Math.PI}}
   /* guns: stand the model on its butt so the barrel points UP (vertical),
     knives keep their own orientation */
   if(!isKnife){object.rotation.set(0,0,0);object.updateMatrixWorld(true);
     const b3=new THREE.Box3().setFromObject(object),s3=b3.getSize(new THREE.Vector3());
     if(s3.x>=s3.y&&s3.x>=s3.z)object.rotation.z=Math.PI/2;      /* longest axis is X -> turn it up */
     else if(s3.z>=s3.y&&s3.z>=s3.x)object.rotation.x=-Math.PI/2; /* longest axis is Z -> turn it up */
     object.updateMatrixWorld(true)}
   object.position.set(0,0,0);object.updateMatrixWorld(true);
   const inner=new THREE.Group();inner.add(object);
   const b2=new THREE.Box3().setFromObject(object),c2=b2.getCenter(new THREE.Vector3());
   inner.scale.setScalar(scale);inner.position.set(-c2.x*scale,-c2.y*scale,-c2.z*scale);wrap.add(inner);
   if(!inspStage.raf)inspStage.raf=requestAnimationFrame(inspStageFrame);
 }).catch(e=>{window.__inspDbg.err=String(e&&e.message||e);useFallback()});
 setTimeout(()=>{if(!done)useFallback()},18000);
 inspStage.start=performance.now();
 if(!inspStage.raf)inspStage.raf=requestAnimationFrame(inspStageFrame);
}

function setupCases(){const fast=$('#case-fast'),keep=$('#case-keep'),sell=$('#case-sell'),upg=$('#case-upgrade'),go=$('#upgrade-go');
 if(fast)fast.onclick=()=>{if(!caseRun||caseRun.done)return;if(caseTimer)clearTimeout(caseTimer);finishCase()};
 if(keep)keep.onclick=caseKeep;if(sell)sell.onclick=caseSell;if(upg)upg.onclick=caseToUpgrader;
 document.querySelectorAll('#case-keep,#case-sell,#case-upgrade').forEach(b=>{if(caseRun&&caseRun.uid)b.disabled=false});
 if(go)go.onclick=doUpgrade;if(go)go.onclick=doUpgrade;renderCases();renderUpgrade();renderMusicPacks();renderKnifePicker();renderWallet();setupViewmodel();setupLayoutEditor();setupTouchCustomization();setupTouchPanel();setupStraceSheet();applyTouchLayout();const choosePC=$('#choose-pc'),chooseMobile=$('#choose-mobile'),device=$('#device-choice');const choose=mode=>{prefs.deviceMode=mode;save();device.classList.add('hidden');document.body.classList.toggle('mobile-mode',mode==='mobile');document.body.classList.toggle('touch-mode',mode==='mobile');if(mode==='mobile'&&screen.orientation?.lock)screen.orientation.lock('landscape').catch(()=>{})};if(choosePC)choosePC.onclick=()=>choose('pc');if(chooseMobile)chooseMobile.onclick=()=>choose('mobile');if(!prefs.deviceMode&&device)device.classList.remove('hidden');else{document.body.classList.toggle('mobile-mode',prefs.deviceMode==='mobile');document.body.classList.toggle('touch-mode',prefs.deviceMode==='mobile');if(prefs.deviceMode==='mobile'&&screen.orientation?.lock)screen.orientation.lock('landscape').catch(()=>{})}}

function openWeaponPreview(item){
  selectedInventory=item;
  const isK=(item.weapon==='melee_knife'||item.weapon==='melee'||item.weapon==='knife');
  const w=isK?{id:'melee_knife',name:'НОЖ · '+(activeKnife()?.name||'Классический')}:weapons.find(x=>x.id===item.weapon);
  $('#preview-title').textContent=w?.name||item.weapon;
  $('#preview-skin-title').textContent=uploadedSkins.find(x=>x.id===item.skin)?.name||'Default · Graphite / Steel';
  const equipButton=$('#preview-equip');if(equipButton){const canEquip=!item.skin||item.owned||prefs.ownedSkins.includes(item.skin);equipButton.disabled=false;equipButton.textContent=canEquip?'EQUIP':`КУПИТЬ · ${item.buyPrice||60} CR`;equipButton.dataset.buy=canEquip?'':'1'}
  $('#weapon-preview').classList.remove('hidden');
  try{const isKnife=(item.weapon==='melee_knife'||item.weapon==='melee');inspStageShow(isKnife?knifeCfg():(weapons.find(x=>x.id===item.weapon)||weapons[0]),item.skin||null);if(!inspStage._wired){inspStage._wired=1;addEventListener('resize',()=>inspStageResize())}}catch(e){}
  if(false){}
}
function resizePreview(){inspStageResize()}
function closeWeaponPreview(){$('#weapon-preview').classList.add('hidden');selectedInventory=null}
/* drag to turn the item in the inspection preview (mouse + touch) */
$('#inspect-canvas').addEventListener('pointerdown',e=>{e.preventDefault();previewDrag={x:e.clientX,y:e.clientY};inspStage.lastDrag=performance.now();try{e.target.setPointerCapture(e.pointerId)}catch(_){}});
$('#inspect-canvas').addEventListener('pointermove',e=>{if(!previewDrag)return;e.preventDefault();
 const dx=e.clientX-previewDrag.x,dy=e.clientY-previewDrag.y;previewDrag={x:e.clientX,y:e.clientY};inspStage.lastDrag=performance.now();
 inspStage.rotY=(inspStage.rotY||0)+dx*.010;inspStage.rotX=THREE.MathUtils.clamp((inspStage.rotX||0)+dy*.008,-1.2,1.2)});
['pointerup','pointercancel','pointerleave'].forEach(ev=>window.addEventListener(ev,()=>{if(previewDrag){previewDrag=null;inspStage.lastDrag=performance.now()}}));$('#inspect-canvas').addEventListener('wheel',e=>{e.preventDefault();if(!inspStage.camera)return;inspStage.camera.position.z=THREE.MathUtils.clamp(inspStage.camera.position.z+e.deltaY*.003,2.0,6)},{passive:false});
function openBuyMenu(){if(state!=='playing'||!isBombMode()||elapsed>match.buyUntil||!['competitive','casual'].includes(match.mode))return;setAim(false);mouseDown=false;document.exitPointerLock?.();$('#buy-menu').classList.remove('hidden');renderBuyMenu()}
function closeBuyMenu(){$('#buy-menu').classList.add('hidden');if(state==='playing'&&!touchDevice)document.body.requestPointerLock?.()}
function renderBuyMenu(){const bal=$('#buy-balance');bal.textContent=`$${prefs.cash}`;const cats=['Pistols','SMG','Rifles','Sniper Rifles','Shotguns','Machine Guns','Equipment'];const cr=$('#buy-categories');cr.innerHTML='';cats.forEach(c=>{const b=document.createElement('button');b.className='category-chip'+(c===activeBuyCategory?' active':'');b.textContent=c;b.onclick=()=>{activeBuyCategory=c;renderBuyMenu()};cr.append(b)});const root=$('#buy-items');root.innerHTML='';const items=activeBuyCategory==='Equipment'?[{id:'armor',name:'Kevlar Vest',price:650},{id:'helmet',name:'Helmet + Vest',price:1000},{id:'grenade',name:'HE Grenade',price:300},{id:'flash',name:'Flashbang',price:200},{id:'smoke',name:'Smoke Grenade',price:300},{id:'defuse',name:'Набор сапёра',price:400}]:weapons.filter(w=>categoryFor(w)===activeBuyCategory).map(w=>({id:w.id,name:w.name,price:weaponPrice(w),weapon:w}));items.forEach(it=>{const b=document.createElement('button');b.className='buy-item';const owned=player&&(player.loadout.includes(it.id)||it.id==='armor'&&player.armor>=100||it.id==='helmet'&&player.helmet||it.id==='defuse'&&player.defuseKit);b.innerHTML=`<span class="weapon-icon">▰</span><b>${it.name}</b><small>${owned?'PURCHASED':`$${it.price}`}</small>`;b.disabled=owned||prefs.cash<it.price;b.onclick=()=>purchaseItem(it);root.append(b)})}
function purchaseItem(it){if(prefs.cash<it.price)return;const i=it.weapon?({PISTOL:0,RIFLE:1,SMG:2,SNIPER:3,SHOTGUN:4,HEAVY:1}[it.weapon.hud]??1):0;prefs.cash-=it.price;if(it.weapon){player.loadout[i]=it.id;player.ammo[i]=it.weapon.mag;player.reserve[i]=it.weapon.reserve;switchWeapon(i)}else if(it.id==='armor')player.armor=Math.max(player.armor,100);else if(it.id==='helmet'){player.armor=100;player.helmet=true}else if(it.id==='defuse'){player.defuseKit=true;toast('НАБОР САПЁРА КУПЛЕН · 4 СЕКУНДЫ')}else{player.grenades=player.grenades||[];player.grenades.push(it.id)}save();updateHud();renderBuyMenu()}
let activeBuyCategory='Rifles';
function useGrenade(){if(state!=='playing'||!player||$('#buy-menu').classList.contains('hidden')===false)return;player.grenades=player.grenades||[];const index=player.grenades.findIndex(g=>['he','flash','smoke'].includes(g));if(index<0){toast('NO GRENADE');return}playVoice(VOICE.jumpthrow,.5);const kind=player.grenades.splice(index,1)[0],dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),pos=player.pos.clone().add(dir.clone().multiplyScalar(1.1));const color=kind==='he'?0xd4a35f:kind==='flash'?0xe9e4bd:0x77847e,mesh=new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),new THREE.MeshStandardMaterial({color,metalness:.5,roughness:.4}));mesh.position.copy(pos);scene.add(mesh);toast(`${kind.toUpperCase()} OUT`);setTimeout(()=>{if(scene)scene.remove(mesh);if(state!=='playing')return;const radius=kind==='he'?5:kind==='flash'?8:0;if(kind==='he')for(const b of bots){if(!b.dead&&b.team!==match.side&&b.group.position.distanceTo(pos)<radius){b.hp-=70;if(b.hp<=0)killBot(b,player)}}if(kind==='flash'&&bots.some(b=>!b.dead&&b.team!==match.side&&b.group.position.distanceTo(pos)<radius))showMessage('FLASH','',450);if(kind==='smoke'){const cloud=new THREE.Mesh(new THREE.SphereGeometry(2.2,12,10),new THREE.MeshBasicMaterial({color:0x858c87,transparent:true,opacity:.24,depthWrite:false}));cloud.position.copy(pos);scene.add(cloud);setTimeout(()=>scene.remove(cloud),5000)}},900)}
function awardKill(killer){if(killer!==player)return;const w=equippedWeapon(),reward=15;prefs.credits=(prefs.credits||0)+reward;prefs.statTrack[w.id]=(prefs.statTrack[w.id]||0)+1;save();renderWallet();toast(`+${reward} КРИСТАЛЛОВ · ${w.name} · ST ${prefs.statTrack[w.id]}`)}
function distance2(a,b){const dx=a.x-b.x,dz=a.z-b.z;return dx*dx+dz*dz}
function blocked(x,z,r=.37,actor=null,includeActors=true){for(const b of colliders){const cx=Math.max(b.x-b.w/2,Math.min(x,b.x+b.w/2)),cz=Math.max(b.z-b.d/2,Math.min(z,b.z+b.d/2));if((x-cx)**2+(z-cz)**2<r*r)return true}if(includeActors){if(player&&actor!==player&&Math.hypot(x-player.pos.x,z-player.pos.z)<r+.28)return true;for(const b of bots){if(b.dead||b===actor)continue;if(Math.hypot(x-b.group.position.x,z-b.group.position.z)<r+.34)return true}}return false}
function moveEntity(pos,dx,dz,r,actor){const nx=pos.x+dx,nz=pos.z+dz;if(!blocked(nx,pos.z,r,actor))pos.x=nx;if(!blocked(pos.x,nz,r,actor))pos.z=nz;}
function canSee(a,b){const dir=new THREE.Vector3(b.x-a.x,b.y-a.y,b.z-a.z);const length=dir.length();dir.normalize();raycaster.set(a,dir);raycaster.far=length;const hits=raycaster.intersectObjects(scene.children.filter(o=>o.isMesh&&colliders.length),false);return !hits.some(h=>h.distance<length-.25&&h.object!==a.object)}
function wallVisible(a,b){const dir=b.clone().sub(a),len=dir.length();if(len<.01)return true;dir.normalize();const walls=scene.children.filter(o=>o.isMesh&&o.visible&&o.userData.solid!==false&&!o.userData.botPart);for(const h of raycaster.intersectObjects(walls,false)){if(h.distance>len-.25)break;if(h.distance>.05)return false}return true}
function getBotAim(bot){return new THREE.Vector3(bot.group.position.x,1.35,bot.group.position.z)}
function pathTo(from,to){const step=2,lo=-WORLD_HALF,cols=WORLD_HALF+1,key=(x,z)=>`${x},${z}`,cell=p=>Math.max(0,Math.min(cols-1,Math.round((p-lo)/step)));const sx=cell(from.x),sz=cell(from.z),tx=cell(to.x),tz=cell(to.z),q=[[sx,sz]],came=new Map([[key(sx,sz),null]]);let found=null;for(let qi=0;qi<q.length&&qi<12000;qi++){const [x,z]=q[qi];if(Math.abs(x-tx)+Math.abs(z-tz)<=1){found=key(x,z);break}for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const nx=x+dx,nz=z+dz,k=key(nx,nz);if(nx<0||nz<0||nx>=cols||nz>=cols||came.has(k))continue;const wx=lo+nx*step,wz=lo+nz*step;if(blocked(wx,wz,.5,null,false))continue;came.set(k,key(x,z));q.push([nx,nz])}}if(!found)return [];const path=[];let cur=found;while(cur){const [x,z]=cur.split(',').map(Number);path.push(new THREE.Vector3(lo+x*step,0,lo+z*step));cur=came.get(cur)}path.reverse();return path.slice(1)}
function chooseTarget(bot){let best=null,bestD=Infinity;const candidates=[];if(bot.team!==match.side&&player.health>0)candidates.push({kind:'player',pos:player.pos,obj:player});for(const b of bots)if(b!==bot&&!b.dead&&b.team!==bot.team)candidates.push({kind:'bot',pos:b.group.position,obj:b});for(const t of candidates){const d=distance2(bot.group.position,t.pos);const cfg=difficulty[match.difficulty];const range=cfg.range*((keys.KeyC||keys.ShiftLeft||keys.ShiftRight)&&t.kind==='player'?.5:1);if(d>range*range)continue;const eye=getBotAim(bot),target=t.kind==='player'?new THREE.Vector3(t.pos.x,t.pos.y-.2,t.pos.z):getBotAim(t.obj);if(d<bestD&&wallVisible(eye,target)){best=t;bestD=d}}return best;}
function botMove(bot,dt,target){const p=bot.group.position,cfg=difficulty[match.difficulty];let goal=target?.pos||null;
if(isBombMode()&&match.bomb===null){const z=maps[match.map].zone;if(bot.team==='red')goal=new THREE.Vector3(z[0],0,z[1]);else if(!goal)goal=new THREE.Vector3(z[0]+(bot.index%2?3:-3),0,z[1]+(bot.index%3?3:-3));}
if(isBombMode()&&match.bomb&&bot.team==='blue'&&!goal){const bp=match.bomb.position;if(distance2(p,bp)<400)goal=bp}
let dest=goal;if(goal&&bot.routeAt<elapsed){bot.route=pathTo(p,goal);bot.routeAt=elapsed+1.2+Math.random()*.5}if(goal&&bot.route.length){while(bot.route.length&&distance2(p,bot.route[0])<1)bot.route.shift();dest=bot.route[0]||goal}if(!dest){bot.state='patrol';dest=new THREE.Vector3(Math.sin(elapsed*.27+bot.seed)*14,0,Math.cos(elapsed*.21+bot.seed)*14)}
let dx=dest.x-p.x,dz=dest.z-p.z;const len=Math.hypot(dx,dz)||1;const close=target&&distance2(p,target.pos)<180;bot.state=target&&close?'engage':goal?'seek':'patrol';if(bot.state==='engage'){// Strafe around contact while keeping distance and cover.
const desired=distance2(p,target.pos)<36? -1:1;const side=((bot.index%2)?1:-1);const sway=Math.sin(elapsed*1.5+bot.seed)*.35;dx=(target.pos.x-p.x)*desired*.35+(target.pos.z-p.z)*side*.34+sway;dz=(target.pos.z-p.z)*desired*.35-(target.pos.x-p.x)*side*.34;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;}else{dx/=len;dz/=len}
const speed=bot.state==='engage'?cfg.speed*.52:cfg.speed;const old=p.clone();moveEntity(p,dx*speed*dt,dz*speed*dt,.36,bot);if(Math.abs(p.x-old.x)+Math.abs(p.z-old.z)<.001){bot.routeAt=0;bot.state='cover'}const facing=target?target.pos:new THREE.Vector3(dest.x,0,dest.z);bot.group.rotation.y=Math.atan2(facing.x-p.x,facing.z-p.z);bot.legs.forEach((l,i)=>l.rotation.x=Math.sin(elapsed*9+bot.seed+i*Math.PI)*Math.min(1,speed*.25));
if(bot.target&&elapsed>=bot.nextShot&&bot.target===target&&target&&close&&elapsed>=bot.reaction){const from=getBotAim(bot),to=target.kind==='player'?new THREE.Vector3(player.pos.x,1.35,player.pos.z):getBotAim(target.obj);if(wallVisible(from,to)){bot.state='engage';bot.firing=true;bot.firingUntil=elapsed+.12;bot.nextShot=elapsed+Math.max(cfg.rate*.8,(bot.weapon?.rate||.4)*1.6)+Math.random()*.18;bot.ammo--;if(bot.muzzle){bot.muzzle.visible=true;bot.muzzleUntil=elapsed+.07}{const bw=bot.weapon||{};playSound(bw.sound||'./assets/audio/rifle_shot.mp3',true,(bw.soundRate||1)*(.94+Math.random()*.12),(bw.soundVolume||1)*.42)}spawnTracer(new THREE.Vector3(from.x,from.y,from.z),to.clone().add(new THREE.Vector3((Math.random()-.5)*.5,(Math.random()-.5)*.25,(Math.random()-.5)*.5)));const dist=from.distanceTo(to),spread=(1-cfg.accuracy)*.11+dist*.0022;if(Math.random()>cfg.accuracy||Math.random()<spread*1.7){const bdmg=(bot.weapon?.damage||26)*.42+Math.random()*6;if(target.kind==='player'&&dist<cfg.range+3){const hpBefore=player.health;damagePlayer(bdmg);if(hpBefore>0&&player.health<=0)pushKill(bot.name,'ВЫ',bot.weapon?.name||'—',{})}else if(target.kind==='bot'){target.obj.hp-=bdmg;if(target.obj.hp<=0)killBot(target.obj,bot,{weapon:bot.weapon?.name,force:Math.random()<.25?1.05:.5,dir:new THREE.Vector3(target.obj.group.position.x-from.x,0,target.obj.group.position.z-from.z)})}}if(bot.ammo<=0){bot.state='reload';bot.ammo=24;bot.nextShot=elapsed+1.3}}}
}
function meleeAttack(cfg,hammered){const now=elapsed;if(now-player.lastShot<cfg.rate)return;player.lastShot=now;player.triggerConsumed=true;actionType='melee';actionProgress=now;playSound(sounds.knifeSwoosh,false,1.03,.85);if(weaponDecor)weaponDecor.fire=.12;setTimeout(()=>{if(state!=='playing'||!player)return;const dir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion),origin=camera.position.clone();let best=null,bestD=cfg.range;for(const b of bots){if(b.dead||b.team===match.side)continue;const p=b.group.position,d=Math.hypot(p.x-origin.x,p.z-origin.z);if(d>bestD)continue;const to=new THREE.Vector3(p.x-origin.x,1.15-origin.y,p.z-origin.z).normalize();if(to.dot(dir)<.55)continue;best=b;bestD=d}if(best){best.hp-=cfg.damage;playSound(sounds.hit,true,1.05,.9);if(best.hp<=0)killBot(best,player,{weapon:'Knife',dir:dir.clone(),force:.95})}},150)}
function fireWeapon(hammered){if(state!=='playing'||!player||player.health<=0||player.reloading)return;const i=player.slot,cfg=equippedWeapon(i),now=elapsed,wasAimed=aim,wasAirborne=player.pos.y>1.78;if(cfg.knife){meleeAttack(cfg,hammered);return}/* pistols can be held for automatic fire, with a deliberate gap between shots */
if(!cfg.automatic&&player.triggerConsumed&&!hammered){
  /* every pistol holds-to-fire like the CZ75-Auto (much easier on mobile) */
  const pistol=(cfg.hud==='PISTOL');
  if(!pistol)return;
  if(now-(player.autoNext||0)<0)return;
  if(now-player.lastShot<0.37)return;
  player.triggerConsumed=false;
}
if(now-player.lastShot<cfg.rate)return;if(cfg.id==='pist_revolver'&&!hammered&&!player.fanFire){if(!player.pendingShot){player.pendingShot=now+.32;player.triggerConsumed=true}return}player.pendingShot=0;if(player.ammo[i]<=0){toast('ПУСТО · R ПЕРЕЗАРЯДКА');playSound(sounds.empty,true);return}player.lastShot=now;if(!cfg.automatic)player.triggerConsumed=true;player.ammo[i]--;if(weaponDecor){weaponDecor.fire=.11;weaponDecor.flash.visible=true;if(weaponDecor.guns)weaponDecor.flash.position.x=cfg.offset[0]*(player.dualSide?1:-1);flashTimer=now+.055;playWeaponClip('fire')}playSound(cfg.sound,false,cfg.soundRate||1,cfg.soundVolume||1);if(actionType==='inspect')actionType='';const revPrecise=cfg.id==='pist_revolver'&&!player.fanFire;addKick(cfg,revPrecise?.3:1);const shotNo=(player.sprayIndex||0)+1;if(shotNo<=5){const pk=kickFor(cfg);recoil=Math.min(.5,recoil+pk.cam*(revPrecise?.25:(aim?.55:1))*(1.15-shotNo*.07));lookYaw+=((Math.random()-.5)*pk.yaw*(revPrecise?.3:1))}if(cfg.id==='snip_awp'||cfg.id==='snip_ssg08'){if(cfg.id==='snip_awp'&&aim)setAim(false);player.reloading=true;player.reloadAt=now+(cfg.id==='snip_awp'?cfg.reload:.62);actionType='reload';actionProgress=now;playWeaponClip('reload')}if(cfg.hud==='SHOTGUN'&&cfg.id!=='shot_xm1014'){player.shellReload=true;player.reloading=true;player.reloadAt=now+Math.max(.48,cfg.reload*.42);actionType='reload';actionProgress=now;playWeaponClip('reload')}if(cfg.id==='pist_elite'){player.dualSide=!(player.dualSide||false);if(weaponDecor?.guns){const g=weaponDecor.guns.find(x=>x.side===(player.dualSide?1:-1));if(g)g.kick=1}}player.sprayIndex=(player.sprayIndex||0)+1;const aimDir=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);if(!aim)applySpread(aimDir,cfg);updateCrosshairSpread(cfg);const pellets=cfg.pellets||1;
for(let p=0;p<pellets;p++){const dir=aimDir.clone();if(cfg.pellets)dir.add(new THREE.Vector3((Math.random()-.5)*cfg.spread*2,(Math.random()-.5)*cfg.spread*2,0)).normalize();raycaster.set(camera.position,dir);raycaster.far=cfg.range;raycaster.near=0;const targetObjects=[];const _vp=new THREE.Vector3();for(const b of bots)if(!b.dead&&b.team!==match.side){b.group.updateMatrixWorld(true);b.group.traverse(o=>{if(o.isMesh)o.updateMatrixWorld(true)});if(!b.hitProxy){const g=new THREE.CapsuleGeometry(.42,1.05,4,8);const mm=new THREE.MeshBasicMaterial({visible:false});b.hitProxy=new THREE.Mesh(g,mm);b.hitProxy.position.y=.92;b.hitProxy.userData.bot=b;b.group.add(b.hitProxy);}b.hitProxy.updateMatrixWorld(true);const _d=b.hitProxy.getWorldPosition(_vp).distanceTo(camera.position);if(_d<.9){_vp.sub(camera.position).normalize();b.hitProxy.position.addScaledVector(_vp,-(_d-.9));b.hitProxy.updateMatrixWorld(true)}
 targetObjects.push(b.hitProxy)}const botHits=raycaster.intersectObjects(targetObjects,false);const wallHits=raycaster.intersectObjects(scene.children.filter(o=>o.isMesh&&o.visible&&o.userData.solid!==false&&colliders.length),false);const hits=[...botHits,...wallHits].sort((a,b)=>a.distance-b.distance);const h=hits.find(x=>x.distance>1.2&&!(x.object.userData&&x.object.userData.bot&&x.object.userData.bot.dead))||null;const tracerEnd=h?h.point.clone():camera.position.clone().addScaledVector(dir,cfg.range);spawnTracer(camera.position.clone().addScaledVector(dir,.32),tracerEnd);if(!h)continue;const bot=h.object.userData.bot||bots.find(b=>b.team!==match.side&&!b.dead&&(b.hitMeshes||[]).includes(h.object));if(bot){const headshot=h.point.y-bot.group.position.y>1.44;bot.hp-=cfg.damage/(cfg.pellets||1);playSound(sounds.hit,true);if(bot.hp<=0)killBot(bot,player,{hs:headshot,ns:cfg.hud==='SNIPER'&&!wasAimed,air:wasAirborne,weapon:cfg.name,dir:aimDir.clone(),force:headshot?1.2:(cfg.hud==='PISTOL'?.45:cfg.hud==='SNIPER'?1:cfg.hud==='SHOTGUN'?.85:.7)})}else{addBulletHole(h);playSound(sounds.hitWall,true)}}
updateHud();if(player.ammo[i]===0)toast('МАГАЗИН ПУСТ · R');}
function startRagdoll(bot,meta={}){const d=meta.dir?new THREE.Vector3(meta.dir.x,0,meta.dir.z):new THREE.Vector3(0,0,-1);if(d.lengthSq()<1e-6)d.set(0,0,-1);else d.normalize();
const fw=new THREE.Vector3(Math.sin(bot.group.rotation.y),0,Math.cos(bot.group.rotation.y));bot.ragdoll={start:elapsed,dur:.5+(meta.force||.6)*.45,dir:d,force:meta.force??.6,origin:bot.group.position.clone(),side:(Math.random()-.5)*.8,sign:d.dot(fw)>0?1:-1};
bot.group.rotation.order='YXZ';bot.group.visible=true;if(bot.tag)bot.tag.sprite.visible=false;
if(bot.muzzle)bot.muzzle.visible=false}
function animateRagdoll(bot,dt){const r=bot.ragdoll,raw=THREE.MathUtils.clamp((elapsed-r.start)/r.dur,0,1),hard=r.force>.9;
if(r.vy===undefined){r.vy=hard?2.7:.9;r.vx=r.dir.x*r.force*3.4;r.vz=r.dir.z*r.force*3.4;r.spin=(Math.random()-.5)*2;r.rot=0;r.rotV=0}
r.vy-=17*dt;bot.group.position.y=Math.max(.05,bot.group.position.y+r.vy*dt);
if(bot.group.position.y<=.051&&r.vy<0)r.vy=Math.abs(r.vy)>.9?-r.vy*.3:0;
const damp=Math.pow(.08,dt);r.vx*=damp;r.vz*=damp;
bot.group.position.x=THREE.MathUtils.clamp(bot.group.position.x+r.vx*dt,-WORLD_HALF+2,WORLD_HALF-2);
bot.group.position.z=THREE.MathUtils.clamp(bot.group.position.z+r.vz*dt,-WORLD_HALF+2,WORLD_HALF-2);
const target=(r.sign||-1)*(hard?1.6:1.32);
r.rotV+=((target-r.rot)*55-r.rotV*9)*dt;r.rot+=r.rotV*dt;bot.group.rotation.x=r.rot;
bot.group.rotation.z=r.side*Math.min(1,raw*3)*.85;
bot.group.rotation.y+=r.spin*dt*Math.exp(-raw*2.6);
if(bot.legs)for(let i=0;i<bot.legs.length;i++)bot.legs[i].rotation.x=(i?-.35:.35)*Math.exp(-raw*2.6)*.9}
function killBot(bot,killer,meta={}){if(bot.dead)return;bot.dead=true;bot.hp=0;startRagdoll(bot,meta);bot.respawnAt=elapsed+4.5;{const foes=bots.filter(b=>!b.dead&&b.team!==match.side).length;if(foes===2)playVoice(VOICE.two,.7);else if(foes===1)playVoice(VOICE.one,.7)}if(killer===player){player.kills++;awardKill(killer);const _st=ensureStats();_st.totalKills++;if(meta.hs)_st.headshots++;if(meta.air)_st.airKills++;if(meta.ns)_st.noscopeKills++;_st.currentStreak=(_st.currentStreak||0)+1;if(_st.currentStreak>_st.bestStreak)_st.bestStreak=_st.currentStreak;const _wid=equippedWeapon()?.id;if(_wid)_st.weapon[_wid]=(_st.weapon[_wid]||0)+1;save();checkAchievements();pushKill('ВЫ',bot.name,meta.weapon||equippedWeapon().name,{mine:true,hs:!!meta.hs,ns:!!meta.ns,air:!!meta.air})}else if(killer&&killer.name){pushKill(killer.name,bot.name,meta.weapon||killer.weapon?.name||'—',{hs:!!meta.hs})}if(match.mode==='arms'&&killer===player){player.armsIndex=(player.armsIndex??0)+1;if(player.armsIndex>=weapons.length){endMatch(match.side);return}const next=weapons[player.armsIndex];player.loadout[player.slot]=next.id;player.ammo[player.slot]=next.mag;player.reserve[player.slot]=next.reserve;createWeaponView();showMessage(next.name,'Оружие улучшено',900)}else if(match.mode==='tdm'||match.mode==='dm')score(killer===player?match.side:killer.team);if(isBombMode()&&match.bomb&&bots.filter(b=>b.team!==match.side&&!b.dead).length===0&&bot.team!==match.side){winRound(match.side,'ПРОТИВНИКИ УСТРАНЕНЫ')}updateHud();}
function opposing(t){return t==='blue'?'red':'blue'}function score(team){if(team==='blue')match.blue++;else match.red++;if((match.mode==='tdm'||match.mode==='dm'||match.mode==='arms')&&((team==='blue'?match.blue:match.red)>=match.target)){endMatch(team);return}}
function damagePlayer(amount){if(state!=='playing'||player.health<=0)return;const absorbed=Math.min(player.armor,amount*.45);player.armor-=absorbed;player.health=Math.max(0,player.health-(amount-absorbed));$('#health').textContent=Math.ceil(player.health);$('#armor').textContent=Math.ceil(player.armor);$('#health-bar').style.width=player.health+'%';if(player.health<=0){setAim(false);player.deaths++;{const _st=ensureStats();_st.deaths++;_st.currentStreak=0;save()};if(match.mode==='tdm'||match.mode==='dm'||match.mode==='arms'){showMessage('УСТРАНЁН','Возрождение через 3 секунды',1800);respawnTimer=setTimeout(()=>{if(state==='playing')respawnPlayer()},3000)}else{if(isBombMode())winRound(opposing(match.side),'ОТРЯД УСТРАНЁН')}}}
function respawnPlayer(){const m=maps[match.map],spawn=match.side==='blue'?m.spawnA[0]:m.spawnB[0];player.health=100;player.armor=50;player.pos.set(spawn[0]+(Math.random()-.5)*3,1.65,spawn[1]+(Math.random()-.5)*3);player.velY=0;camera.position.copy(player.pos);updateHud();showMessage('ВОЗРОЖДЕНИЕ','',950)}
function reload(){if(state!=='playing'||!player||player.health<=0||player.reloading||actionType==='inspect')return;const i=player.slot,cfg=equippedWeapon(i);if(cfg.knife)return;if(player.ammo[i]>=cfg.mag||player.reserve[i]<=0){toast(player.reserve[i]<=0?'НЕТ ЗАПАСА':'МАГАЗИН ПОЛОН');return}player.reloading=true;player.reloadAt=elapsed+cfg.reload;actionType='reload';actionProgress=elapsed;playWeaponClip('reload');playSound(cfg.reloadSound||sounds.reload,true);toast('ПЕРЕЗАРЯДКА')}
function addBulletHole(hit){if(!hit?.object?.isMesh||!hit.face)return;const target=hit.object;target.updateWorldMatrix(true,false);const normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(target.matrixWorld)).normalize();const worldPosition=hit.point.clone().addScaledVector(normal,.003);const worldRotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),normal).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.random()*Math.PI*2));const decal=new THREE.Mesh(new THREE.PlaneGeometry(.34,.191),new THREE.MeshBasicMaterial({map:bulletHoleTexture,transparent:true,alphaTest:.015,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide,toneMapped:false}));decal.position.copy(target.worldToLocal(worldPosition));decal.quaternion.copy(target.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(worldRotation));decal.userData.bulletDecal=true;decal.renderOrder=2;target.add(decal);bulletDecals.push(decal);if(bulletDecals.length>120){const oldest=bulletDecals.shift();oldest.parent?.remove(oldest);oldest.geometry.dispose();oldest.material.dispose()}}
const inspectView={yaw:0,pitch:0,drag:false,x:0,y:0,lastDrag:0,idleSpin:0};
function inspectDragStart(e){
  if(actionType!=='inspect')return;
  inspectView.drag=true;inspectView.x=e.clientX;inspectView.y=e.clientY;
  inspectView.lastDrag=performance.now();
}
function inspectDragMove(e){
  if(!inspectView.drag||actionType!=='inspect')return;
  const dx=(e.clientX-inspectView.x),dy=(e.clientY-inspectView.y);
  inspectView.x=e.clientX;inspectView.y=e.clientY;
  inspectView.lastDrag=performance.now();inspectView.idleSpin=0;
  inspectView.yaw=THREE.MathUtils.clamp(inspectView.yaw+dx*.010,-2.4,2.4);
  inspectView.pitch=THREE.MathUtils.clamp(inspectView.pitch+dy*.008,-1.0,1.0);
}
function inspectDragEnd(){inspectView.drag=false}
function bindInspectDrag(){
  if(window.__inspDragBound)return;window.__inspDragBound=1;
  const cv=document.getElementById('game')||document.body;
  document.addEventListener('pointerdown',e=>{if(state==='playing')inspectDragStart(e)});
  document.addEventListener('pointermove',e=>{if(state==='playing')inspectDragMove(e)});
  document.addEventListener('pointerup',inspectDragEnd);
  document.addEventListener('pointercancel',inspectDragEnd);
}
function inspectWeapon(){
  if(state!=='playing'||player.reloading||actionType==='inspect')return;
  const c=equippedWeapon();
  /* the inspect transform is applied to a throwaway wrapper, so the gun always
     ends up framed in front of the camera instead of leaving the screen */
  inspectView.yaw=0;inspectView.pitch=0;inspectView.idleSpin=0;inspectView.lastDrag=0;
  actionType='inspect';actionProgress=elapsed;player.inspectDuration=inspectProfile(c).dur;
  playWeaponClip('inspect');
}
function setAim(on){const w=equippedWeapon();aim=!!on&&(['SNIPER'].includes(w.hud)||['rif_aug','rif_sg556'].includes(w.id));if(player)player.aim=aim;camera.fov=aim?24:76;camera.updateProjectionMatrix();$('#scope-overlay')?.classList.toggle('active',aim);if($('#scope-overlay'))$('#scope-overlay').dataset.weapon=w.id;$('#scope-overlay')?.classList.toggle('optic-scope',['rif_aug','rif_sg556'].includes(w.id));$('#crosshair').classList.toggle('hidden',aim);if(weaponView){weaponView.visible=!aim;if(!aim)weaponView.position.set(0,0,0)}}
function switchWeapon(slot){if(aim)setAim(false);if(state!=='playing'||slot<0||slot>5||slot===player.slot)return;player.reloading=false;player.pendingShot=0;player.fanFire=false;actionType='draw';actionProgress=elapsed;player.slot=slot;createWeaponView();updateHud();}
function completeReload(){const i=player.slot,cfg=equippedWeapon(i);if(player.shellReload){player.shellReload=false;if(player.reserve[i]>0&&player.ammo[i]<cfg.mag){player.ammo[i]++;player.reserve[i]--}player.reloading=false;actionType='';updateHud();return}const need=cfg.mag-player.ammo[i],take=Math.min(need,player.reserve[i]);player.ammo[i]+=take;player.reserve[i]-=take;player.reloading=false;actionType='';toast('ГОТОВО')}
const ease=t=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t)};
function animateWeapon(dt){if(!weaponView||!player)return;const cfg=equippedWeapon(),crouchPose=(keys.ShiftLeft||keys.ShiftRight)&&moveBlend>.12,step=elapsed*(cfg.hud==='PISTOL'?9:7),amp=cfg.hud==='SNIPER'?.012:.022;let x=aim?-.2:0.08,y=aim?.1:-0.04,z=aim?-.04:0.25,rx=0,ry=0,rz=0;
  x+=Math.sin(step*.5)*amp*moveBlend;y+=Math.abs(Math.sin(step))*.018*moveBlend;rz+=Math.sin(step*.5)*.028*moveBlend;
  if(crouchPose){y-=.07;z+=.03;rx=-.1;rz+=.08}if(player.pos.y>1.72){y-=.045;z+=.035;rx-=.035}
  if(actionType==='melee'){const t=THREE.MathUtils.clamp((elapsed-actionProgress)/.34,0,1),s=Math.sin(t*Math.PI);x-=.05*s;z-=.12*s;ry+=.4*s;rz+=.95*s;rx-=.28*s;if(t>=1)actionType=''}
  if(actionType==='draw'){const deagle=cfg.id==='pist_deagle',dur=deagle?.66:.34,t=THREE.MathUtils.clamp((elapsed-actionProgress)/dur,0,1),v=1-ease(t);y-=.23*v;z+=.18*v;rz+=.48*v;if(deagle){const sp=ease(t);ry+=Math.PI*2*sp;rz+=Math.sin(t*Math.PI)*.55;rx-=.3*Math.sin(t*Math.PI);y-=.05*Math.sin(t*Math.PI)}if(t>=1)actionType=''}
  if(actionType==='reload'){/* reload raises the gun into frame and tilts it — never drops it */
   const t=THREE.MathUtils.clamp((elapsed-actionProgress)/cfg.reload,0,1),
     lift=t<.16?ease(t/.16):t>.84?1-ease((t-.84)/.16):1,
     roll=cfg.hud==='PISTOL'?.34:cfg.hud==='SNIPER'?.2:cfg.hud==='SHOTGUN'?.4:.3;
   /* move the gun left and tilt it, so the magazine side faces the camera */
   y+=.20*lift; z+=.05*lift; x-=.22*lift; rz+=roll*lift; rx+=.16*lift; ry-=.10*lift;
   if(cfg.hud==='RIFLE'){const bolt=t>.7&&t<.92?Math.sin((t-.7)/.22*Math.PI):0;rx+=bolt*.15;y+=bolt*.03}
   else if(cfg.hud==='SHOTGUN'){rx+=.1*lift}}
  if(actionType==='inspect'){
   /* The item is lifted out of the hands and framed in front of the camera:
      its own held transform is cancelled, then it is placed centre-screen and
      spun about its own centre, so nothing ever leaves the view. */
   const P=inspectProfile(cfg),dur=player.inspectDuration||P.dur;
   const t=THREE.MathUtils.clamp((elapsed-actionProgress)/dur,0,1);
   const kn=cfg.knifeId||'';
   const intro=ease(Math.min(1,t/.12)),outro=1-ease(Math.min(1,Math.max(0,(t-.88)/.12)));
   const hold=Math.min(intro,outro);
   /* cancel the held pose (this is what used to push the model off-screen) */
   x=0; y=0; z=0; rx=0; ry=0; rz=0;
   /* drag, then the 3 s idle auto-spin */
   const idleFor=performance.now()-(inspectView.lastDrag||0);
   if(!inspectView.drag&&idleFor>3000){
     inspectView.idleSpin+=.0055;
     const k=Math.min(1,(idleFor-3000)/900);
     inspectView.yaw+=-inspectView.yaw*.06*k;
     inspectView.pitch+=-inspectView.pitch*.06*k;
   }else if(inspectView.drag)inspectView.idleSpin=0;
   let spinY=inspectView.yaw+inspectView.idleSpin, spinX=inspectView.pitch, spinZ=0;
   if(kn==='melee_karambit'){
     /* blade orbits the finger ring: full turn + wrist roll */
     const a=t*Math.PI*2;
     spinY+=Math.PI*2*t; spinZ+=Math.sin(a)*.85; spinX+=Math.cos(a)*.35;
   }else if(kn==='melee_butterfly'){
     /* three tricks: open-flip, finger twirl, close-flip */
     const ph=Math.min(1,t/.94),seg=Math.floor(ph*3),loc=(ph*3)%1,e=ease(loc);
     if(seg===0){spinZ-=.30*e;spinX+=Math.PI*.18*e;spinY+=Math.PI*.30*e}
     else if(seg===1){spinY+=Math.PI*.30+Math.PI*2*e;spinZ+=Math.sin(loc*Math.PI)*.45;spinX-=Math.sin(loc*Math.PI)*.22}
     else{spinY+=Math.PI*.30+Math.PI*2+Math.PI*.3*(1-e);spinZ+=Math.sin(loc*Math.PI)*.2}
   }else{
     /* knives and guns: one slow turn, guns stand upright */
     spinY+=P.spin[1]*t; spinZ+=P.roll*.55*Math.sin(t*Math.PI);
   }
   /* centre-screen framing, pulled back so the whole item stays in view */
   const big=(cfg.hud==='SNIPER'||cfg.hud==='HEAVY');
   y+=.02+.04*hold;
   z-=(big?.40:.34)+(1-hold)*.06;
   x-=.02;
   ry+=spinY*hold; rx+=spinX*hold; rz+=spinZ*hold;
   if(t>=1){actionType='';inspectView.yaw=0;inspectView.pitch=0;inspectView.idleSpin=0}
  }
if(weaponDecor?.fire>0){z-=.035*(weaponDecor.fire/.11);weaponDecor.fire=Math.max(0,weaponDecor.fire-dt)}
if(weaponDecor?.hands){const H=weaponDecor.hands,L=H.left,R=H.right;L.position.copy(L.userData.base);R.position.copy(R.userData.base);L.rotation.copy(L.userData.rot);R.rotation.copy(R.userData.rot);
const hb=Math.sin(elapsed*7)*.006*moveBlend;L.position.y+=hb;R.position.y+=hb;
if(actionType==='reload'){const ht=THREE.MathUtils.clamp((elapsed-actionProgress)/Math.max(.3,cfg.reload),0,1),cl=cfg.hud==='PISTOL'?'pistol':cfg.hud==='SMG'?'smg':cfg.hud==='SHOTGUN'?'shotgun':'rifle';
 if(cl==='pistol'){const pull=ht<.2?0:ht<.44?ease((ht-.2)/.24):ht<.54?1-ease((ht-.44)/.1):0;L.position.z+=pull*.13;L.position.y-=pull*.015;const mag=ht>.6&&ht<.86?Math.sin((ht-.6)/.26*Math.PI):0;L.position.y-=mag*.06}
 else if(cl==='smg'){const out=ht<.34?ease(ht/.34):ht<.56?1:1-ease((ht-.56)/.44);L.position.y-=out*.12;L.position.z+=out*.03;R.position.z+=Math.sin(Math.min(1,ht)*Math.PI)*.02}
 else if(cl==='shotgun'){const pump=ht<.18?ease(ht/.18):ht<.48?1:1-ease((ht-.48)/.3);L.position.y-=pump*.15;L.position.z+=pump*.17;L.rotation.x-=pump*.45;const shell=ht>.6&&ht<.86?Math.sin((ht-.6)/.26*Math.PI):0;if(shell){L.position.y+=shell*.03;L.position.z-=shell*.05;L.rotation.x+=shell*.25;R.position.y-=shell*.01}}
 else{const grab=ht<.22?ease(ht/.22):ht<.5?1:1-ease((ht-.5)/.2);L.position.y-=grab*.13;L.position.z+=grab*.05;L.position.x+=grab*.03;L.rotation.x-=grab*.35;const swap=ht>.34&&ht<.66?Math.sin((ht-.34)/.32*Math.PI):0;L.position.y-=swap*.07;const rack=ht>.74&&ht<.94?Math.sin((ht-.74)/.2*Math.PI):0;if(rack){R.position.z+=rack*.075;R.position.y+=rack*.006;R.rotation.x-=rack*.28}}}}
const kk=kickFor(cfg),kd=Math.exp(-dt*kk.recover);vmKick.up*=kd;vmKick.back*=kd;vmKick.side*=kd;rx+=THREE.MathUtils.degToRad(vmKick.up);z+=vmKick.back*.9;/* no lateral sway on recoil */
if(player?.pendingShot){const hp=THREE.MathUtils.clamp(1-(player.pendingShot-elapsed)/.32,0,1),w=Math.sin(hp*Math.PI);rx-=THREE.MathUtils.degToRad(6)*w;rz-=THREE.MathUtils.degToRad(11)*w;y-=.012*w}
/* Arms placement is done once in attachRealArms(). The rig is a plain child of
   the viewmodel group, so it inherits the gun's animation with no extra maths.
   It is hidden only while an item is being inspected. */
if(weaponDecor&&weaponDecor.hands&&weaponDecor.hands.root){
  weaponDecor.hands.root.visible=(actionType!=='inspect');
}
animateRealArms(dt,cfg);
if(weaponDecor?.guns&&actionType!=='draw'){
  for(const g of weaponDecor.guns){
    const gk=g.kick||0;
    /* kick: up + toward the player + a ~20 deg tilt, then back. NO side sway. */
    g.mount.rotation.x=g.base+gk*THREE.MathUtils.degToRad(20);
    g.mount.position.z=g.baseZ+gk*.075;
    g.mount.position.y=(g.baseY||0)+gk*.03;
    g.mount.position.x=(g.baseX||0);
    g.mount.rotation.z=(g.baseRZ||0);
    g.kick=Math.max(0,gk-dt*6.5);
  }
}
if(weaponDecor?.mag){const mg=weaponDecor.mag,mt=THREE.MathUtils.clamp((elapsed-actionProgress)/Math.max(.3,cfg.reload),0,1),on=actionType==='reload'&&cfg.hud!=='SHOTGUN'&&mt<.74;mg.visible=on;if(on){const out=mt<.34?ease(mt/.34):mt<.5?1:1-ease((mt-.5)/.24);mg.position.y=cfg.offset[1]-.145-out*.13;mg.rotation.z=out*.22}}
if(weaponDecor?.fireWrap){const w=weaponDecor.fireWrap;w.tex.offset.x+=dt*.45;w.ring.material.opacity=.78+Math.sin(elapsed*11)*.16}
updateCrosshairSpread(cfg);weaponView.position.set(x,y,z);weaponView.rotation.set(rx,ry,rz);drawAim();if(weaponDecor){weaponDecor.mixer?.update(dt);if(weaponDecor.flash&&elapsed>flashTimer)weaponDecor.flash.visible=false}
}
function interact(){if(state!=='playing'||!player||player.health<=0||!isBombMode())return;if(match.bomb){const d=Math.hypot(player.pos.x-match.bomb.position.x,player.pos.z-match.bomb.position.z);if(match.side==='blue'&&d<2.5){actionType='defuse';actionProgress=elapsed+(player.defuseKit?4:7);toast(player.defuseKit?'ОБЕЗВРЕЖИВАНИЕ · 4 СЕК':'ОБЕЗВРЕЖИВАНИЕ · 7 СЕК');playSound(sounds.bombDefuse,true,.9,.65)}return}const site=nearestSite(player.pos),zone=siteZones(maps[match.map])[site],nearZone=Math.hypot(player.pos.x-zone[0],player.pos.z-zone[1])<2.8;if(match.side==='red'&&nearZone){match.plantSite=site;actionType='plant';actionProgress=elapsed+3;toast('УСТАНОВКА · САЙТ '+(site?'B':'A')+'…');playSound(sounds.bombPlant,true)}}
function buildBombMesh(){const g=new THREE.Group();
const body=new THREE.Mesh(new THREE.BoxGeometry(.42,.24,.28),new THREE.MeshStandardMaterial({color:0x24211f,roughness:.72,metalness:.22}));body.castShadow=true;
const panel=new THREE.Mesh(new THREE.BoxGeometry(.22,.11,.02),new THREE.MeshStandardMaterial({color:0x3b2f28,roughness:.6}));panel.position.set(0,.015,.15);
const screen=new THREE.Mesh(new THREE.BoxGeometry(.14,.05,.014),new THREE.MeshStandardMaterial({color:0x0c1a11,emissive:0x35d46a,emissiveIntensity:.9,roughness:.3}));screen.position.set(0,.035,.162);
const leds=[];for(let i=0;i<3;i++){const led=new THREE.Mesh(new THREE.SphereGeometry(.018,8,8),new THREE.MeshStandardMaterial({color:0xff3b2f,emissive:0xff2a1e,emissiveIntensity:1}));led.position.set(-.075+i*.075,-.045,.162);leds.push(led)}
const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.32,6),new THREE.MeshStandardMaterial({color:0x5b6266,metalness:.7,roughness:.35}));antenna.position.set(.17,.23,.05);
const w1=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.22,6),new THREE.MeshStandardMaterial({color:0x8a2f22}));w1.rotation.z=Math.PI/2;w1.position.set(-.06,-.14,0);
const w2=w1.clone();w2.position.x=.08;
g.add(body,panel,screen,antenna,w1,w2);g.userData.leds=leds;g.userData.screen=screen;return g}
let explosions=[],shakeT=0;
function explodeBomb(pos){const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),new THREE.MeshBasicMaterial({color:0xffb457,transparent:true,opacity:.92,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));mesh.position.set(pos.x,.7,pos.z);scene.add(mesh);explosions.push({mesh,start:elapsed});shakeT=elapsed+.75;const el=$('#screen-flash');if(el){el.classList.add('on');setTimeout(()=>el.classList.remove('on'),420)}}
function updateExplosions(){for(let i=explosions.length-1;i>=0;i--){const e=explosions[i],tt=(elapsed-e.start)/.8;if(tt>=1){scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();explosions.splice(i,1);continue}e.mesh.scale.setScalar(1+tt*15);e.mesh.material.opacity=.92*(1-tt)}}
function plantBomb(){if(match.bomb)return;{const _st=ensureStats();_st.plants++;save()}const zone=siteZones(maps[match.map])[match.plantSite??0];const mesh=buildBombMesh();mesh.position.set(zone[0],.12,zone[1]);scene.add(mesh);bombObject=mesh;match.bomb={position:mesh.position,mesh,leds:mesh.userData.leds,screen:mesh.userData.screen};match.bombTime=35;actionType='';showMessage('ЗАРЯД УСТАНОВЛЕН','Защитите точку',1600);playVoice(VOICE.planting,.9);playVoice(VOICE.planted,.95);startTicking()}
function winRound(team,reason){if(state!=='playing'||!isBombMode()||match.roundEnd>elapsed)return;if(team===match.side){const _st=ensureStats();_st.roundsWon++;if(/ОБЕЗВРЕЖЕН/.test(reason)){_st.defuses++;if(match.side==='blue')_st.bombWins++}if(/ВЗРЫВ/.test(reason)){_st.plants++}save();checkAchievements()}if(team==='blue')match.roundsBlue++;else match.roundsRed++;match.roundEnd=elapsed+3;stopTicking();{const _bl=$('#round-blackout');if(_bl){_bl.classList.add('active');clearTimeout(winRound._bt);winRound._bt=setTimeout(()=>_bl.classList.remove('active'),1800)}}playVoice(team==='blue'?VOICE.swat:VOICE.terror,.9);if(team===match.side)setTimeout(()=>playVoice(VOICE.nice,.65),600);if(bombObject){scene.remove(bombObject);bombObject.geometry.dispose();bombObject.material.dispose();bombObject=null}match.bomb=null;if(match.roundsBlue>=3||match.roundsRed>=3){endMatch(team);return}showMessage(team===match.side?'РАУНД ВЫИГРАН':'РАУНД ПРОИГРАН',reason,1900);roundTimer=setTimeout(()=>{if(state!=='playing')return;$('#round-blackout')?.classList.remove('active');clearTimeout(winRound._bt);prefs.cash=Math.min(16000,(prefs.cash||0)+3250);save();match.round++;match.time=100;match.buyUntil=elapsed+15;match.roundEnd=0;match.bomb=null;match.bombTime=0;match.plantSite=0;actionType='';for(const b of bots){b.dead=false;b.hp=100;b.group.visible=true;b.target=null;b.plantAt=0;b.defuseAt=0;b.ragdoll=null;b.group.rotation.x=0;b.group.rotation.z=0;b.group.position.y=0;if(b.tag)b.tag.sprite.visible=true;const m=maps[match.map],sp=b.team==='blue'?m.spawnA:m.spawnB;b.group.position.set(sp[(b.index+1)%sp.length][0],0,sp[(b.index+1)%sp.length][1])}respawnPlayer();player.loadout=['pist_glock18',null,null,null,null];player.ammo=[20,0,0,0,0];player.reserve=[60,0,0,0,0];player.slot=0;player.defuseKit=false;createWeaponView();renderWallet();},3000)}
function updateObjective(dt){if(!isBombMode()){if(match.mode==='training')$('#objective').textContent='ТРЕНИРОВКА · МИШЕНИ И ПРОТИВНИКИ';else if(match.mode==='arms')$('#objective').textContent=`ARMS RACE · ${player.armsIndex+1} / ${weapons.length}`;else $('#objective').textContent=`ЦЕЛЬ: ${match.target} УСТРАНЕНИЙ`;$('#interaction-hint').textContent='';return}const zone=siteZones(maps[match.map])[nearestSite(player.pos)],siteA=siteZones(maps[match.map])[0];const near=Math.hypot(player.pos.x-zone[0],player.pos.z-zone[1])<2.8;if(match.bomb){match.bombTime-=dt;if(match.bomb&&match.bomb.leds){const on=Math.floor(elapsed*(3+(35-Math.max(0,match.bombTime))/7))%2;for(const l of match.bomb.leds)l.material.emissiveIntensity=on?1.8:.12;if(match.bomb.screen)match.bomb.screen.material.emissiveIntensity=on?1.2:.5}if(ticking)ticking.playbackRate=1;const d=Math.hypot(player.pos.x-match.bomb.position.x,player.pos.z-match.bomb.position.z);if(actionType==='defuse'&&d>2.5){actionType='';toast('ОБЕЗВРЕЖИВАНИЕ ПРЕРВАНО')}$('#interaction-hint').textContent=match.side==='blue'&&d<2.5?'[E] ОБЕЗВРЕДИТЬ':'ЗАРЯД УСТАНОВЛЕН';if(match.bombTime<=0){playVoice(VOICE.explosion,.65);explodeBomb(match.bomb.position);winRound('red','ВЗРЫВ ЗАРЯДА');}else if(actionType==='defuse'&&elapsed>=actionProgress){playVoice(VOICE.defused,.9);winRound('blue','ЗАРЯД ОБЕЗВРЕЖЕН')}else{const defuser=bots.find(b=>!b.dead&&b.team==='blue'&&distance2(b.group.position,match.bomb.position)<5);if(defuser){defuser.defuseAt=defuser.defuseAt||elapsed+7;if(elapsed>=defuser.defuseAt){playVoice(VOICE.defused,.9);winRound('blue','ЗАРЯД ОБЕЗВРЕЖЕН')}}else bots.forEach(b=>b.defuseAt=0)}}else{$('#interaction-hint').textContent=match.side==='red'&&near?`[E] УСТАНОВИТЬ · САЙТ ${nearestSite(player.pos)?'B':'A'}`:`ЗОНА ${nearestSite(player.pos)?'B':'A'} · ${near?'ДОСТУПНА':'УДЕРЖИВАЙТЕ ТОЧКУ'}`;if(actionType==='plant'&&!match.bomb){const tot=3,pt=THREE.MathUtils.clamp(1-(actionProgress-elapsed)/tot,0,1),code='13269',n=Math.max(1,Math.ceil(pt*code.length)),el=$('#plant-code');if(el){el.classList.remove('hidden');el.textContent='КОД '+code.slice(0,n).split('').join(' ')}}
if(actionType!=='plant')$('#plant-code')?.classList.add('hidden');
if(actionType==='plant'&&elapsed>=actionProgress)plantBomb();const planter=bots.find(b=>!b.dead&&b.team==='red'&&Math.hypot(b.group.position.x-siteA[0],b.group.position.z-siteA[1])<2.4);if(planter){planter.plantAt=planter.plantAt||elapsed+3;if(elapsed>=planter.plantAt){match.plantSite=0;plantBomb()}}else bots.forEach(b=>b.plantAt=0);if(match.time<=0)winRound('red','ВРЕМЯ РАУНДА ИСТЕКЛО')}
$('#objective').innerHTML=`<span class="objective-zone">${match.side==='red'?'АТАКА':'ЗАЩИТА'}</span> · РАУНД ${match.round} · ${match.bomb?`ВЗРЫВ ЧЕРЕЗ ${Math.ceil(match.bombTime)}с`:'ТОЧКА A'}`;}
/* menu + world idle animation */
const AGENT_CANDIDATES=['uploads/SWAT.glb','uploads/swat.glb','uploads/CT.glb','uploads/ct.glb','uploads/T.glb','uploads/t.glb','uploads/agent.glb','uploads/player.glb','uploads/model.glb'];
function buildRigAgent(url){
 loadModel({id:'__rig_'+url,model:url}).then(source=>{
   window.__agentDbg={loaded:true,kids:source.scene.children.length,anims:(source.animations||[]).length};
   const a=menuAgent;if(!a||!source.scene)return;
   const rig=source.scene.clone(true);
   const box=new THREE.Box3().setFromObject(rig),size=box.getSize(new THREE.Vector3());
   const h=size.y||1.8,scale=1.8/h;
   rig.scale.setScalar(scale);
   rig.position.set(0,-box.min.y*scale,0);
   const wrap=new THREE.Group();wrap.add(rig);
   a.clear();a.add(wrap);a.userData.usedRig=true;
   if(source.animations&&source.animations.length){
     const mixer=new THREE.AnimationMixer(rig);
     const idle=source.animations.find(c=>/idle|stand|breath/i.test(c.name))||source.animations[0];
     const act=mixer.clipAction(idle);act.play();
     a.userData.mixer=mixer;a.userData.idleAction=act;
   }
 }).catch(e=>{window.__agentDbg={err:String(e&&e.message||e)}});
}
function animateMenuAgent(dt){
 const a=menuAgent;if(!a)return;
 a.position.y=Math.sin(elapsed*.9)*.012;
 if(a.userData.mixer){
   a.userData.mixer.update(dt);
   const act=a.userData.idleAction;
   if(act&&!act.isRunning()){act.reset();act.play()}
   return;
 }
 if(a.userData.gun){
   const g=a.userData.gun,b=a.userData.gunBase;
   g.position.y=b.y+Math.sin(elapsed*1.3)*.006;
   g.rotation.z=Math.sin(elapsed*.7)*.02;
   g.rotation.y=Math.sin(elapsed*.45)*.06;
 }
}
function renderMinimap(){
  const canvas=$('#minimap');if(!canvas||!player||!match)return;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,cx=w/2,cy=h/2,r=w/2-5,world=WORLD_HALF,scale=(r*2)/(world*2);
  ctx.clearRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.clip();ctx.fillStyle='rgba(9,14,12,.84)';ctx.fillRect(0,0,w,h);
  const px=x=>cx+x*scale,pz=z=>cy+z*scale;
  ctx.strokeStyle='rgba(190,210,190,.12)';ctx.lineWidth=1;for(let n=-30;n<=30;n+=10){ctx.beginPath();ctx.moveTo(px(n),pz(-world));ctx.lineTo(px(n),pz(world));ctx.stroke();ctx.beginPath();ctx.moveTo(px(-world),pz(n));ctx.lineTo(px(world),pz(n));ctx.stroke()}
  const map=maps[match.map];ctx.fillStyle='rgba(156,166,151,.34)';for(const {x,z,w:bw,d:bd} of colliders){ctx.fillRect(px(x-bw/2),pz(z-bd/2),bw*scale,bd*scale)}
  for(const [i,[x,z]] of siteZones(map).entries()){ctx.beginPath();ctx.arc(px(x),pz(z),6,0,Math.PI*2);ctx.strokeStyle=i?'#78c7ef':'#ebc15d';ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle=i?'#78c7ef':'#ebc15d';ctx.font='700 12px Barlow Condensed,Arial';ctx.textAlign='center';ctx.fillText(i?'B':'A',px(x),pz(z)+4);ctx.fillStyle=i?'#78c7ef':'#ebc15d';ctx.font='bold 8px Arial';ctx.fillText(i?'B':'A',px(x)-2.5,pz(z)+2.5)}
  if(match.bomb){ctx.fillStyle='#f05b50';ctx.beginPath();ctx.arc(px(match.bomb.position.x),pz(match.bomb.position.z),3,0,Math.PI*2);ctx.fill()}
  const rot=-lookYaw,cosR=Math.cos(rot),sinR=Math.sin(rot);
  const radar=([x,z])=>{const dx=(x-player.pos.x)*scale,dz=(z-player.pos.z)*scale;return[cx+dx*cosR-dz*sinR,cy+dx*sinR+dz*cosR]};
  /* radar cone: only what the player can see ahead */
  ctx.save();ctx.translate(cx,cy);ctx.rotate(-Math.PI/2);
  const cone=ctx.createRadialGradient(0,0,4,0,0,r);
  cone.addColorStop(0,'rgba(198,240,107,.16)');cone.addColorStop(1,'rgba(198,240,107,0)');
  ctx.fillStyle=cone;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,-Math.PI/2.6,Math.PI/2.6);ctx.closePath();ctx.fill();
  ctx.restore();
  ctx.strokeStyle='rgba(198,240,107,.22)';ctx.lineWidth=1;
  for(const k of [.4,.72]){ctx.beginPath();ctx.arc(cx,cy,r*k,0,Math.PI*2);ctx.stroke()}
  for(const bot of bots){
    if(bot.dead)continue;
    const [bx,by]=radar([bot.group.position.x,bot.group.position.z]);
    const d=Math.hypot(bx-cx,by-cy);
    if(d>r)continue;
    const ally=bot.team===match.side;
    const dx=bot.group.position.x-player.pos.x,dz=bot.group.position.z-player.pos.z;
    const ang=Math.atan2(dz,dx),facing=Math.atan2(-Math.cos(lookYaw),-Math.sin(lookYaw));
    const delta=Math.abs(((ang-facing+Math.PI*3)%(Math.PI*2))-Math.PI);
    const seen=ally||delta<1.0;
    const col=ally?'#79c8ee':'#fa6256';
    if(seen){
      ctx.save();ctx.globalAlpha=.28;ctx.fillStyle=col;ctx.beginPath();ctx.arc(bx,by,7,0,Math.PI*2);ctx.fill();ctx.restore();
      ctx.fillStyle=col;ctx.beginPath();ctx.arc(bx,by,3.2,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle=col;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(px(bot.group.position.x),pz(bot.group.position.z));ctx.globalAlpha=.25;ctx.stroke();ctx.globalAlpha=1;
    }else{
      ctx.strokeStyle=col;ctx.lineWidth=1.4;ctx.globalAlpha=.55;ctx.beginPath();ctx.arc(bx,by,3.4,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
    }
  }
  ctx.save();ctx.translate(px(player.pos.x),pz(player.pos.z));ctx.rotate(-lookYaw);ctx.fillStyle='#eaf3e4';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,6);ctx.lineTo(0,3);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore();ctx.restore();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.strokeStyle='rgba(220,232,216,.55)';ctx.lineWidth=2;ctx.stroke();
}
function updateHud(){if(!player)return;if(touchDevice)syncStraceNumbers();$('#health').textContent=Math.ceil(player.health);$('#armor').textContent=Math.ceil(player.armor);$('#health-bar').style.width=player.health+'%';const w=equippedWeapon();$('#weapon-name').textContent=w.name;$('#weapon-category').textContent=w.hud+' · ST '+(prefs.statTrack[w.id]||0);$('#crosshair')?.classList.toggle('hidden',w.hud==='SNIPER'||['rif_aug','rif_sg556'].includes(w.id)||aim);$('#aim')?.classList.toggle('hidden',w.hud==='SNIPER'||['rif_aug','rif_sg556'].includes(w.id)||aim);const melee=!!w.knife;$('#ammo').textContent=melee?'—':player.ammo[player.slot];$('#reserve').textContent=melee?'':player.reserve[player.slot];$('#weapon-slot').textContent=melee?1:player.slot===0?2:player.slot===1?3:player.slot===3?4:player.slot+2;const bombMode=isBombMode();$('#blue-score').textContent=bombMode?match.roundsBlue:match?.blue||0;$('#red-score').textContent=bombMode?match.roundsRed:match?.red||0;renderMinimap();}
const AUDIO_PRELOAD=new Set();
const MUSIC=['./assets/audio/music/menu_classic.wav','./assets/audio/music/menu_club.wav','./assets/audio/music/menu_rock.wav','./assets/audio/music/menu_trap.wav','./assets/audio/music/menu_dubstep.wav'];
const VOICE_LINES=['Go, go, go!','We are brothers','Nice','I am ready','Match finding','Jump throw','One left','Two enemies','Round start','SWAT wins','Terrorist wins','Bomb planted','Bomb defused','Bomb ticking','Explosion','Bomb planting','UI click'];
const VOICE={swat:'./assets/audio/voices/swat_wins.wav',terror:'./assets/audio/voices/terrorist_wins.wav',planted:'./assets/audio/voices/bomb_activated.wav',defused:'./assets/audio/voices/bomb_defused.wav',explosion:'./assets/audio/voices/c4_explosion.wav',ticking:'./assets/audio/voices/bomb_ticking.wav',round:'./assets/audio/voices/round_start.wav',click:'./assets/audio/voices/ui_click.wav',two:'./assets/audio/voices/two_enemies.wav',one:'./assets/audio/voices/one_left.wav',go:'./assets/audio/voices/t_go_go.wav',brothers:'./assets/audio/voices/t_brothers.wav',nice:'./assets/audio/voices/man_nice.wav',finding:'./assets/audio/voices/match_finding.wav',ready:'./assets/audio/voices/im_ready.wav',planting:'./assets/audio/voices/bomb_planting.mp3'};
let menuMusic=null,musicArmed=false,ticking=null;
function preloadAudio(){for(const p of [...MUSIC,...Object.values(VOICE)]){if(AUDIO_PRELOAD.has(p))continue;AUDIO_PRELOAD.add(p);const a=new Audio(p);a.preload='auto';try{a.load()}catch{}}}
function unlockAudio(){if(audioReady)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){const ctx=new AC();audioCtx=ctx;if(ctx.state==='suspended')ctx.resume();const buf=ctx.createBuffer(1,1,22050),src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);src.start(0)}}catch{}audioReady=true;preloadAudio();const q=audioRetry.splice(0,12);for(const job of q){try{const a=new Audio(job.path);a.volume=Math.max(.01,prefs.fx*job.volume);a.playbackRate=job.rate;const p=a.play();if(p?.catch)p.catch(()=>{})}catch{}}}
function playVoice(path,vol=1){if(!path)return;playSound(path,false,1,vol)}
function musicIndex(){return Math.max(0,Math.min(MUSIC.length-1,prefs.musicTrack|0))}
function startMenuMusic(){stopMenuMusic();if(!(prefs.music>0))return;const a=new Audio(MUSIC[musicIndex()]);a.loop=true;a.preload='auto';a.volume=Math.min(1,prefs.music);menuMusic=a;const p=a.play();if(p&&p.catch)p.catch(()=>{if(musicArmed)return;musicArmed=true;const kick=()=>{document.removeEventListener('pointerdown',kick);document.removeEventListener('keydown',kick);musicArmed=false;if(state==='menu')startMenuMusic()};document.addEventListener('pointerdown',kick);document.addEventListener('keydown',kick)})}
function stopMenuMusic(){if(menuMusic){try{menuMusic.pause();menuMusic.currentTime=0}catch{}menuMusic=null}}
function setMusicVolume(){if(menuMusic)menuMusic.volume=Math.min(1,Math.max(0,prefs.music))}
function startTicking(){stopTicking();if(!(prefs.fx>0))return;const a=new Audio(VOICE.ticking);a.loop=true;a.volume=Math.max(.015,prefs.fx*.22);a.playbackRate=1;try{a.play().catch(()=>{})}catch{}ticking=a}
function stopTicking(){if(ticking){try{ticking.pause();ticking.currentTime=0}catch{}ticking=null}}

function stopRollTicks(){for(const node of rollTickNodes){try{node.stop()}catch{}}rollTickNodes=[]}
function playRollTicks(duration=7000,kind='case'){
 if(!audioCtx||audioCtx.state!=='running')return;
 stopRollTicks();const start=audioCtx.currentTime+.03,count=kind==='case'?52:42;
 for(let i=0;i<count;i++){
  const p=i/(count-1),when=start+(duration/1000)*Math.pow(p,2.1);
  const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
  osc.type='square';osc.frequency.setValueAtTime((kind==='case'?1750:1180)-p*(kind==='case'?980:560),when);
  gain.gain.setValueAtTime(.0001,when);gain.gain.exponentialRampToValueAtTime((kind==='case'?.10:.055)*(1-p*.30),when+.002);gain.gain.exponentialRampToValueAtTime(.0001,when+.045);
  osc.connect(gain).connect(audioCtx.destination);osc.start(when);osc.stop(when+.05);rollTickNodes.push(osc);
 }
}
function playSound(path,ui=false,rate=1,volume=1){if(prefs.fx<=0)return;if(!audioReady){audioRetry.push({path,rate,volume});if(audioRetry.length>24)audioRetry.shift();return}let a;if(!ui){a=new Audio(path);a.preload='auto'}else{a=fxAudio.get(path);if(!a){a=new Audio(path);a.preload='auto';fxAudio.set(path,a)}try{a.pause();a.currentTime=0}catch{}}try{a.onerror=()=>console.warn('audio failed:',path);a.playbackRate=rate;a.volume=Math.max(.01,prefs.fx*(ui?.7:1)*volume);const p=a.play();if(p?.catch)p.catch(err=>{console.warn('audio blocked:',path,err&&err.name);audioRetry.push({path,rate,volume});if(audioRetry.length>24)audioRetry.shift();if(!audioHinted){audioHinted=true;try{toast('КЛИКНИТЕ ПО ЭКРАНУ — ВКЛЮЧИТСЯ ЗВУК')}catch{}}})}catch(e){console.warn('audio error',path,e)}}
function pauseMatch(){if(state!=='playing')return;setAim(false);state='paused';document.exitPointerLock?.();$('#pause').classList.remove('hidden');$('#lock-hint').classList.add('hidden')}
function resumeMatch(){if(state!=='paused')return;state='playing';$('#pause').classList.add('hidden');if(!touchDevice)document.body.requestPointerLock?.()}
function tick(dt){if(state!=='playing'||!player||!$('#buy-menu').classList.contains('hidden'))return;elapsed+=dt;if(match.mode==='tdm'||match.mode==='dm'||match.mode==='arms'){match.time-=dt;if(match.time<=0){endMatch(match.blue===match.red?'draw':match.blue>match.red?'blue':'red');return}}else if(isBombMode()&&!match.bomb)match.time-=dt;
const forward=new THREE.Vector3(-Math.sin(lookYaw),0,-Math.cos(lookYaw)),right=new THREE.Vector3(Math.cos(lookYaw),0,-Math.sin(lookYaw));let mx=0,mz=0,forwardInput=0,sideInput=0;if(player.health>0){forwardInput=(keys.KeyW?1:0)-(keys.KeyS?1:0)-touchMove.y;sideInput=(keys.KeyD?1:0)-(keys.KeyA?1:0)+touchMove.x;mx+=forward.x*forwardInput+right.x*sideInput;mz+=forward.z*forwardInput+right.z*sideInput}const inputPower=Math.min(1,Math.hypot(forwardInput,sideInput)),len=Math.hypot(mx,mz)||1;const crouch=sprintTouch||keys.ShiftLeft||keys.ShiftRight,walk=keys.KeyC,quiet=crouch||walk;const speed=crouch?2.7:walk?2.35:5.2;mx=mx/len*speed*dt*inputPower;mz=mz/len*speed*dt*inputPower;if(player.aim){mx*=.65;mz*=.65}const oldx=player.pos.x,oldz=player.pos.z;moveEntity(player.pos,mx,mz,.35,player);const moving=Math.hypot(player.pos.x-oldx,player.pos.z-oldz);moveBlend+=(Math.min(1,moving*8)-moveBlend)*Math.min(1,dt*8);const stepGap=crouch?.72:(walk?.56:.4);if(moveBlend>.2&&player.pos.y<=1.67&&elapsed>stepAt){stepAt=elapsed+stepGap;playSound('./assets/audio/voices/footsteps.wav',true,crouch||walk?.9:1.05,crouch?.28:.5)}if(player.health>0&&(keys.Space||jumpTouch)&&player.pos.y<=1.651)player.velY=5.2;jumpTouch=false;player.velY-=14*dt;player.pos.y+=player.velY*dt;if(player.pos.y<1.65){player.pos.y=1.65;player.velY=0}camera.position.copy(player.pos);if(elapsed<shakeT){const sk=(shakeT-elapsed)/.75;camera.position.x+=(Math.random()-.5)*.3*sk;camera.position.y+=(Math.random()-.5)*.2*sk;camera.position.z+=(Math.random()-.5)*.3*sk}player.crouchBlend=THREE.MathUtils.lerp(player.crouchBlend||0,crouch?1:0,Math.min(1,dt*12));camera.position.y-=0.58*player.crouchBlend;if(player&&elapsed-(player.lastShot||0)>.4)player.sprayIndex=0;const recBefore=recoil;recoil=Math.max(0,recoil-dt*equippedWeapon().recovery*.18);lookPitch=THREE.MathUtils.clamp(lookPitch+(recBefore-recoil)*.2,-1.42,1.42);camera.rotation.set(lookPitch+recoil,lookYaw,0,'YXZ');
if(mouseDown)fireWeapon();if(player.pendingShot&&elapsed>=player.pendingShot){player.pendingShot=0;fireWeapon(true)}if(player.reloading&&elapsed>=player.reloadAt)completeReload();animateWeapon(dt);
for(const b of bots){if(b.dead){if(b.ragdoll)animateRagdoll(b,dt);if(elapsed>=b.respawnAt&&(match.mode==='tdm'||match.mode==='dm'||match.mode==='arms')){const m=maps[match.map],sp=b.team==='blue'?m.spawnA:m.spawnB;b.group.position.set(sp[(b.index+1)%sp.length][0],0,sp[(b.index+1)%sp.length][1]);b.hp=100;b.dead=false;b.group.visible=true;b.ammo=24;b.target=null;b.ragdoll=null;b.group.rotation.x=0;b.group.rotation.z=0;b.group.position.y=0;if(b.tag)b.tag.sprite.visible=true;}continue}if(elapsed>=b.nextThink){const next=chooseTarget(b);if(next?.obj!==b.target?.obj&&next)b.reaction=elapsed+difficulty[match.difficulty].reaction;b.target=next;b.nextThink=elapsed+.22+Math.random()*.2}botMove(b,dt,b.target);if(b.muzzle&&b.muzzle.visible&&elapsed>(b.muzzleUntil||0))b.muzzle.visible=false;if(b.firing&&elapsed>(b.firingUntil||0))b.firing=false}
if(isBombMode())updateObjective(dt);updateTracers();updateBotTags();updateExplosions();const secs=match.mode==='training'?0:Math.max(0,Math.floor(isBombMode()&&match.bomb?match.bombTime:match.time));$('#timer').textContent=match.mode==='training'?'∞':`${Math.floor(secs/60).toString().padStart(2,'0')}:${(secs%60).toString().padStart(2,'0')}`;updateHud();}


function render(){requestAnimationFrame(render);const dt=Math.min(clock.getDelta(),.05);perfTick(dt);tick(dt);if(state==='menu'){const mt=performance.now()/1000;if(menuAgent){menuAgent.position.x=5.3+Math.sin(mt*.7)*.06;menuAgent.position.z=1.6+Math.cos(mt*.55)*.05;menuAgent.rotation.y=Math.sin(mt*.45)*.14;animateMenuAgent(dt)}const pv=$('#preview-crosshair');if(pv)pv.style.setProperty('--cross-gap',(prefs.crosshair.gap+4+Math.sin(mt*2.2)*5).toFixed(1)+'px');const sx=Math.sin(mt*.35)*.18,sy=Math.sin(mt*.27)*.09;camera.position.set(1.15+sx,2.35+sy,7.15);camera.lookAt(4.75,1.45+sy*.5,1.35)}renderer.render(scene,camera);if(previewRenderer&&!$('#weapon-preview').classList.contains('hidden'))previewRenderer.render(previewScene,previewCamera)}
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
window.addEventListener('resize',resize);window.addEventListener('resize',resizePreview);document.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyX'){$('#voice-wheel')?.classList.remove('hidden');if(state==='playing')document.exitPointerLock?.()}if(e.code==='Escape'){if(state==='playing')pauseMatch();else if(state==='paused')resumeMatch();else if(!$('#buy-menu').classList.contains('hidden'))closeBuyMenu()}if(state==='playing'){if(e.code==='KeyR')reload();if(e.code==='KeyF')inspectWeapon();if(e.code==='Digit1')switchWeapon(5);if(e.code==='Digit2')switchWeapon(0);if(e.code==='Digit3')switchWeapon(1);if(e.code==='Digit4')switchWeapon(3);if(e.code==='Digit5')useGrenade();if(e.code==='KeyE')interact();if(e.code==='KeyV')openBuyMenu();if(e.code==='KeyG')useGrenade()}});document.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyX'){$('#voice-wheel')?.classList.add('hidden');if(state==='playing'&&!touchDevice)document.body.requestPointerLock?.()}});
document.addEventListener('mousemove',e=>{if(state!=='playing')return;if(document.pointerLockElement===document.body){lookYaw-=e.movementX*.0021*prefs.sensitivity;lookPitch-=e.movementY*.0021*prefs.sensitivity*(prefs.invert?-1:1)}else if(mouseDown){lookYaw-=e.movementX*.0021*prefs.sensitivity;lookPitch-=e.movementY*.0021*prefs.sensitivity*(prefs.invert?-1:1)}lookPitch=THREE.MathUtils.clamp(lookPitch,-1.42,1.42)});
canvas.addEventListener('click',()=>{if(!touchDevice&&state==='playing'&&document.pointerLockElement!==document.body)document.body.requestPointerLock?.()});document.addEventListener('pointerlockchange',()=>$('#lock-hint').classList.toggle('hidden',state!=='playing'||document.pointerLockElement===document.body||touchDevice));document.addEventListener('mousedown',e=>{if(state!=='playing'||touchDevice)return;const locked=document.pointerLockElement===document.body;if(!locked&&!canvas.contains(e.target))return;if(e.button===0){mouseDown=true;if(player)player.triggerConsumed=false;fireWeapon()}if(e.button===2){const w=equippedWeapon();if(w.id==='pist_revolver'){if(player)player.fanFire=true}else if(w.hud==='SNIPER'||['rif_aug','rif_sg556'].includes(w.id))setAim(!aim)}});document.addEventListener('mouseup',e=>{if(e.button===0){mouseDown=false;if(player)player.triggerConsumed=false}if(e.button===2&&player)player.fanFire=false});document.addEventListener('contextmenu',e=>{if(state==='playing')e.preventDefault()});window.addEventListener('blur',()=>{mouseDown=false;if(player)player.triggerConsumed=false;keys={};touchMove={x:0,y:0};touchLook=null});
const stick=$('#touch-stick'),stickKnob=stick.querySelector('i');let stickPointer=null,jumpTouch=false,sprintTouch=false;{const sb=$('#st-settings'),sheet=$('#st-sheet');if(sb)sb.onclick=()=>{if(!sheet)return;sheet.classList.remove('hidden');syncTouchControls()};const sw=$('.st-switch');if(sw){const pv=sw.querySelector('.st-prev'),nx=sw.querySelector('.st-next');if(pv)pv.onclick=e=>{e.preventDefault();if(state==='playing')switchWeapon((player.slot+5)%6)};if(nx)nx.onclick=e=>{e.preventDefault();if(state==='playing')switchWeapon((player.slot+1)%6)}}}
function updateStick(e){const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,max=r.width*.34,d=Math.hypot(dx,dy),k=d>max?max/d:1,x=dx*k,y=dy*k;touchMove={x:x/max,y:y/max};stickKnob.style.transform=`translate(calc(-50% + ${x}px),calc(-50% + ${y}px))`}
stick.addEventListener('pointerdown',e=>{if(state!=='playing')return;e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);updateStick(e)});stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e)});function releaseStick(e){if(e.pointerId!==stickPointer)return;stickPointer=null;touchMove={x:0,y:0};stickKnob.style.transform='translate(-50%,-50%)'}stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);
canvas.addEventListener('pointerdown',e=>{if(!touchDevice||e.pointerType!=='touch'||state!=='playing')return;touchLook={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);e.preventDefault()});canvas.addEventListener('pointermove',e=>{if(!touchLook||touchLook.id!==e.pointerId||state!=='playing')return;const dx=e.clientX-touchLook.x,dy=e.clientY-touchLook.y;lookYaw-=dx*.0042*prefs.sensitivity;lookPitch=THREE.MathUtils.clamp(lookPitch-dy*.0042*prefs.sensitivity*(prefs.invert?-1:1),-1.42,1.42);touchLook.x=e.clientX;touchLook.y=e.clientY});canvas.addEventListener('pointerup',e=>{if(touchLook?.id===e.pointerId)touchLook=null});canvas.addEventListener('pointercancel',e=>{if(touchLook?.id===e.pointerId)touchLook=null});
for(const button of $$('.touch-action')){const action=button.dataset.touch;if(action==='fire'){button.addEventListener('pointerdown',e=>{if(state!=='playing')return;e.preventDefault();mouseDown=true;if(player)player.triggerConsumed=false;fireWeapon()});for(const type of ['pointerup','pointercancel','pointerleave'])button.addEventListener(type,()=>{mouseDown=false;if(player)player.triggerConsumed=false});continue}if(action==='aim'){button.addEventListener('click',e=>{if(state==='playing'){e.preventDefault();setAim(!aim)}});continue}button.addEventListener('click',()=>{if(state!=='playing')return;if(action==='jump'){jumpTouch=true;sprintTouch=false}else if(action==='reload')reload();else if(action==='swap')switchWeapon((player.slot+1)%6);else if(action==='use')interact();else if(action==='grenade')useGrenade();else if(action==='buy')openBuyMenu()})}

/* ---- boot: every setup step is isolated so one failure cannot kill the rest ---- */
function bootUI(){
  try{setupMenu()}catch(e){console.error('boot step failed: setupMenu',e)}
  try{setupViewmodel()}catch(e){console.error('boot step failed: setupViewmodel',e)}
  try{renderCrosshairControls()}catch(e){console.error('boot step failed: renderCrosshairControls',e)}
  try{applyCrosshair()}catch(e){console.error('boot step failed: applyCrosshair',e)}
  try{setupMinigames()}catch(e){console.error('boot step failed:',e)}
  try{setScene()}catch(e){console.error('boot step failed:',e)}
  try{preloadAudio()}catch(e){console.error('boot step failed:',e)}
  try{document.addEventListener('pointerdown',unlockAudio,{capture:true})}catch(e){console.error('boot step failed:',e)}
  try{document.addEventListener('keydown',unlockAudio,{capture:true})}catch(e){console.error('boot step failed:',e)}
  try{startMenuMusic()}catch(e){console.error('boot step failed:',e)}
  /* render() is a self-scheduling loop: it must start LAST and must not be
     called synchronously here, or the module body never finishes booting */
  setTimeout(()=>{try{render()}catch(e){console.error('boot step failed:',e)}},0);
}

window.__modEnd=1;
window.__bootDbg=()=>({ch:!!document.querySelector('#ch-size')?.oninput,style:typeof crosshairStyle});

bootUI();
