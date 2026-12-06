const models = [
  ['weapon_pist_glock18','Glock-18','pistol',.36], ['weapon_pist_cz75a','CZ75-Auto','pistol',.37], ['weapon_pist_deagle','Desert Eagle','pistol',.39], ['weapon_pist_elite','Dual Berettas','pistol',.38], ['weapon_pist_fiveseven','Five-SeveN','pistol',.38], ['weapon_pist_hkp2000','P2000','pistol',.36], ['weapon_pist_p250','P250','pistol',.37], ['weapon_pist_revolver','R8 Revolver','pistol',.4], ['weapon_pist_taser','Taser','pistol',.34], ['weapon_pist_tec9','Tec-9','pistol',.39], ['weapon_pist_usp_silencer','USP-S','pistol',.38],
  ['weapon_rif_ak47','AK-47','rifle',.66], ['weapon_rif_aug','AUG','rifle',.64], ['weapon_rif_famas','FAMAS','rifle',.62], ['weapon_rif_galilar','Galil AR','rifle',.64], ['weapon_rif_m4a1_silencer','M4A1-S','rifle',.62], ['weapon_rif_m4a4','M4A4','rifle',.64], ['weapon_rif_sg556','SG 553','rifle',.64],
  ['weapon_smg_bizon','PP-Bizon','smg',.56], ['weapon_smg_mac10','MAC-10','smg',.53], ['weapon_smg_mp5sd','MP5-SD','smg',.55], ['weapon_smg_mp7','MP7','smg',.53], ['weapon_smg_mp9','MP9','smg',.52], ['weapon_smg_p90','P90','smg',.57], ['weapon_smg_ump45','UMP-45','smg',.55],
  ['weapon_shot_mag7','MAG-7','shotgun',.57], ['weapon_shot_nova','Nova','shotgun',.57], ['weapon_shot_sawedoff','Sawed-Off','shotgun',.53], ['weapon_shot_xm1014','XM1014','shotgun',.6],
  ['weapon_snip_awp','AWP','sniper',.62], ['weapon_snip_g3sg1','G3SG1','sniper',.63], ['weapon_snip_scar20','SCAR-20','sniper',.63], ['weapon_snip_ssg08','SSG 08','sniper',.61],
  ['weapon_mach_m249','M249','heavy',.67], ['weapon_mach_negev','Negev','heavy',.68]
];
const specs = {
  pistol:{category:'Пистолет',hud:'PISTOL',damage:28,rate:.19,mag:15,reserve:90,reload:1.45,range:48,spread:.018,recoil:.04,recovery:7.2,sound:'pistol_shot.mp3',offset:[.27,-.24,-.45],rotation:[0,Math.PI,0]},
  rifle:{category:'Штурмовая винтовка',hud:'RIFLE',damage:33,rate:.105,mag:30,reserve:120,reload:1.85,range:78,spread:.025,recoil:.055,recovery:5.8,sound:'rifle_shot.mp3',offset:[.21,-.16,-.57],rotation:[0,Math.PI,0]},
  smg:{category:'Пистолет-пулемёт',hud:'SMG',damage:24,rate:.078,mag:30,reserve:120,reload:1.55,range:52,spread:.034,recoil:.042,recovery:7,sound:'rifle_shot.mp3',offset:[.23,-.17,-.53],rotation:[0,Math.PI,0]},
  shotgun:{category:'Дробовик',hud:'SHOTGUN',damage:12,rate:.68,mag:8,reserve:40,reload:2.05,range:24,spread:.12,pellets:8,recoil:.11,recovery:3.7,sound:'rifle_shot.mp3',offset:[.23,-.17,-.56],rotation:[0,Math.PI,0]},
  sniper:{category:'Снайперская винтовка',hud:'SNIPER',damage:100,rate:1.12,mag:5,reserve:30,reload:2.45,range:125,spread:.006,recoil:.15,recovery:2.8,sound:'sniper_rifle_shot.mp3',offset:[.2,-.15,-.59],rotation:[0,Math.PI,0]},
  heavy:{category:'Пулемёт',hud:'HEAVY',damage:30,rate:.09,mag:100,reserve:200,reload:3.2,range:72,spread:.042,recoil:.072,recovery:4.2,sound:'rifle_shot.mp3',offset:[.22,-.17,-.58],rotation:[0,Math.PI,0]}
};
// First-person framing targets are tuned separately from the supplied model
// dimensions. Sidearms keep their existing framing; long guns sit closer and
// fill more of the lower-right edge of the view.
const viewProfiles={
  pistol:{size:1,offset:[.27,-.24,-.45]},
  rifle:{size:1.38,offset:[.22,-.18,-.38]},
  smg:{size:1.42,offset:[.24,-.18,-.36]},
  shotgun:{size:1.32,offset:[.24,-.2,-.45]},
  sniper:{size:1.3,offset:[.22,-.18,-.39]},
  heavy:{size:1.22,offset:[.23,-.2,-.46]}
};
const weaponViewOverrides={
  rif_ak47:{size:1.34,offset:[.22,-.18,-.39]},
  rif_aug:{size:1.3,offset:[.25,-.18,-.4]},
  rif_m4a1_silencer:{size:1.29,offset:[.24,-.18,-.41]},
  snip_awp:{size:1.85,offset:[.2,-.19,-.35]},
  snip_ssg08:{size:1.28,offset:[.23,-.17,-.38]},
  smg_mac10:{size:.98,offset:[.24,-.18,-.38]},
  pist_usp_silencer:{size:1.28,offset:[.28,-.2,-.37]},
  pist_tec9:{size:1.24,offset:[.29,-.2,-.37]},
  smg_bizon:{size:1.1,offset:[.25,-.2,-.42]},
  smg_mp7:{size:1.08,offset:[.25,-.2,-.42]},
  smg_mp9:{size:1.08,offset:[.25,-.2,-.42]},
  smg_p90:{size:1.1,offset:[.25,-.2,-.42]},
  smg_ump45:{size:1.08,offset:[.25,-.2,-.42]},
  mach_m249:{size:1.18,offset:[.23,-.21,-.45]},
  mach_negev:{size:1.16,offset:[.25,-.21,-.45]}
};
const weaponAudio={
  pist_glock18:{sound:'glock_shot.mp3',reload:'glock_reload.mp3'},
  pist_deagle:{sound:'deagle_shot.mp3',reload:'deagle_reload.mp3'},
  pist_tec9:{sound:'tec9_shot.mp3'},
  pist_fiveseven:{sound:'five7_p250_dual_shot.mp3'},
  pist_p250:{sound:'five7_p250_dual_shot.mp3'},
  pist_elite:{sound:'five7_p250_dual_shot.mp3'},
  rif_ak47:{sound:'ak47_shot.mp3',reload:'ak47_reload.mp3'},
  rif_m4a1_silencer:{sound:'m4a1_sound__silencer_.mp3',reload:'m4a1_reload.mp3',soundRate:1,soundVolume:1},
  pist_usp_silencer:{sound:'silencer_usp_m4a1.mp3',soundRate:.93,soundVolume:.6},
  smg_mp5sd:{sound:'m4a1_sound__silencer_.mp3',reload:'mp5_reload.mp3',soundRate:1.17,soundVolume:.68},
  smg_mp7:{sound:'mp7_shot.mp3',reload:'mp7_reload.mp3'},
  shot_mag7:{sound:'shotguns_shot.mp3',reload:'shotguns_reload.mp3'},
  shot_nova:{sound:'shotguns_shot.mp3',reload:'shotguns_reload.mp3'},
  shot_sawedoff:{sound:'shotguns_shot.mp3',reload:'shotguns_reload.mp3'},
  shot_xm1014:{sound:'shotguns_shot.mp3',reload:'shotguns_reload.mp3'},
  snip_awp:{sound:'awp_shot.mp3'},
  snip_ssg08:{sound:'ssg08_shot.mp3'}
};
const weaponTweaks={shot_xm1014:{mag:5,reserve:30,reload:2.15},snip_ssg08:{reload:.62},snip_awp:{reload:1.05},shot_mag7:{reload:1.85}};
Object.assign(weaponViewOverrides,{
  smg_bizon:{size:.87,offset:[.21,-.155,-.33]},
  smg_mac10:{size:.84,offset:[.21,-.15,-.315]},
  smg_mp7:{size:.88,offset:[.22,-.155,-.325]},
  smg_p90:{size:.9,offset:[.22,-.155,-.325]},
  smg_ump45:{size:.9,offset:[.22,-.155,-.33]},
  pist_usp_silencer:{size:1.12,offset:[.25,-.165,-.39]},
  pist_tec9:{size:1.02,offset:[.26,-.16,-.41]},
  pist_elite:{size:1.0,offset:[.14,-.18,-.41]}
});
export const weapons=models.map(([id,name,type,scale],index)=>{
  const s=specs[type];
  const weaponId=id.replace('weapon_','');
  const view={...viewProfiles[type],...weaponViewOverrides[weaponId]};
  const audio=weaponAudio[weaponId]||{};
  let tweak=1;
  if(id.includes('deagle')||id.includes('revolver'))tweak=1.5;
  if(id.includes('taser'))tweak=.65;
  if(id.includes('awp'))tweak=1.08;
  const soundRate=id.includes('usp_silencer')?.88:id.includes('mp5sd')?1.12:1;
  const soundVolume=['pist_p250','pist_fiveseven','pist_elite'].includes(weaponId)?.52:1;
  const recoil=id.includes('deagle')?.78:id.includes('revolver')?.62:s.recoil;
  const spread=weaponId==='pist_revolver'?.055:s.spread;
  return {id:weaponId,name,category:s.category,hud:s.hud,damage:Math.round(s.damage*tweak),rate:s.rate*(index%3===1?.93:index%3===2?1.08:1),mag:weaponTweaks[weaponId]?.mag??s.mag,reserve:weaponTweaks[weaponId]?.reserve??s.reserve,reload:weaponTweaks[weaponId]?.reload??s.reload,range:s.range,spread,recoil,recovery:s.recovery,pellets:s.pellets,model:`./uploads/${id}.glb`,sound:`./assets/audio/${audio.sound||s.sound}`,reloadSound:audio.reload?`./assets/audio/${audio.reload}`:null,soundRate:audio.soundRate??soundRate,soundVolume:audio.soundVolume??soundVolume,offset:view.offset,scale:scale*view.size,rotation:s.rotation,automatic:weaponId==='pist_cz75a'||s.hud!=='PISTOL'};
});
export const skins=[
  {id:'olive',name:'Field Olive',color:'#758267',metalness:.38,roughness:.7,pattern:'solid'},
  {id:'matte-black',name:'Matte Black',color:'#222622',metalness:.16,roughness:.88,pattern:'solid'},
  {id:'black-metal',name:'Black Metallic',color:'#292f33',metalness:.88,roughness:.24,pattern:'metal'},
  {id:'dark-chrome',name:'Dark Chrome',color:'#353c44',metalness:.95,roughness:.15,pattern:'chrome'},
  {id:'gunmetal',name:'Gunmetal',color:'#50575c',metalness:.78,roughness:.42,pattern:'metal'},
  {id:'brushed-steel',name:'Brushed Steel',color:'#a0a6a5',metalness:.9,roughness:.32,pattern:'brush'},
  {id:'titanium',name:'Dark Titanium',color:'#444d59',metalness:.82,roughness:.35,pattern:'brush'},
  {id:'obsidian',name:'Obsidian',color:'#15191d',metalness:.64,roughness:.18,pattern:'dark'},
  {id:'carbon',name:'Carbon Fiber',color:'#353a3b',metalness:.42,roughness:.38,pattern:'carbon'},
  {id:'sand',name:'Sandstone',color:'#a18a64',metalness:.28,roughness:.78,pattern:'solid'},
  {id:'arctic',name:'Arctic',color:'#9babb1',metalness:.32,roughness:.62,pattern:'solid'},
  {id:'ember',name:'Ember',color:'#963e34',metalness:.45,roughness:.48,pattern:'solid'}
];

