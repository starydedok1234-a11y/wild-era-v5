// WILD ERA · achievements + profile definitions
// stat keys are the ones the game already writes (prefs.statTrack, player.kills/deaths)
export const ACHIEVEMENTS=[
 {id:'first_blood',name:'ПЕРВАЯ КРОВЬ',desc:'Устранить первого противника',goal:1,stat:'totalKills',crystals:25},
 {id:'kills_25',name:'НАБИРАЕТ ФОРМУ',desc:'25 устранений за всё время',goal:25,stat:'totalKills',crystals:60},
 {id:'kills_100',name:'ОХОТНИК',desc:'100 устранений за всё время',goal:100,stat:'totalKills',crystals:150},
 {id:'kills_500',name:'КОШМАР ВРАГОВ',desc:'500 устранений за всё время',goal:500,stat:'totalKills',crystals:500},
 {id:'head_10',name:'СНАЙПЕРСКИЙ ГЛАЗ',desc:'10 устранений в голову',goal:10,stat:'headshots',crystals:80},
 {id:'head_50',name:'ХИРУРГ',desc:'50 устранений в голову',goal:50,stat:'headshots',crystals:220},
 {id:'air_5',name:'В ВОЗДУХЕ',desc:'5 устранений в прыжке',goal:5,stat:'airKills',crystals:90},
 {id:'noscope_5',name:'БЕЗ ПРИЦЕЛА',desc:'5 устранений без прицела',goal:5,stat:'noscopeKills',crystals:90},
 {id:'rounds_10',name:'СТОЙКИЙ',desc:'Выиграть 10 раундов',goal:10,stat:'roundsWon',crystals:120},
 {id:'matches_5',name:'ВЕТЕРАН',desc:'Сыграть 5 матчей',goal:5,stat:'matches',crystals:100},
 {id:'wins_3',name:'ПОБЕДИТЕЛЬ',desc:'Выиграть 3 матча',goal:3,stat:'wins',crystals:180},
 {id:'defuse_1',name:'САПЁР',desc:'Обезвредить заряд',goal:1,stat:'defuses',crystals:70},
 {id:'plant_1',name:'ПОДРЫВНИК',desc:'Установить заряд',goal:1,stat:'plants',crystals:70},
 {id:'cases_10',name:'КОЛЛЕКЦИОНЕР',desc:'Открыть 10 кейсов',goal:10,stat:'casesOpened',crystals:140},
 {id:'skins_10',name:'ГАРДЕРОБ',desc:'Собрать 10 скинов',goal:10,stat:'skinsOwned',crystals:160},
 {id:'legend_1',name:'ЛЕГЕНДА',desc:'Получить скин редкости ЛЕГЕНДА',goal:1,stat:'legends',crystals:300},
 {id:'ak_50',name:'АК-47 МАСТЕР',desc:'50 устранений с АК-47',goal:50,stat:'weapon:rif_ak47',crystals:200},
 {id:'awp_25',name:'ОДИН ВЫСТРЕЛ',desc:'25 устранений с AWP',goal:25,stat:'weapon:snip_awp',crystals:200},
 {id:'streak_5',name:'СЕРИЯ',desc:'5 устранений без смерти',goal:5,stat:'bestStreak',crystals:110},
 {id:'bomb_round',name:'ГЕРОЙ РАУНДА',desc:'Выиграть раунд, обезвредив заряд',goal:1,stat:'bombWins',crystals:130},
 {id:'kills_10',name:'НОВОБРАНЕЦ БОЯ',desc:'10 устранений за всё время',goal:10,stat:'totalKills',crystals:40},
 {id:'kills_1000',name:'ЖНЕЦ',desc:'1000 устранений за всё время',goal:1000,stat:'totalKills',crystals:900},
 {id:'head_5',name:'МЕТКИЙ',desc:'5 устранений в голову',goal:5,stat:'headshots',crystals:45},
 {id:'head_150',name:'ПАЛАЧ',desc:'150 устранений в голову',goal:150,stat:'headshots',crystals:500},
 {id:'air_25',name:'ПТИЦА',desc:'25 устранений в прыжке',goal:25,stat:'airKills',crystals:260},
 {id:'noscope_25',name:'СЛЕПОЙ СНАЙПЕР',desc:'25 устранений без прицела',goal:25,stat:'noscopeKills',crystals:260},
 {id:'rounds_50',name:'НЕСГИБАЕМЫЙ',desc:'Выиграть 50 раундов',goal:50,stat:'roundsWon',crystals:340},
 {id:'rounds_150',name:'ЛЕГИОН',desc:'Выиграть 150 раундов',goal:150,stat:'roundsWon',crystals:700},
 {id:'matches_25',name:'СТАРОЖИЛ',desc:'Сыграть 25 матчей',goal:25,stat:'matches',crystals:280},
 {id:'matches_100',name:'ЗАВСЕГДАТАЙ',desc:'Сыграть 100 матчей',goal:100,stat:'matches',crystals:750},
 {id:'wins_10',name:'ТРИУМФАТОР',desc:'Выиграть 10 матчей',goal:10,stat:'wins',crystals:400},
 {id:'wins_50',name:'НЕПОБЕДИМЫЙ',desc:'Выиграть 50 матчей',goal:50,stat:'wins',crystals:900},
 {id:'defuse_10',name:'СТАРШИЙ САПЁР',desc:'Обезвредить 10 зарядов',goal:10,stat:'defuses',crystals:300},
 {id:'plant_10',name:'СТАРШИЙ ПОДРЫВНИК',desc:'Установить 10 зарядов',goal:10,stat:'plants',crystals:300},
 {id:'cases_50',name:'МАНИАК КЕЙСОВ',desc:'Открыть 50 кейсов',goal:50,stat:'casesOpened',crystals:450},
 {id:'cases_200',name:'АРХИВАРИУС',desc:'Открыть 200 кейсов',goal:200,stat:'casesOpened',crystals:1200},
 {id:'skins_25',name:'МОДНИК',desc:'Собрать 25 скинов',goal:25,stat:'skinsOwned',crystals:320},
 {id:'skins_50',name:'ИКОНА СТИЛЯ',desc:'Собрать 50 скинов',goal:50,stat:'skinsOwned',crystals:800},
 {id:'legend_5',name:'СОБИРАТЕЛЬ ЛЕГЕНД',desc:'Получить 5 скинов ЛЕГЕНДА',goal:5,stat:'legends',crystals:900},
 {id:'m4_50',name:'М4А4 МАСТЕР',desc:'50 устранений с M4A4',goal:50,stat:'weapon:rif_m4a4',crystals:200},
 {id:'deagle_25',name:'ДЕЗЕРТ-ИГЛ',desc:'25 устранений с Desert Eagle',goal:25,stat:'weapon:pist_deagle',crystals:200},
 {id:'knife_5',name:'ТИХИЙ УБИЙЦА',desc:'5 устранений ножом',goal:5,stat:'weapon:melee_knife',crystals:150},
 {id:'knife_25',name:'МАСТЕР КЛИНКА',desc:'25 устранений ножом',goal:25,stat:'weapon:melee_knife',crystals:450},
 {id:'streak_10',name:'БЕЗУПРЕЧНЫЙ',desc:'10 устранений без смерти',goal:10,stat:'bestStreak',crystals:250},
 {id:'streak_20',name:'МАШИНА',desc:'20 устранений без смерти',goal:20,stat:'bestStreak',crystals:600}
];

