import {missions} from './archipelago.js?v=081'
import {tradeRoutes,buildingQueue,free,railSites,railSeconds,railArrival,validRailTiming,fresh,cells,plotCount,wallEdges,names} from './rules.js?v=081'
const slot=test=>test?'iron-isles.test':'iron-isles.v1'
export function parse(raw){
 const s=JSON.parse(raw)
 if(s?.version===1&&s.stock.length===3){
  s.version=2;s.stock.push(0)
  s.buildings.filter(b=>b.end).forEach((b,i)=>b.worker=i)
 }
 if(s?.version===2){
  Object.assign(s,{version:3,land:s.buildings[0].level,walls:{},research:[0,0,0,0],medals:0,charted:1,won:[],reports:[]})
 }
 if(s?.version===3){
  s.recruits??=0
  s.troops??=[s.recruits,0,0]
  if(!Array.isArray(s.troops)||s.troops.length!==3||s.troops.some(n=>!Number.isSafeInteger(n)||n<0)||s.troops.reduce((a,b)=>a+b,0)!==s.recruits||s.buildings.some(b=>b.unit!==undefined&&(!b.training||![0,1,2].includes(b.unit))))throw Error('Ongeldig leger')
  if(!Number.isSafeInteger(s.recruits)||s.recruits<0||s.buildings.some(b=>b.training!==undefined&&(b.type!==5||!Number.isSafeInteger(b.training)||b.training<=s.time)))throw Error('Ongeldige opleiding')
 }
 if(s?.version!==3||!Number.isSafeInteger(s.time)||s.time<0||s.stock.length!==4||!s.stock.every(n=>Number.isFinite(n)&&n>=0)||s.buildings[0].type!==0||!s.buildings[0].level||new Set(s.buildings.map(b=>b.cell)).size!==s.buildings.length||!s.buildings.every((b,i)=>Number.isInteger(b.type)&&b.type>=Number(i>0)&&b.type<names.length&&Number.isInteger(b.cell)&&cells[b.cell]&&b.cell<plotCount(s.land)&&Number.isInteger(b.level)&&b.level>=0&&b.level<=20&&(b.end===undefined?b.level:Number.isSafeInteger(b.end)&&b.end>s.time)))throw Error('Ongeldige back-up')
 const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
 if(!valid(s.land,1,s.buildings[0].level)||!Array.isArray(s.research)||s.research.length!==4||!s.research.every(n=>valid(n,0,5))||!valid(s.medals,0,1e9)||!valid(s.charted,1,missions.length)||!Array.isArray(s.won)||!s.won.every(n=>valid(n,0,missions.length-1))||new Set(s.won).size!==s.won.length||!Array.isArray(s.reports)||!s.reports.every(r=>typeof r==='string')||!s.walls||typeof s.walls!=='object'||Array.isArray(s.walls))throw Error('Ongeldige campagne')
 if(s.awards!==undefined&&(!Array.isArray(s.awards)||new Set(s.awards).size!==s.awards.length||s.awards.some(i=>!valid(i,0,14))))throw Error('Ongeldige onderscheiding')
 if(s.stars!==undefined&&(!s.stars||typeof s.stars!=='object'||Array.isArray(s.stars)||Object.entries(s.stars).some(([i,n])=>!s.won.some(id=>String(id)===i)||!valid(n,1,3))))throw Error('Ongeldige sterren')
 if(s.repulsed!==undefined&&(!Array.isArray(s.repulsed)||new Set(s.repulsed).size!==s.repulsed.length||s.repulsed.some(id=>id%3!==2||!s.won.includes(id))))throw Error('Ongeldige tegenaanval')
 for(const key of ['credit','record','patrolDay'])if(s[key]!==undefined&&!valid(s[key],0,Number.MAX_SAFE_INTEGER))throw Error('Ongeldige beloning')
 const queue=buildingQueue(s)
 if(queue.length>3||(queue.length&&free(s)!==0)||queue.some((b,i)=>b.planned!==i+1||b.end||b.training||!b.type||b.level>s.land||b.level>=20))throw Error('Ongeldige bouwrij')
 for(const b of s.buildings){
  if(b.moveTo!==undefined&&(!s.rail||!b.level||b.end||!valid(b.moveTo,0,plotCount(s.land)-1)||s.buildings.some(o=>o.cell===b.moveTo||o!==b&&o.moveTo===b.moveTo)))throw Error('Ongeldige verplaatsing')
  if(b.planned!==undefined&&!valid(b.planned,1,3))throw Error('Ongeldige reservering')
  if(b.line!==undefined&&(!b.training||!Array.isArray(b.line)||b.line.length>5||b.line.some(i=>!valid(i,0,2))))throw Error('Ongeldige opleidingsrij')
 }
 for(const b of s.buildings)if(b.type===14){
  if(b.level&&!valid(b.settled,0,s.time))throw Error('Ongeldige verhuisdatum')
  if(b.end&&!valid(b.shipment,0,s.time))throw Error('Ongeldige houtlevering')
 }
 if(s.rail!==undefined){
  const rail=s.rail,mine=railSites(s)?.[0]
  if(!rail||!mine||!valid(rail.start,0,s.time)||!valid(rail.load,1,mine.level)||!validRailTiming(rail)||
     !valid(railArrival(s,railSeconds),s.time+1,Number.MAX_SAFE_INTEGER))throw Error('Ongeldige treinrit')
 }
 s.fleet??=[]
 if(!Array.isArray(s.fleet)||s.fleet.some(i=>!valid(i,0,2))||new Set(s.fleet).size!==s.fleet.length||(s.flagship!=null&&!s.fleet.includes(s.flagship)))throw Error('Ongeldige vloot')
 if(s.voyage!==undefined&&(!s.voyage||!valid(s.voyage.route,0,tradeRoutes.length-1)||!valid(s.voyage.start,0,s.time)||!s.fleet.includes(0)||!s.won.includes(tradeRoutes[s.voyage.route].id)))throw Error('Ongeldige handelsvaart')
 const edges=wallEdges(s.land)
 if(Object.entries(s.walls).some(([k,v])=>!edges.has(k)||!['wall','gate','trap'].includes(v)))throw Error('Ongeldige muur')
 // Collect any unclaimed coastline from version 0.6.0.
 s.land=s.buildings[0].level
 return s
}
export function load(test=false){
 const key=slot(test)
 for(const k of [key,key+'.old'])try{return parse(localStorage.getItem(k))}catch{}
 return test?load(false):fresh(Date.now())
}
export function save(s,test=false){
 const key=slot(test)
 try{
 const prev=localStorage.getItem(key)
 if(prev)try{parse(prev);localStorage.setItem(key+'.old',prev)}catch{}
 localStorage.setItem(key,JSON.stringify(s))
 return true
 }catch{return false}
}
