import {missions} from './archipelago.js?v=081'
import {settle} from './campaign.js?v=081'

// Map progress is sequential. Old maps with scouts already paid for remain
// available even if earlier battles have not yet been fought.
export function frontier(s){
 return missions.find(m=>!s.won.includes(m.id))?.id??missions.length
}
export function explored(s){
 return Math.min(missions.length,Math.max(s.charted,frontier(s)+1))
}
export function starCount(s,id){
 return s.stars?.[id]??Number(s.won.includes(id))
}
export const totalStars=s=>missions.reduce((sum,m)=>sum+starCount(s,m.id),0)
export function rating(b){
 if(!b.win)return 0
 return 1+Number(b.elapsed<=35)+Number(b.army.filter(a=>a.hp).length*4>=3*b.army.length)
}
export function raidDue(s){
 // Every third liberation opens a permanent, optional home-front challenge.
 return missions.find(m=>m.id%3===2&&s.won.includes(m.id)&&!(s.repulsed||[]).includes(m.id))?.id
}
export function patrol(s){
 const day=Math.floor(s.time/86400000)
 const routes=s.won.slice().sort((a,b)=>a-b).slice(-5)
 if(!routes.length||s.patrolDay>=day)return
 return {day,id:routes[day%routes.length],minutes:5*s.buildings[0].level}
}
export const nextWave=s=>frontier(s)===missions.length?1+(s.record||0):0
export const waveIsland=wave=>missions.length-1-((wave-1)*5%6)
export function planAttack(s,id,freeChoice=false){
 if(!missions[id]||(!freeChoice&&id>=explored(s)))return 'Verover eerst '+missions[frontier(s)].name
 if(s.buildings[0].level<missions[id].level)return 'Stadhuis '+missions[id].level+' nodig'
}
export function ability(b,order){
 if(b.finished||b.defense||!b.army.some(a=>a.hp))return
 if(order==='rally'&&!b.rallyUntil){
  b.rallyUntil=b.elapsed+8
  return true
 }
 if(order==='heal'&&!b.healed&&b.army.some(a=>a.hp&&a.hp<a.max)){
  for(const a of b.army)if(a.hp)a.hp=Math.min(a.max,a.hp+.4*a.max)
  b.healed=true;b.healUntil=b.elapsed+1.5
  return true
 }
}
export function debrief(s,b){
 if(!b.finished||b.recorded)return
 const prev=b.defense?0:starCount(s,b.id),today=patrol(s),best=nextWave(s)
 let result=settle(s,b)
 let boost=0,stars=0
 if(b.defense){
  if(b.raid!=null&&b.raid===raidDue(s)){
   result=result.replace('Thuisfront','Tegenaanval bij '+missions[b.raid].name)
   if(b.win){
    ;(s.repulsed??=[]).push(b.raid)
    boost=10*missions[b.raid].level
   }
  }else result=result.replace('Thuisfront','Oefenaanval')
 }else if(b.win){
  stars=rating(b)
  const score=Math.max(stars,prev)
  ;(s.stars??={})[b.id]=score
  s.charted=explored(s)
  boost=(score-prev)*missions[b.id].level*2
  if(today?.id===b.id&&b.patrolDay===today.day){
   boost+=today.minutes;s.patrolDay=today.day
   result+=' · dagpatrouille'
  }
  if(best&&b.wave===best&&waveIsland(best)===b.id){
   s.record=b.wave
   result+=' · golf '+b.wave
   boost+=60
  }
  result+=' · '+stars+'/3 sterren'
 }
 if(boost){
  s.credit=(s.credit||0)+boost*60000
  result+=' · '+boost+' min bouwtijd verdiend'
 }
 s.reports[0]=result
 return {result,boost,stars,first:!prev&&!!stars}
}

export function milestones(s){
 const has=type=>s.buildings.some(b=>b.type===type&&b.level)
 return [
  ['Eerste steiger','Bereik stadhuis 2',s.land>=2,1],
  ['Een eigen thuis','Laat een gezin intrekken',has(14),2],
  ['Uit de rotsen','Open een steengroeve',has(2),2],
  ['Wacht aan de kust','Bouw een wachttoren',has(7),3],
  ['Onder de wapenen','Train elk van de drie troepen',s.troops.every(n=>n>0),5],
  ['Onder eigen vlag','Neem een schip in de vaart',!!s.fleet?.length,5],
  ['Vrije vissers','Verover Schedelbaai',s.won.includes(0),10],
  ['Voor de wetenschap','Onderzoek drie rangen',s.research.reduce((a,b)=>a+b)>=3,20],
  ['Kustwacht','Sla een tegenaanval af',!!s.repulsed?.length,20],
  ['Steen voor steen','Bevrijd de Smaragdkust',frontier(s)>=6,30],
  ['Stoomkracht','Laat de goederentrein rijden',!!s.rail,45],
  ['Open vaarwater','Bevrijd de IJzerstraat',frontier(s)>=12,60],
  ['Verlicht eiland','Bereik stadhuis 16',s.land>=16,90],
  ['Vrije zee','Breek de blokkade van Voss',frontier(s)===missions.length,120],
  ['Vlootmeester','Verdien alle 54 sterren',totalStars(s)===missions.length*3,240]
 ].map(([name,task,done,minutes],id)=>({name,task,done,minutes,id,taken:!!s.awards?.includes(id)}))
}
export function earn(s,id){
 const item=milestones(s)[id]
 if(!item?.done||item.taken)return
 ;(s.awards??=[]).push(id)
 s.credit=(s.credit||0)+item.minutes*60000
 return item.minutes
}