export const PROFILE_RANKS=[
 {min:0,id:'recruit',name:'РЕКРУТ'},
 {min:8,id:'private',name:'РЯДОВОЙ'},
 {min:20,id:'corporal',name:'ЕФРЕЙТОР'},
 {min:35,id:'sergeant',name:'СЕРЖАНТ'},
 {min:60,id:'senior',name:'СТАРШИНА'},
 {min:95,id:'warrant',name:'ПРАПОРЩИК'},
 {min:140,id:'lieutenant',name:'ЛЕЙТЕНАНТ'},
 {min:200,id:'captain',name:'КАПИТАН'},
 {min:280,id:'major',name:'МАЙОР'},
 {min:380,id:'colonel',name:'ПОЛКОВНИК'},
 {min:520,id:'marshal',name:'МАРШАЛ'},
 {min:700,id:'elite',name:'ЭЛИТА WILD ERA'},
 {min:950,id:'legend',name:'ЛЕГЕНДА WILD ERA'},
 {min:1300,id:'myth',name:'МИФ'}
];

export function rankFor(xp){
  let r=PROFILE_RANKS[0];
  for(const k of PROFILE_RANKS) if(xp>=k.min) r=k;
  return r;
}
export function nextRank(xp){
  return PROFILE_RANKS.find(k=>k.min>xp)||null;
}
export function statValue(stats,key){
  if(key.startsWith('weapon:')) return stats.weapon?.[key.slice(7)]||0;
  return stats[key]||0;
}
export function achievementProgress(stats){
  return ACHIEVEMENTS.map(a=>{
    const v=Math.min(statValue(stats,a.stat),a.goal);
    return {...a,value:v,done:v>=a.goal};
  });
}