const scaleClass=(hud,f,dz)=>{for(const item of weapons){if(item.hud===hud){item.scale*=f;item.offset=[item.offset[0],item.offset[1],item.offset[2]+dz]}}};
scaleClass('PISTOL',1.08,-.06);scaleClass('SHOTGUN',1.42,.05);scaleClass('SNIPER',1.3,.06);

const applyWeaponFeel=()=>{
  const stat=(id,o)=>{const it=weapons.find(x=>x.id===id);if(it)Object.assign(it,o)};
  const bump=(id,f,dz=0,dy=0)=>{const it=weapons.find(x=>x.id===id);if(it){it.scale*=f;it.offset=[it.offset[0],it.offset[1]+dy,it.offset[2]+dz]}};
  bump('snip_awp',1.5,.07);
  bump('snip_ssg08',1.16,.05);bump('snip_g3sg1',1.14,.05);bump('snip_scar20',1.16,.05);
  bump('rif_ak47',1.1,.05);bump('rif_m4a1_silencer',1.12,.05);bump('rif_sg556',1.1,.05);
  bump('pist_tec9',.98,-.035,.02);
  bump('snip_awp',1,.08);
  for(const it of weapons)if(it.hud==='PISTOL')it.offset=[it.offset[0],it.offset[1]+.018,it.offset[2]-.025];
  bump('rif_ak47',1.1,.03);bump('rif_m4a1_silencer',1.08,.03);bump('rif_sg556',1.1,.03);bump('rif_galilar',1.06,.02);
  bump('smg_mac10',.8);bump('smg_mp5sd',1.14,.07);bump('smg_bizon',1.22,.04);
  bump('smg_mac10',.86);bump('smg_bizon',1.18,.04);bump('rif_galilar',1.12,.04);
  bump('smg_mac10',.9,0,-.03);bump('smg_mp5sd',1,.05);
  for(const it of weapons)if(it.hud==='PISTOL')it.offset=[it.offset[0],it.offset[1]+.012,it.offset[2]-.02];
  stat('snip_ssg08',{damage:80,rate:.95});
  stat('snip_awp',{damage:220,rate:1.05});
  stat('snip_g3sg1',{damage:40,rate:.5,automatic:true});
  stat('snip_scar20',{damage:40,rate:.5,automatic:true});
};
applyWeaponFeel();
