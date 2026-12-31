import {planRoads} from './roads.js?v=081a'
import {chapters,missions,objectives} from './archipelago.js?v=081'
import {frontier,explored,starCount,totalStars,raidDue,patrol,nextWave,waveIsland,planAttack,ability,debrief,milestones,earn} from './voyages.js?v=081'
import {electricFacade,illuminateFacade} from './daylight.js?v=081'
import {serviceRail,switchRail,trainAt} from './railservice.js?v=081'
import {rerouteRail,railSlope} from './railway.js?v=081'
import {drawTrackbed} from './trackbed.js?v=081'
import {drawRailPier} from './pier.js?v=081'
import {freightScene} from './freight.js?v=081'
import {tradeRoutes,cargoCost,tradeRemaining,dispatch,unloadTrade,activeShip,railSites,vessels,launchShip,buildTime,family,population,wallEdges,pay} from './rules.js?v=081'
import {islands,discoveries,researchPrice,learn,fortify,edgeCost,sampleVillage,reach,createBattle,stepBattle,bombard,settle} from './campaign.js?v=081'
import {soldier,drawCamp,villageSoldier} from './camp.js?v=081'
import {walk,cartTrip} from './walking.js?v=081'
import {units,graduate,trainees,recruitSite,enlist,buildingQueue,reserve,accelerate,output,workplace,finishTestBuild,plots,plotCount,islandScale,harborAtScale,capacity,housing,fresh,unlocked,requirement,cells,advance,rates,free,names,resources,cap,order,price} from './rules.js?v=081'
import {save,load,parse} from './storage.js?v=081'
const $=q=>document.querySelector(q), canvas=$('canvas'),ctx=canvas.getContext('2d'),panel=$('section')
const release='0.8.1'
let sandbox=false,originalVillage,wallTool='wall',campaign=null,worldButtons=[],lastStep=0,weather=0,soundOn=false,ambient
let tracking=false,followWood=false,railMap
let testing=true
try{weather=Number(localStorage.getItem('iron-weather'))||0;testing=localStorage.getItem('iron-mode-'+release)!=='normal'}catch{}
let s=load(testing),selected,placing,mode='',timer
const images=await Promise.all(['island','b0','b1','b2','b3','stages','barracks','early','late','stone','masonry','residents','helpers','camp','soldiers','elite','fort','sea','industry','fleet','lumber','depot','homes','cart','heraldry','rail-fleet'].map(async name=>{
 const img=new Image();img.src=name+'.webp'
 try{await img.decode()}catch(err){
  $('#intro').innerHTML='<span>Kon het eiland niet laden.</span><button>Opnieuw laden</button>'
  $('#intro button').onclick=()=>location.reload()
  throw err
 }
 if($('#intro progress'))$('#intro progress').value++
 return img
}))
function uniform(source,filter){
 const sheet=document.createElement('canvas')
 sheet.width=source.width;sheet.height=source.height
 const g=sheet.getContext('2d')
 g.filter=filter;g.drawImage(source,0,0)
 return sheet
}
images[27]=images[25]
images[26]=images[24]
images[25]=images[23]
images[24]=images[22]
images[23]=images[21]
images[22]=images[20]
images[21]=images[19]
// In the steel era give the gold armour a cooler finish without bleaching
// the blue cloth, skin or shadows with a whole-sheet contrast filter.
function steelUniform(source){
 const sheet=uniform(source,'none')
 const g=sheet.getContext('2d')
 const surface=g.getImageData(0,0,sheet.width,sheet.height),p=surface.data
 for(let i=0;i<p.length;i+=4){
  const r=p[i],green=p[i+1],b=p[i+2]
  if(!p[i+3]||r<green||green<b||green<55)continue
  const metal=Math.min(.92,Math.max(0,(green-.45*r)/48),(green-b)/43)
  const l=.28*r+.62*green+.1*b
  p[i]+=metal*(l*.91-r);p[i+1]+=metal*(l-green);p[i+2]+=metal*(l*1.12-b)
 }
 g.putImageData(surface,0,0)
 return sheet
}
images[19]=steelUniform(images[15])
images[20]=uniform(images[14],'hue-rotate(135deg)')
const emblems=[
 [2,3,136,124],[143,4,132,121],[280,1,130,130],[412,10,138,111],
 [3,130,133,138],[137,136,138,126],[282,137,123,128],[413,130,137,138],
 [6,271,126,141],[134,273,139,139],[274,270,137,142],[418,274,130,138]
]
function paintBadge(g,i,x,y,size){
 const sheet=images[26],k=sheet.width/550
 const [sx,sy,sw,sh]=emblems[i],scale=size/Math.max(sw,sh)
 g.drawImage(sheet,sx*k,sy*k,sw*k,sh*k,x-sw*scale/2,y-sh*scale/2,sw*scale,sh*scale)
}
const badges=emblems.map((_,i)=>{
 const surface=document.createElement('canvas')
 surface.width=surface.height=144
 paintBadge(surface.getContext('2d'),i,72,72,144)
 return surface.toDataURL('image/webp',.94)
})
function badge(i){
 return '<i class="art" aria-hidden="true" style="background-image:url('+badges[i]+')"></i>'
}
const $all=selector=>Array.from(document.querySelectorAll(selector))
const dismissedGuides=new WeakSet()
function nextGoal(){
 if(sandbox||dismissedGuides.has(s))return
 const h=s.land
 const site=type=>s.buildings.find(o=>o.type===type)
 const ready=milestones(s).find(m=>m.done&&!m.taken)
 if(!testing&&ready)return [11,'Bouwtijd ophalen',journal]
 const first=frontier(s)
 if(h>=3&&site(5)?.level&&!s.won.length){
  if(housing(s)<7&&!site(6)&&free(s))return [5,'Bouw een legerkamp',()=>place({type:6,level:0})]
  if(s.recruits<Math.min(7,housing(s)))return [6,s.recruits+trainees(s)>=7?'Opleiding volgen':'Train je leger',()=>openCamp(false)]
 }
 if(h>=3&&s.recruits&&first<missions.length&&missions[first].level<=h)return [9,islands[first],()=>visit(first)]
 if(h>=3&&raidDue(s)!=null)return [6,'Verdedig je dorp',raidBrief]
 if(h>=4||!free(s)||site(0).end)return
 for(const type of [2,3,5,6,14,7,9,10,11]){
  if((type!==14||h>=2)&&unlocked(s,type)&&!site(type))return [5,'Bouw '+names[type].toLowerCase(),()=>place({type,level:0})]
 }
 const next=s.buildings.slice(1).find(o=>!o.end&&!o.training&&!o.planned&&o.level<=h&&!requirement(s,o))
 if(next)return [5,'Verbeter '+names[next.type].toLowerCase(),()=>select(next)]
 if(!requirement(s,site(0)))return [4,'Breid je eiland uit',()=>select(site(0))]
}
$('#skipGoal').onclick=()=>{dismissedGuides.add(s);$('#guide').hidden=true}
$('#goal').onclick=()=>nextGoal()?.[2]()
for(const [id,index] of Object.entries({hq:4,crew:10,build:5,port:7,camp:6,fit:8})){
 $('#'+id).insertAdjacentHTML('afterbegin',badge(index))
}
$('aside').innerHTML=resources.map((r,i)=>'<button aria-label="'+r+'" title="'+r+'">'+badge(i)+'<span><small>'+r+'</small><b></b></span></button>').join('')
function drawHud(){
 $all('aside b').forEach((el,i)=>{
  const v=Math.floor(s.stock[i])
  el.textContent=testing?'∞':v.toLocaleString('nl-NL')
  const btn=el.closest('button')
  btn.hidden=!unlocked(s,i+1)
  btn.classList.toggle('full',!testing&&v>=cap(s,i))
  btn.setAttribute('aria-label',resources[i]+' · '+(testing?'onbeperkt':v))
 })
 $('#crew span').textContent=free(s)+'/2'
 $('#crew').title=free(s)+' bouwers vrij'
 $('#hq small').textContent=(testing?(sandbox?'Proefdorp':'Testdorp'):'Stadhuis')+' · '+s.buildings[0].level
 const goal=nextGoal()
 $('#guide').hidden=!goal
 if(goal&&$('#goal').dataset.type!==goal[1]){
  $('#goal').dataset.type=goal[1]
  $('#goal').innerHTML=badge(goal[0])+goal[1]+' ›'
 }
 $('#port').classList.toggle('alert',raidDue(s)!=null||!!s.voyage&&!tradeRemaining(s))
 $('#menu').classList.toggle('alert',!testing&&milestones(s).some(m=>m.done&&!m.taken))
}
function note(msg){$('#note').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#note').textContent='',3200)}
function persist(){if(!sandbox&&!save(s,testing))note('Opslaan mislukt · exporteer een back-up')}
let drill=false,stoneDrill=false,campError='',campErrorUntil=0
const demoTroops=[2,2,6]
const hasBarracks=()=>s.buildings.some(b=>b.type===5&&b.level)
function openCamp(sample){
 show('camp')
 drill=sample
 campErrorUntil=0
 stoneDrill=s.buildings[0].level
 $('main').hidden=true
 $('#grounds').hidden=false
 refreshCamp()
}
function refreshCamp(){
 const total=housing(s)
 $('#campTitle').textContent=drill?'Oefenkamp':'Legerkamp · '+s.recruits+(trainees(s)?' + '+trainees(s):'')+'/'+total
 $('#era').hidden=!drill
 $('#era').textContent=stoneDrill>=11?'Staal':stoneDrill>=6?'Steen':'Hout'
 $('#switch').hidden=!testing
 $('#switch').textContent=drill?'Mijn leger':'Demo'
 const active=s.buildings.filter(b=>b.training)
 const full=s.recruits+trainees(s)>=total
 const barracks=hasBarracks()
 const canTrain=!drill&&!full&&!!recruitSite(s)
 const level=drill?stoneDrill:s.buildings[0].level
 const sheet=level>=11?19:level>=6?15:14
 let status
 if(drill)status='Demonstratie'
 else if(Date.now()<campErrorUntil)status=campError
 else if(active.length)status=active.map(b=>units[b.unit??0].name+' · '+clock(b.training-s.time)+(b.line?.length?' · '+b.line.length+' in rij':'')).join('  ·  ')
 else if(!barracks)status=level<3?'Kazerne vanaf stadhuis 3':'Bouw eerst een kazerne'
 else if(full)status='Kazerne vol'
 else if(!canTrain)status='Kazerne in aanbouw'
 else status=testing?'Kies een opleiding':'Graan · '+Math.floor(s.stock[2])
 if($('#schedule').textContent!==status)$('#schedule').textContent=status
 units.forEach((unit,i)=>{
  const el=$('#unit'+i)
  el.disabled=!canTrain
  const count=(drill?demoTroops:s.troops)[i]
  const subtitle=drill?['Speerwerpen','Doelschieten','Formatie'][i]:testing?'Direct trainen':unit.food+' graan · '+unit.seconds+' s'
  const key=[sheet,count,subtitle].join('/')
  if(el.dataset.state===key)return
  el.dataset.state=key
  el.innerHTML='<span>'+unit.name+'<small>'+subtitle+'</small></span><b>'+count+'</b>'
  const portrait=document.createElement('canvas')
  portrait.width=portrait.height=120
  portrait.setAttribute('aria-hidden','true')
  soldier(portrait.getContext('2d'),images[sheet],i,0,57,117,115)
  el.prepend(portrait)
 })
}
$('#camp').onclick=()=>openCamp(testing&&!hasBarracks()&&!s.recruits)
$('#return').onclick=()=>{$('#grounds').hidden=true;$('main').hidden=false;close()}
$('#era').onclick=()=>{stoneDrill=stoneDrill>=11?1:stoneDrill>=6?11:6;refreshCamp()}
$('#switch').onclick=()=>openCamp(!drill)
units.forEach((_,i)=>$('#unit'+i).onclick=()=>{
 if(drill)return
 tick()
 const b=recruitSite(s)
 const error=enlist(s,i,testing)
 if(error){campError=error;campErrorUntil=Date.now()+3200;refreshCamp();return}
 campErrorUntil=0
 if(testing&&b)while(b.training)graduate(s,b)
 persist();refreshCamp()
})
function tick(){
 const oldLevel=s.buildings[0].level,before=free(s),army=s.recruits,planned=buildingQueue(s).length
 advance(s,Date.now())
 for(const b of s.buildings)if(b.moveTo!=null&&!b.end&&s.rail){
  const path=trackChange(b,b.moveTo)
  if(!path)continue
  b.cell=b.moveTo;delete b.moveTo
  railMap=switchRail(s,path,railMap.last,s.time,railMap)
  if(mode==='detail'&&selected===b)select(b)
  note(names[b.type]+' verplaatst · spoor vrij')
  persist()
 }
 if(before!==free(s)||planned!==buildingQueue(s).length||army!==s.recruits){
  if(selected&&mode==='detail')select(selected)
  if(mode==='build')$('#build').onclick()
  note(oldLevel!==s.buildings[0].level?'Eiland uitgebreid · 8 nieuwe bouwvakken':army!==s.recruits?'Rekruut klaar':'Bouw voltooid')
 }
 drawHud()
 if(mode==='camp')refreshCamp()
 if(mode==='stock')refreshStock()
 if(mode==='detail'&&selected&&panel.querySelector('time')){
  panel.querySelector('time').textContent=clock((selected.end||selected.training)-s.time)
  if(selected.type===14)panel.querySelector('.sub').textContent=(selected.level?'Niveau '+selected.level:'Nieuwbouw')+' · '+details(selected)
 }
 if(mode==='crew'){
  if(before!==free(s)||planned!==buildingQueue(s).length)$('#crew').onclick()
  for(const time of panel.querySelectorAll('time'))time.textContent=clock(Number(time.dataset.end)-s.time)
 }
}
tick();setInterval(tick,500);setInterval(persist,5000)
addEventListener('pagehide',persist)
document.onvisibilitychange=()=>{tick();persist()}
const panelInfo={
 journal:['Opdrachten',11],menu:['Iron Isles',4],build:['Bouwen',5],port:['Haven',7],people:['Bewoners',10],
 stock:['Voorraad',9],reports:['Logboek',11],research:['Academie',11],
 settings:['Wereld & geluid',8],saves:['Je dorp beheren',11],crew:['Bouwers',10]
}
function show(m,title=''){
 if(m){followWood=false;tracking=false;note('')}
 if(m!=='preview'&&demo){demo=null;overview=false;[cx,cy,z,manualView]=savedView;bounds()}
 mode=m;placing=null;selected=null
 panel.hidden=!m;$('footer').hidden=!!m
 panel.dataset.mode=m;panel.innerHTML='';panel.scrollTop=0
 const info=panelInfo[m]
 $('#veil').hidden=!info
 $('nav').hidden=m==='preview'
 $('nav').inert=!!info
 if(info){
  panel.innerHTML='<header>'+badge(info[1])+'<div><h1>'+info[0]+'</h1><div class="sub"></div></div></header>'
  panel.querySelector('.sub').innerHTML=title
 }else panel.innerHTML=title
}
function action(label,fn,gold=false){
 const el=document.createElement('button');el.innerHTML=label;el.onclick=fn
 if(gold)el.className='gold'
 if(label==='Sluit'&&panel.querySelector('header')){
  el.className='dismiss'
  el.setAttribute('aria-label','Sluit')
  panel.querySelector('header').append(el)
 }else panel.append(el)
 return el
}
function group(className){
 const el=document.createElement('div')
 el.className=className;panel.append(el)
 return el
}
function entry(parent,art,text,sub,fn){
 const btn=action((typeof art==='number'?badge(art):'')+'<span><b>'+text+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span>',fn)
 btn.className='entry'
 parent.append(btn)
 return btn
}
let demo=null,overview=false,savedView
const close=()=>show('')
$('#veil').onclick=close
addEventListener('keydown',e=>{
 if(e.key!=='Escape')return
 if(mode==='camp')$('#return').click()
 else if(mode)close()
 else if(tracking||followWood)stopFollowing()
})
function preview(level){
 if(!demo)savedView=[cx,cy,z,manualView]
 show('preview','')
 const era=level<6?'Hout':level<11?'Steen':level<16?'Staal':'Elektriciteit'
 demo=names.map((_,type)=>({type,level,cell:[11,3,14,13,1,21,17,5,9,2,4,0,18,22,15][type]}))
 bounds()
 const steps=group('epochs')
 const prev=action('‹',()=>preview(level-1))
 prev.disabled=level===1
 prev.setAttribute('aria-label','Vorig niveau')
 steps.append(prev)
 steps.append(action(era+' · '+level+' / 20',()=>preview(level%20+1),true))
 const next=action('›',()=>preview(level+1))
 next.disabled=level===20
 next.setAttribute('aria-label','Volgend niveau')
 steps.append(next)
 action(overview?'Dorp':plotCount(level)+' vakken',()=>{overview=!overview;preview(level)})
 action('Eiland',()=>{z=0;bounds()})
 action('Terug',close)
}
const costs=b=>testing?'Onbeperkt':price(b.type,b.level).map((v,i)=>v?v+' '+resources[i].toLowerCase():'').filter(Boolean).join(' · ')
function trackChange(b,cell){
 trainPosition(s.time)
 const loading=railMap.stations[railMap.last.stop]
 if(loading){
  const c=cells[cell]
  const clearance=p=>Math.abs(p.x-c.x)+Math.abs((p.y-c.y)/railSlope)
  if(clearance(loading.mast)<99||clearance(loading.pad)<119)return
 }
 const target={...b,cell}
 const buildings=b.level?s.buildings.map(o=>o===b?target:o):[...s.buildings,target]
 return rerouteRail({...s,buildings},railMap,railMap.last)
}
function submit(b,cell){
 if(placing===b&&b.level&&cell===b.cell){close();return note('Gebouw blijft staan')}
 tick()
 const changes=cell!==b.cell&&Number.isInteger(cell)&&cell>=0&&cell<plotCount(s.land)
 if(changes&&s.buildings.some(o=>o!==b&&(o.cell===cell||o.moveTo===cell)))return note('Kies een vrije plek')
 let path
 if(changes&&s.rail&&railSites(s)){
  path=trackChange(b,cell)
  if(!path){
   if(!b.level||b.end)return note('De trein gebruikt dit vak. Wacht tot het spoor vrij is.')
   b.moveTo=cell;close();persist()
   return note('Verplaatsing gepland · zodra het spoor vrij is')
  }
 }
 const error=order(s,b,cell,testing)
 if(error)return note(error)
 if(path){
  delete b.moveTo
  railMap=switchRail(s,path,railMap.last,s.time,railMap)
 }
 close();tick();persist();note(b.end?'Bouw gestart':'Verplaatst')
}
function place(b){
 show('place','<b>'+names[b.type]+'</b><small>Tik op een vrij bouwvak</small>');placing=b
 action('Annuleren',close)
 if(!b.level)panel.insertAdjacentHTML('beforeend',' '+costs(b)+' · '+clock(buildTime(b)))
}
function clock(ms){
 const sec=Math.max(0,Math.ceil(ms/1000))
 return sec>=3600?Math.floor(sec/3600)+' u '+Math.floor(sec%3600/60)+' m':sec>=60?Math.floor(sec/60)+' m '+sec%60+' s':sec+' s'
}
function thumb(b){
 const c=document.createElement('canvas')
 c.width=216;c.height=192
 const art=c.getContext('2d')
 sprite(art,b,108,149,154)
 c.className='thumb'
 c.setAttribute('aria-hidden','true')
 return c
}
function costLine(values){
 return values.map((n,i)=>n?'<span class="price'+(s.stock[i]<n&&!testing?' short':'')+'" title="'+resources[i]+'">'+badge(i)+n+'</span>':'').join('')
}
function focusSite(b){
 manualView=true
 const pos=cells[b.cell]
 cx=pos.x;cy=pos.y
 z=Math.max(z,Math.min(w/420,h/330,1.3));bounds()
 select(b)
}
function townTask(){
 const h=s.buildings[0].level
 for(let type=1;type<names.length;type++){
  if((type!==14||h>=2)&&unlocked(s,type)&&!s.buildings.some(o=>o.type===type))
   return {text:'Plaats '+names[type].toLowerCase(),fn:()=>place({type,level:0})}
 }
 const first=s.buildings.slice(1).find(o=>!o.end&&!o.planned&&o.level<h+1&&!o.training&&!requirement(s,o))
 return first?{text:'Naar '+names[first.type].toLowerCase(),fn:()=>focusSite(first)}:null
}
function select(b){
 show('detail','<header><div><h1>'+names[b.type]+'</h1><div class="sub">'+(b.level?'Niveau '+b.level:'Nieuwbouw')+' · '+details(b)+'</div></div></header>')
 panel.querySelector('header').prepend(thumb(b))
 selected=b
 const reason=requirement(s,b)
 const task=!b.type&&reason&&!b.end&&b.level<20?townTask():null
 if(!b.type){
  const next=['','Steengroeve','Graanboerderij en kazerne','IJzermijn','Laatste houtfase','Steen'][b.level]
  const era=b.level>=16?'Elektriciteit':b.level>=11?'Industrie':b.level>=6?'Steen':'Hout'
  panel.querySelector('.sub').insertAdjacentHTML('beforeend','<small>'+era+' · '+plotCount(s.land)+' bouwvakken'+(next?' · Hierna '+next:'')+'</small>')
 }
 if(reason){
  const row=group('reason')
  row.textContent=reason
  if(b.end||b.training)row.insertAdjacentHTML('beforeend',' · <time>'+clock((b.end||b.training)-s.time)+'</time>')
 }
 const actions=group('toolrow')
 const tool=(title,fn,primary=false)=>actions.append(action(title,fn,primary))
 if(task)tool(task.text,task.fn,true)
 if(b.type&&b.level>s.buildings[0].level&&!b.end&&!b.training&&b.level<20)tool('Naar stadhuis',()=>select(s.buildings[0]),true)
 if(!reason){
  const queued=!free(s)&&!testing
  tool((queued?'In bouwrij':'Verbeter')+' · '+clock(buildTime(b))+(testing?'':'<small>'+costLine(price(b.type,b.level))+'</small>'),()=>{
   if(!queued)return submit(b)
   tick()
   const error=reserve(s,b)
   if(error)return note(error)
   persist();select(b);note(b.end?'Bouw gestart':'In de bouwrij · kosten betaald')
  },true)
 }
 if(b.end&&s.credit&&!testing)tool('Versnel bouw<small>'+clock(s.credit)+' beschikbaar</small>',()=>{
  tick()
  const used=accelerate(s,b)
  if(used){tick();persist();select(b);note(clock(used)+' bouwtijd gebruikt')}
 },true)
 if(b.moveTo!=null)tool('Verplaatsing annuleren',()=>{delete b.moveTo;persist();select(b)})
 if(b.planned)tool('Bekijk bouwrij',()=>$('#crew').onclick())
 if(testing&&(!reason||b.end))tool(b.end?'Direct klaar':'Instant upgrade',()=>{
  const started=b.end
  tick()
  if(started&&!b.end)return
  if(!b.end){
   const error=order(s,b,b.cell,true)
   if(error)return note(error)
  }
  finishTestBuild(s,b);tick();persist();select(b)
  note(names[b.type]+' · niveau '+b.level+(b.type?'':' · 8 nieuwe bouwvakken'))
 })
 if(b.type===1&&b.level)tool('Volg de houtkar',()=>{close();followWood=true;frameRoute()})
 if([1,2,4].includes(b.type)&&railSites(s))tool('Volg trein',trackTrain)
 if(b.type===13&&b.level)tool('Onderzoek',academy)
 if([5,6].includes(b.type)&&b.level)tool('Legerkamp',()=>openCamp(false))
 if(!b.end&&b.moveTo==null&&!b.planned&&b.level)tool('Verplaats',()=>place(b))
 action('Sluit',close)
}
let buildGroup=0
$('#build').onclick=()=>{
 show('build',plotCount(s.land)-s.buildings.length+' van '+plotCount(s.land)+' bouwvakken vrij')
 const tabs=group('tabs')
 ;['Dorp','Opslag','Leger'].forEach((title,i)=>{
  const button=action(title,()=>{buildGroup=i;$('#build').onclick()},buildGroup===i)
  button.setAttribute('aria-pressed',buildGroup===i)
  tabs.append(button)
 })
 action('Sluit',close)
 const cards=group('cards')
 for(const type of [[14,1,2,3,4,13],[9,10,11,12],[5,6,7,8]][buildGroup]){
  const b={type,level:0},reason=requirement(s,b)
  const {used,limit}=capacity(s,type)
  const count=used||limit?'<span class="count">'+used+'/'+limit+'</span>':''
  const info=reason||(testing?'Gratis · '+clock(buildTime(b)):costLine(price(type,0)))
  const el=action(count+'<b>'+names[type]+'</b><small>'+info+'</small>',()=>place(b))
  el.prepend(thumb(b));cards.append(el);el.disabled=!!reason
 }
 if(buildGroup===2&&s.buildings[0].level>=2)action('Muren en vallen',edgesMenu)
}
$('#hq').onclick=()=>select(s.buildings[0])
$('#crew').onclick=()=>{
 show('crew',free(s)+' van 2 bouwers vrij')
 const list=group('rows')
 for(let i=0;i<2;i++){
  const t=s.buildings.find(o=>o.end&&o.worker===i),b=t||workplace(s,i)
  if(!b)continue
  const work=entry(list,null,'Bouwer '+(i+1)+' · '+names[b.type],t?'In aanbouw · <time data-end="'+t.end+'">'+clock(t.end-s.time)+'</time>':'Werkt mee · +6 per minuut',()=>focusSite(b))
  work.prepend(thumb(b))
 }
 for(const b of buildingQueue(s)){
  entry(list,null,'Wacht '+b.planned+' · '+names[b.type],'Niveau '+(b.level+1)+' · betaald',()=>focusSite(b)).prepend(thumb(b))
 }
 if(!testing){
  group('explain').textContent='Zijn beide bouwers bezig? Zet tot drie verbeteringen in de rij bij het gebouw. Zodra er een bouwer vrijkomt, begint de volgende klus.'
  action('Opdrachten · '+clock(s.credit||0)+' bouwtijd',journal,true)
 }
 action('Sluit',close)
}
function refreshStock(){
 const r=rates(s)
 for(const el of panel.querySelectorAll('[data-resource]')){
  const i=+el.dataset.resource,limit=cap(s,i)
  el.querySelector('strong').textContent=Math.floor(s.stock[i]).toLocaleString('nl-NL')+' / '+limit.toLocaleString('nl-NL')
  el.querySelector('progress').value=s.stock[i]/limit
  el.querySelector('small').textContent='+'+Math.round(r[i])+' / min'
 }
}
$('aside').onclick=()=>{
 show('stock',testing?'Teststand · bouwen blijft gratis':'Opslag en basisproductie')
 for(let i=0;i<4;i++)if(unlocked(s,i+1)){
  const row=group('resource')
  row.dataset.resource=i
  row.innerHTML=badge(i)+'<div><b>'+resources[i]+'</b><strong></strong><progress max="1" value="0" aria-label="'+resources[i]+'"></progress></div><small></small>'
 }
 refreshStock()
 if(railSites(s)){
  const n=s.rail?.load??railSites(s)[0].level
  group('explain').textContent='Per rit reserveert de mijn '+4*n+' ijzer. De trein levert '+2*n+' hout, '+2*n+' steen en '+2*n+' ijzer.'
  action('Volg goederentrein',trackTrain,true)
 }
 action('Sluit',close)
}
$('#menu').onclick=()=>{
 show('menu',(sandbox?'Tijdelijk proefdorp':testing?'Testdorp · onbeperkte grondstoffen':'Gewoon dorp')+' · v'+release)
 const links=group('links')
 entry(links,11,'Opdrachten',milestones(s).filter(m=>m.taken).length+' / 15 · '+clock(s.credit||0)+' verdiend',journal)
 entry(links,10,'Bewoners · '+population(s),'Gezinnen en vervoer',peopleMenu)
 entry(links,8,'Wereld & geluid','Weer en muziek',settingsMenu)
 entry(links,11,'Verslagen','Gevechten en buit',reportsMenu)
 if(railSites(s))entry(links,9,'Volg goederentrein','Van mijn naar haven',trackTrain)
 if(!sandbox)entry(links,4,'Bouwfasen','Bekijk alle tijdperken',()=>preview(1))
 if(testing){
  group('kicker').textContent=sandbox?'Tijdelijk spelen':'Snel testen'
  const samples=group('samples')
  if(sandbox)samples.append(action('Proefdorp verlaten',toggleSample,true))
  else for(const [lvl,title] of [[6,'Proefdorp'],[11,'Industrieel proefdorp'],[16,'Elektrisch proefdorp · 16']]){
   const btn=action('<b>'+title+'</b>'+(lvl===16?'':'<small>Niveau '+lvl+'</small>'),()=>toggleSample(lvl))
   const previewImage=thumb({level:lvl,type:0})
   const g=previewImage.getContext('2d')
   g.clearRect(0,0,216,192);sprite(g,{level:lvl,type:0},108,149,154,lvl)
   btn.prepend(previewImage);samples.append(btn)
  }
  if(!sandbox)entry(samples,6,'Stormhart · 20','Speel de eindstrijd met een volledig leger',()=>{toggleSample(20);visit(17)}).className='entry finalTrial'
  action('Bouw een woning · 20 s',tryHouse,true)
 }
 if(!sandbox){
  const options=group('options')
  options.append(action(testing?'Naar gewoon dorp':'Naar testdorp',switchVillage),action('Dorp beheren',saveMenu))
 }
 action('Sluit',close)
}
function switchVillage(){
 if(!save(s,testing))return note('Opslaan mislukt · maak eerst een back-up')
 testing=!testing
 try{localStorage.setItem('iron-mode-'+release,testing?'test':'normal')}catch{}
 s=load(testing);builders[0]={};builders[1]={}
 close();tick();resize();note(testing?'Testdorp':'Gewoon dorp')
}
function saveMenu(){
 show('saves',testing?'Testdorp':'Gewoon dorp')
 group('explain').textContent='Je dorp wordt automatisch bewaard in deze browser. Download een back-up om verder te spelen op een ander apparaat.'
 action('Back-up',()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));a.download=(testing?'Iron-Isles-test-':'Iron-Isles-')+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 },true)
 action('Herstel',()=>$('#file').click())
 action('Nieuw dorp',()=>{
  if(confirm('Opnieuw beginnen met alleen het stadhuis en de zagerij? Exporteer eerst een back-up als je dit dorp wilt bewaren.')){
   s=fresh(Date.now());close();tick();persist();resize()
  }
 }).className='danger'
 action('Sluit',close)
}
$('#file').onchange=async e=>{
 try{const state=parse(await e.target.files[0].text())
 if(confirm('Huidige voortgang vervangen door deze back-up?')){s=state;tick();persist();close();resize()}}
 catch{note('Back-up onleesbaar')}
 e.target.value=''
}
let w,h,d,z,min,cx=770,cy=495,manualView=false
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const mapLevel=()=>demo&&overview?demo[0].level:demo?1:s.land
function bounds(){
 const scale=islandScale(mapLevel())
 min=Math.min(w/1600,h/(overview?1460:1260))/scale
 z=Math.max(min,z||min)
 const dx=Math.max(0,756*scale-w/2/z),dy=Math.max(0,460*scale-h/2/z)
 // Keep the expansion pivot fixed, including when the view is wider than the island.
 const midX=780,midY=460
 cx=clamp(cx,midX-dx,midX+dx)
 cy=clamp(cy,midY-dy,midY+dy)
}
function resize(event){
 if(event&&innerWidth===w&&innerHeight===h)return
 const fitted=z===min&&min!==undefined
 const reframe=!manualView&&!fitted&&!demo&&!tracking&&!followWood&&(w<h)!==(innerWidth<innerHeight)
 w=innerWidth;h=innerHeight;d=Math.min(devicePixelRatio,2)
 canvas.width=w*d;canvas.height=h*d
 if(!event||!z||reframe){
  manualView=false
  cx=780;cy=460
  z=Math.max(w/1536,h/1024)
  if(sandbox&&railSites(s)){
   // The demonstration opens with the freight line above the controls.
   cx=w<h?552:780;cy=w<h?535:473
   z=w<h?Math.min(h/1040,w/810):Math.min((w-48)/1230,(h-126)/635)
  }else if(s.buildings.length<=3){
   z=Math.min(z,w/700)
   cx=w<600?550:702;cy=478
  }else if(w<h){z=Math.min(z,w/800);cx=780;cy=460}
 }else if(fitted)z=0
 if(tracking)z=freightZoom()
 bounds()
}
resize();addEventListener('resize',resize)
const world=(x,y)=>({x:cx+(x-w/2)/z,y:cy+(y-h/2)/z})
function zoom(f,x=w/2,y=h/2){
 manualView=true
 const a=world(x,y);z=clamp(z*f,min,Math.max(w/1536,h/1024)*3);const b=world(x,y)
 cx+=a.x-b.x;cy+=a.y-b.y;bounds()
}
$('#fit').onclick=()=>{tracking=false;followWood=false;manualView=true;cx=780;cy=460;z=0;bounds()}
$('#plus').onclick=()=>zoom(1.3);$('#minus').onclick=()=>zoom(.77)
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.002),e.clientX,e.clientY)}
const pointers=new Map()
let start,drag,hits=[]
const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)||1}
function pick(p){return hits.find(o=>Math.abs(p.x-o.x)<o.size*.45&&p.y>o.y-o.size*.72&&p.y<o.y+o.size*.21)?.b}
canvas.onpointerdown=e=>{
 tracking=false
 canvas.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,e);start=pointers.size===1?e:null;drag=null
}
canvas.onpointermove=e=>{
 const a=pointers.get(e.pointerId);if(!a)return
 if(pointers.size>1){
 const old=span();pointers.set(e.pointerId,e);const [u,v]=pointers.values()
 zoom(span()/old,(u.x+v.x)/2,(u.y+v.y)/2);return
 }
 if(start){
 if(Math.hypot(start.x-e.x,start.y-e.y)<7)return
 if(!demo&&selected&&!selected.end&&!selected.planned&&selected.moveTo==null&&pick(world(start.x,start.y))===selected){drag=selected;place(drag)}
 start=null
 }
 if(!drag){manualView=true;followWood=false;cx-=(e.x-a.x)/z;cy-=(e.y-a.y)/z;bounds()}
 pointers.set(e.pointerId,e)
}
canvas.onpointercancel=()=>{pointers.clear();drag=start=null}
canvas.onpointerup=e=>{
 pointers.delete(e.pointerId)
 if(!start&&!drag)return
 if(followWood)followWood=false
 const p=world(e.x,e.y);start=drag=null
 if(mode==='edges')return editEdge(p)
 const dock=harborAtScale(coastScale)
 if(!placing&&!demo&&Math.hypot(p.x-dock.x,p.y-dock.y)<87)return portMenu()
 if(demo)return
 if(placing){
 const i=plots(mapLevel()).findIndex(c=>Math.abs(c.x-p.x)/104+Math.abs(c.y-p.y)/62<=1)
 submit(placing,i);return
 }
 const reserved=s.buildings.find(o=>{
  if(o.moveTo==null)return false
  const c=cells[o.moveTo]
  return Math.abs(c.x-p.x)/104+Math.abs(c.y-p.y)/62<=1
 })
 const b=reserved||pick(p);if(b)select(b);else close()
}
function oval(x,y,r,h,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,r,h,0,0,7);ctx.fill()
}
// Each atlas uses its own hand-aligned source rectangles.
const atlas={
 5:[[0,300,614,971],[0,334,640,950,1244,1619]],
 6:[[0,408,826,1254],[0,399,790,1254]],
 7:[[0,315,642,971],[0,330,646,965,1260,1619]],
 8:[[0,298,619,971],[0,335,620,917,1234,1619]],
 10:[[0,241,536,887],[0,310,602,881,1159,1465,1774]],
 9:[[0,257,566,887],[0,289,578,872,1160,1450,1774]]
}
// Ignore varying transparent margins when projecting a building onto its plot.
const frames=new Map()
function trimmed(sheet,left,top,width,height){
 const key=[sheet,left,top].join('/')
 if(!frames.has(key)){
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  const g=c.getContext('2d')
  g.drawImage(images[sheet],left,top,width,height,0,0,width,height)
  const pixels=g.getImageData(0,0,width,height).data
  let x0=width,y0=height,x1=0,y1=0
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   if(pixels[(y*width+x)*4+3]<128)continue
   x0=Math.min(x0,x);y0=Math.min(y0,y)
   x1=Math.max(x1,x);y1=Math.max(y1,y)
  }
  frames.set(key,[left+x0,top+y0,x1-x0+1,y1-y0+1])
 }
 return frames.get(key)
}
function sprite(g,b,x,y,size,hall=s.buildings[0].level){
 if(hall>=16&&[0,4,5].includes(b.type)){
  const facade=electricFacade(images[21],b.type)
  return g.drawImage(facade,x-size/2,y-size*.63,size,size*.84)
 }
 if(b.type===14)return cottage(g,b,x,y,size,hall)
 if(b.type>=6||hall>=11)return extraSprite(g,b.type,hall,x,y,size)
 const l=Math.max(1,b.level)
 const stone=hall>=6
 let sheet,col,row=b.type
 if(stone){
  sheet=l<6||l===7||l===9?10:9
  col=l<7?0:l<9?1:2
 }else if(b.type===5){
  sheet=6;col=(l-1)%3;row=Math.floor((l-1)/3)
 }else{
  const stages=[[5,0],[7,0],[7,1],[7,2],[5,2],[8,1]]
  ;[sheet,col]=stages[Math.min(l,6)-1]
 }
 const [xs,ys]=atlas[sheet]
 const bounds=sheet===10? [0,241,[545,539,530,532,532,527][row],887]:
  sheet===9?[0,[269,264,260,259,251,251][row],[578,574,565,560,558,549][row],887]:
  sheet===5?[0,300,[632,622,611,607,607][row],971]:xs
 const left=bounds[col]
 const top=ys[row],width=bounds[col+1]-left,height=ys[row+1]-top
 const frame=trimmed(sheet,left,top,width,height)
 const projectedHeight=size*frame[3]/frame[2]
 g.drawImage(images[sheet],...frame,x-size/2,y+size*.22-projectedHeight,size,projectedHeight)
}
// Prefilter small buildings once per zoom band. In particular a full
// resolution facade with hundreds of window frames shimmers at map scale.
const villageSprites=new Map()
function villageArt(b,x,y,size,level){
 const pixels=size*z*d
 if(pixels>290)return sprite(ctx,b,x,y,size,level)
 const width=pixels<=95?96:pixels<=170?176:296
 const key=[level,b.type,b.level,width].join('/')
 let image=villageSprites.get(key)
 if(!image){
  image=document.createElement('canvas')
  image.width=width+4;image.height=width*2
  const g=image.getContext('2d')
  g.imageSmoothingQuality='high'
  sprite(g,b,image.width/2,width*1.6,width,level)
  if(villageSprites.size>=96)villageSprites.delete(villageSprites.keys().next().value)
  villageSprites.set(key,image)
 }
 const extent=size*image.width/width
 ctx.drawImage(image,x-extent/2,y-1.6*size,extent,2*size)
}
// Foot lines and torso anchors keep each hand-painted pose grounded.
const feet=[230,465,699,940,1178,1411,1647]
const lefts=[0,244,465,711,948]
const poses=[0,1,1,2,3,3,2,0,0,0]
function person({x,y,face,job,time,walking,helper}){
 const row=walking?5:job
 const phase=(time*[.91,.73,.68,.62,.78,1,.85][row])%1
 const col=walking?Math.floor(time*8)%4:poses[Math.floor(phase*poses.length)]
 const left=lefts[col],bottom=feet[row]
 const top=row===0?0:feet[row-1]+(col===1?4:13)
 const anchor=[107,358,558,786][col]
 const factor=job===6?.235:.225
 ctx.save();ctx.translate(x,y);ctx.scale(.74*face,.74)
 oval(2,0,18,5,'#35261366')
 if(job===0&&!walking){
  oval(25,1,13,4,"#35261366")
  ctx.fillStyle="#743e21";ctx.fillRect(15,-5,21,6)
  ctx.fillStyle="#e49a50";ctx.fillRect(15,-7,21,3)
  ctx.fillStyle="#ffd78a";ctx.fillRect(15,-4,4,5)
  ctx.fillStyle="#a5b0b4";ctx.fillRect(25,-9,2,4)
 }
 const height=bottom-top+8
 if(helper&&!walking){
  const u=[0,444,887,1330][col],v=job===1?0:444
  const offset=[204,666,1050,1480][col]-u
  if(job===1){
   if(helper!=='forest'){oval(26,-2,11,6,'#77411d');oval(26,-6,11,4,'#edb86a');oval(26,-6,6,2,'#b67a3e')}
  }else{
   oval(26,-3,11,7,'#66616a');oval(24,-6,8,4,'#b4b1a7')
  }
  ctx.drawImage(images[12],u,v,443,443,-offset*.127,-52,56.26,56.26)
 }else ctx.drawImage(images[11],left,top,lefts[col+1]-left,height,(left-anchor)*factor,(top-bottom)*factor,(lefts[col+1]-left)*factor,height*factor)
 if(!walking&&job<5&&phase>=.4&&phase<.64){
  const u=(phase-.4)/.24
  ctx.globalAlpha=1-u
  for(let i=0;i<4;i++)oval(25+(i-1.6)*11*u,-2-(30+i*7)*u*(1-u),2,1.3,['#ffcb71','#ffdb95','#d4dbdf','#ffd64c','#ff962c'][job])
 }
 ctx.restore()
}
const builders=[{},{}]
let previousTime=0
function residents(t){
 const dt=Math.min(.1,t-previousTime);previousTime=t
 const list=[]
 const {network}=roadCache
 for(const b of s.buildings){
  const home=cells[b.cell]
  const [worker,helper]=network.posts.get(b)||[]
  if(b.type===5&&b.level&&(b.training||s.recruits)){
   const p=helper||worker
   if(p)list.push({...p,face:p.x<home.x?1:-1,job:6,unit:b.training?b.unit??0:s.troops.findIndex(n=>n>0),time:t+b.cell})
  }
  if(worker&&b.type>0&&b.type<=4&&b.level){
   list.push({...worker,face:worker.x<home.x?1:-1,job:b.type,time:t+b.cell})
  }
 }
 builders.forEach((worker,i)=>{
  const task=s.buildings.find(b=>b.end&&b.worker===i&&network.doors.has(b))
  const home=workplace(s,i)||s.buildings[0]
  const target=task||home
  const posts=network.posts.get(target)
  if(!posts)return
  const shared=!task&&i===1&&workplace(s,0)===home
  const goal=posts[shared?2:1]||posts[1]||posts[0]
  // Starting a preview or loading a different save resets the actors. A
  // changed road or a new order in this village just redirects them.
  if(worker.owner!==s){
   const start=network.posts.get(home)?.[shared?2:1]||goal
   Object.assign(worker,{...start,owner:s})
  }
  const preparing=task?.type===14&&Date.now()-task.shipment<14000
  const walking=walk(worker,goal,s.buildings,dt,network)
  if(walking&&belowTrack(worker,network.tunnels))return
  const face=goal.x<cells[target.cell].x?1:-1
  list.push({x:worker.x,y:worker.y,face:walking?worker.face||face:face,job:preparing?2:task?0:home.type,helper:!task&&home.type>0,time:t+i*1.6,walking})
 })
 return list
}

let last=-100
let coastScale=islandScale(mapLevel()),growthStart=0,fromScale=coastScale,targetScale=coastScale
function terrainScale(level,t){
 const goal=islandScale(level)
 if(demo||goal<targetScale)coastScale=fromScale=targetScale=goal
 if(targetScale!==goal){
  fromScale=coastScale;targetScale=goal;growthStart=t
 }
 const u=clamp((t-growthStart)/1.4,0,1)
 coastScale=fromScale+(targetScale-fromScale)*u*u*(3-2*u)
 return coastScale
}
// Mirror a patch of open water so the ocean extends beyond the island art.
const oceanTile=document.createElement('canvas')
oceanTile.width=440;oceanTile.height=156
const sea=oceanTile.getContext('2d')
for(const sx of [-1,1])for(const sy of [-1,1]){
 sea.setTransform(sx,0,0,sy,220,78)
 sea.drawImage(images[0],1316,0,220,78,0,0,220,78)
}
const ocean=ctx.createPattern(oceanTile,'repeat')
const coast=document.createElement('canvas')
coast.width=1536;coast.height=1024
const shore=coast.getContext('2d')
shore.drawImage(images[0],0,0)
shore.globalCompositeOperation='destination-in'
for(const [x,y] of [[1536,0],[0,1024]]){
 const mask=shore.createLinearGradient(0,0,x,y)
 mask.addColorStop(0,'transparent');mask.addColorStop(.035,'black')
 mask.addColorStop(.965,'black');mask.addColorStop(1,'transparent')
 shore.fillStyle=mask;shore.fillRect(0,0,1536,1024)
}
function villageMeter(x,y,width,fill,color){
 ctx.save();ctx.translate(x,y)
 ctx.fillStyle='#153034';ctx.strokeStyle='#e3b46b';ctx.lineWidth=1.5
 ctx.beginPath();ctx.roundRect(-width/2,-4,width,8,4);ctx.fill();ctx.stroke()
 if(fill>0){
  ctx.fillStyle=color;ctx.beginPath()
  ctx.roundRect(-width/2+2,-2,(width-4)*fill,4,2);ctx.fill()
 }
 ctx.restore()
}
function siteClock({x,y,size,b}){
 const left=(b.end||b.training)-s.time
 const whole=b.end?buildTime(b):units[b.unit??0].seconds*1000
 ctx.save();ctx.translate(x,y-size*.56)
 ctx.scale(clamp(1/z,.68,1.58),clamp(1/z,.68,1.58))
 ctx.font='bold 13px system-ui';ctx.textAlign='center'
 const text=clock(left),width=Math.max(56,Math.ceil(ctx.measureText(text).width)+19)
 ctx.fillStyle='#0a292ef5';ctx.strokeStyle='#ecca86';ctx.lineWidth=1.2
 ctx.beginPath();ctx.roundRect(-width/2,-17,width,28,8);ctx.fill();ctx.stroke()
 ctx.fillStyle='#ffedbd';ctx.fillText(text,0,0)
 ctx.fillStyle='#3c5252';ctx.fillRect(-width/2+6,4,width-12,3)
 ctx.fillStyle=b.end?'#ffc157':'#73dbc2'
 ctx.fillRect(-width/2+6,4,(width-12)*clamp(1-left/whole,0,1),3)
 ctx.restore()
}
function plotHighlight(x,y,focus,blocked,newLand){
 ctx.save();ctx.translate(x,y)
 const tint=focus?'#ffe18b':blocked?'#dfbfa1':newLand?'#ffcf68':'#baffeb'
 const width=clamp(1/z,.9,2.4)
 ctx.beginPath();ctx.moveTo(0,-58);ctx.lineTo(98,0);ctx.lineTo(0,58);ctx.lineTo(-98,0);ctx.closePath()
 ctx.fillStyle=focus?'#ffcc4129':blocked?'#56251924':newLand?'#e4a12650':'#0a534a62'
 ctx.fill();ctx.strokeStyle='#11393591';ctx.lineWidth=width*(focus?5:3);ctx.stroke()
 ctx.strokeStyle=tint;ctx.lineWidth=width*(focus?2:1);ctx.stroke()
 if(focus){
  ctx.lineWidth=width*3;ctx.lineJoin='round'
  for(const s of [-1,1]){
   ctx.beginPath();ctx.moveTo(s*77,-12);ctx.lineTo(s*98,0);ctx.lineTo(s*77,12);ctx.stroke()
   ctx.beginPath();ctx.moveTo(-21,s*46);ctx.lineTo(0,s*58);ctx.lineTo(21,s*46);ctx.stroke()
  }
 }else if(!blocked){
  oval(0,0,14,14,'#1139359c')
  ctx.lineWidth=width*1.6;ctx.lineCap='round'
  ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(7,0);ctx.moveTo(0,-7);ctx.lineTo(0,7);ctx.stroke()
 }
 ctx.restore()
}
function frame(t){
 requestAnimationFrame(frame)
 if(t-last<(pointers.size?12:40))return
 last=t;t/=1000
 if(campaign)return paintCampaign(t)
 if(mode==='camp')return drawCamp(ctx,images,w,h,d,t,drill?demoTroops:s.troops,drill?stoneDrill:s.buildings[0].level)
 const trainState=!demo&&s.rail&&railSites(s)?trainPosition():null
 if(tracking&&trainState){
  const {car,engine}=trainState.stock
  const quay=railMap.stops[3]
  const remaining=Math.hypot(car.x-quay.x,(car.y-quay.y)/railSlope)
  const dockPan=clamp(1-remaining/230,0,1)
  const nearDock=dockPan*dockPan*(3-2*dockPan)
  cx=car.x*.65+engine.x*.35+56*nearDock
  cy=car.y*.65+engine.y*.35-36+56*nearDock
 }
 bounds()
 ctx.setTransform(d*z,0,0,d*z,d*(w/2-cx*z),d*(h/2-cy*z))
 const land=mapLevel(),level=demo?demo[0].level:s.buildings[0].level,scale=terrainScale(land,t)
 ctx.save();ctx.translate(780,460);ctx.scale(scale,scale);ctx.translate(-780,-460)
 if(scale!==targetScale||w>=1512*scale*z||h>=920*scale*z){
  ctx.fillStyle='#064a65'
  const pad=Math.ceil(Math.max(w,h)/(scale*z))
  ctx.fillRect(-pad,-pad,1536+2*pad,1024+2*pad)
  ctx.save()
  const fade=ctx.createRadialGradient(768,512,500,768,512,1380)
  fade.addColorStop(0,'#006584');fade.addColorStop(1,'#032c4a')
  ctx.fillStyle=fade;ctx.fillRect(-pad,-pad,1536+2*pad,1024+2*pad)
  ctx.globalAlpha=.38;ctx.fillStyle=ocean;ctx.fillRect(-pad,-pad,1536+2*pad,1024+2*pad)
  ctx.restore()
  ctx.drawImage(coast,0,0)
 }else ctx.drawImage(images[0],0,0,1536,1024)
 for(let i=0;i<100;i++){
 const x=i*149%1536,y=840+i*73%180
 if(y<955&&x<940)continue
 oval(x+6*Math.sin(t+i),y,7*Math.abs(Math.sin(t*1.6+i)),1.6,'#ffffff90')
 }
 for(const [x,y] of [[275,627],[1170,216],[449,796],[1252,652]])palm(x,y,t)
 for(let i=0;i<30;i++)oval(440+i%9*3,207+(i*17+t*96)%57,1.3,5,'#ddffff77')
 ctx.restore()
 if(trainState)drawRailPier(ctx,railMap)
 if(!demo)drawCoast(scale,t)
 if(!demo)for(const b of s.buildings)terrainPad(b)
 if(placing||overview){
 const dock=harborAtScale(scale)
 ctx.save();ctx.translate(dock.x,dock.y);ctx.scale(1/z,1/z)
 ctx.fillStyle='#102732ee';ctx.strokeStyle='#edc675';ctx.lineWidth=1.5
 ctx.beginPath();ctx.roundRect(-41,-14,82,28,12);ctx.fill();ctx.stroke()
 ctx.textAlign='center';ctx.font='bold 13px system-ui';ctx.fillStyle='#ffe1a0';ctx.fillText('Haven',0,5)
 ctx.restore()
 }
 if(placing||overview)plots(land).forEach((c,i)=>{
  const blocked=(demo||s.buildings).some(b=>b.cell===i||b.moveTo===i)
  plotHighlight(c.x,c.y,placing?.cell===i,blocked,i>=plotCount(land-1)&&land>1)
 })
 journeyText=''
 const transport=demo?[]:woodRoute(t)
 if(trainState){
  drawTrackbed(ctx,railMap)
  for(const b of s.buildings)if(b.moveTo!=null){
   const c=cells[b.moveTo]
   plotHighlight(c.x,c.y,true,true,false)
   paintBadge(ctx,5,c.x,c.y-48,36)
  }
 }
 if(!demo)drawEdges(mode==='edges')
 if(selected&&reach(selected)){
  ctx.save()
  const loc=cells[selected.cell],range=reach(selected)
  const aura=ctx.createRadialGradient(loc.x,loc.y,range*.62,loc.x,loc.y,range)
  aura.addColorStop(0,'#2fb79f0a');aura.addColorStop(1,'#30ae9e52')
  ctx.beginPath();ctx.arc(loc.x,loc.y,range,0,Math.PI*2);ctx.fillStyle=aura;ctx.fill()
  ctx.lineWidth=4;ctx.strokeStyle='#103a369c';ctx.stroke()
  ctx.setLineDash([14,6]);ctx.strokeStyle='#ffe1a3';ctx.lineWidth=2;ctx.stroke()
  ctx.restore()
 }
 hits=(demo||s.buildings).map(b=>({...cells[b.cell],b,size:b.type?154:190})).sort((a,b)=>a.y-b.y)
 if(trainState)transport.push(...freightScene(ctx,images[27],railMap,trainState,level,t))
 const scene=demo?hits:[...hits,...transport,...residents(t)].sort((a,b)=>a.y-b.y)
 for(const item of scene){
 if(item.draw){item.draw();continue}
 if(item.job===6){villageSoldier(ctx,images,level,item.unit,item.x,item.y,t);continue}
 if(!item.b){person(item);continue}
 const {x,y,size,b}=item
 oval(x+2,y+size*.095,size*.41,size*.135,'#28190977')
 if(selected===b)plotHighlight(x,y,true,false,false)
 ctx.globalAlpha=b.level?1:.6
 if(b.type===14&&b.end)sprite(ctx,b,x,y,size,level)
 else villageArt(b,x,y,size,level)
 if(!demo)animateSite(b,x,y,t)
 ctx.globalAlpha=1
 }
 hits.reverse()
 if(!demo)ambience(t,trainState)
 for(const item of hits)if(item.b.end||item.b.training)siteClock(item)
 if(tracking&&trainState)journeyText=railCaption(trainState)
 if(journeyText!==journeyLabel.textContent){
  journeyLabel.textContent=journeyText
  journey.hidden=!journeyText
 }
 if(journey.classList.contains('freight')!==tracking)journey.classList.toggle('freight',tracking)
 const automatic=!tracking&&!followWood
 if(journeyStop.hidden!==automatic)journeyStop.hidden=automatic

}
// EXPEDITION
requestAnimationFrame(frame)
requestAnimationFrame(()=>{$('#intro').style.opacity=0;setTimeout(()=>$('#intro')?.remove(),340)})

// Village extensions
function details(b){
 if(b.type===14&&b.end)return b.delivered?'Planken geleverd · timmerwerk':'De houtkar is onderweg'
 if(b.type===14)return b.level?family(b,s.time)+' / '+(3+b.level)+' bewoners · +3 hout/min':'Houtlevering onderweg'
 if(!b.type)return population(s)+' bewoners · Basisopslag · '+cap(s)
 if(b.type===4&&railSites(s)?.[0]===b)return 'Per rit naar de trein · '+4*b.level+' ijzer'
 if(b.type<=4)return Math.round(output(s,b)*10)/10+' '+resources[b.type-1].toLowerCase()+' per minuut'
 if(b.type<=6)return s.recruits+' / '+housing(s)+' soldaten'
 if(b.type<=8)return 'Bereik · '+reach(b)
 if(b.type<=12)return resources[b.type-9]+' · '+Math.floor(s.stock[b.type-9])+' / '+cap(s,b.type-9)
 return 'Onderzoeksrang '+Math.min(5,b.level)
}
function toggleSample(level){
 if(!sandbox){
  persist();originalVillage=s;sandbox=true;s=sampleVillage([11,16,20].includes(level)?level:6)
  if(s.land>=11){
   const count=6+s.land*2,third=Math.floor(count/3)
   s.troops=[count-2*third,third,third];s.recruits=count
   s.research.fill(s.land>=16?5:3)
  }
  if(s.land===20){
   s.troops=[27,9,10]
   s.won=missions.slice(0,-1).map(m=>m.id);s.charted=missions.length
   s.fleet=[0,1,2];s.flagship=2
   s.repulsed=s.won.filter(id=>id%3===2)
  }
 }else{
  s=originalVillage;sandbox=false
 }
 close();tick();cx=780;cy=460;resize()
 note(!sandbox?'Testdorp hersteld':railSites(s)?'Proefdorp · volg de trein via het menu':'Proefdorp · tijdelijk · tik op Haven')
}
function academy(){
 show('research',s.medals+' medailles · '+(testing?'Gratis onderzoeken':'1 medaille per rang'))
 const list=group('links')
 discoveries.forEach((name,i)=>{
  const l=s.research[i]
  const btn=entry(list,null,name+' · '+l+'/5',i===3?'+10% productie':'+22% kracht',()=>{
   const error=learn(s,i,testing)
   if(error)return note(error)
   tick();persist();academy()
  })
  btn.disabled=l>=5
  if(!testing&&l<5)btn.querySelector('span').insertAdjacentHTML('beforeend','<small>'+costLine(researchPrice(l))+'</small>')
 })
 action('Sluit',close)
}
function journal(){
 const items=milestones(s)
 show('journal',items.filter(m=>m.taken).length+' / '+items.length+' behaald · '+clock(s.credit||0)+' beschikbaar')
 group('explain').textContent='Verdien bouwtijd door te spelen. Tik tijdens de bouw op een gebouw en kies Versnel bouw. Ongebruikte tijd blijft bewaard.'
 const list=group('rows')
 const activity=patrol(s)
 if(activity)entry(list,9,'Dagpatrouille · '+islands[activity.id],'Win vandaag opnieuw voor '+activity.minutes+' min',()=>visit(activity.id))
 if(s.voyage&&!tradeRemaining(s))entry(list,7,'Handelsbrik lossen','Haal bouwtijd op',()=>tradeOffice())
 if(raidDue(s)!=null)entry(list,6,'Tegenaanval','Bescherm je stadhuis',raidBrief)
 if(nextWave(s))entry(list,7,'Stormvloot · golf '+nextWave(s),'Beste golf · '+(s.record||0),startWave)
 if(dismissedGuides.has(s))entry(list,8,'Tips aanzetten','Toon het volgende doel',()=>{dismissedGuides.delete(s);close();drawHud()})
 for(const m of items.sort((a,b)=>(a.taken-b.taken)||(b.done-a.done))){
  const ready=m.done&&!m.taken
  const el=entry(list,null,m.name,m.taken?'Voltooid':ready?'Haal '+m.minutes+' min bouwtijd op':m.task+' · '+m.minutes+' min',()=>{
   const reward=earn(s,m.id)
   if(reward){persist();drawHud();journal();note('+'+reward+' min bouwtijd')}
  })
  el.disabled=!ready
  if(ready)el.classList.add('claim')
 }
 action('Sluit',close)
}
function reportsMenu(){
 show('reports',s.medals+' medailles')
 const list=group('rows')
 for(const text of s.reports){
  const line=document.createElement('div')
  const [name,result,...rest]=text.split(' · ')
  const heading=document.createElement('b'),outcome=document.createElement('strong')
  heading.textContent=name;outcome.textContent=result||''
  outcome.className=result==='Gewonnen'?'won':'lost'
  line.append(outcome,heading)
  const sub=document.createElement('small');sub.textContent=rest.join(' · ')
  line.append(sub);list.append(line)
 }
 if(!s.reports.length){
  group('explain').textContent='Je hebt nog geen gevechten gespeeld. Oefen de verdediging van je dorp of kies een eiland op de wereldkaart.'
  action('Naar de haven',portMenu,true)
 }
 action('Sluit',close)
}
function settingsMenu(){
 show('settings','Kies het weer en het moment van de dag')
 const tabs=group('tabs')
 for(const [i,name] of ['Dagcyclus','Zon','Nacht','Regen'].entries()){
  const b=action(name,()=>{weather=i;try{localStorage.setItem('iron-weather',i)}catch{}settingsMenu()},i===weather)
  b.setAttribute('aria-pressed',i===weather);tabs.append(b)
 }
 action(soundOn?'Geluid uit':'Geluid aan',toggleSound)
 action('Sluit',close)
}
function tile(g,sheet,col,row,x,y,width){
 const [xs,ys]=sheet===16?[[0,334,629,926,1280,1619],[0,316,623,971]]:
 sheet===17?[[0,362,724,1086],[0,355,704,1068,1448]]:
 [[0,512,1024,1536],[0,500,1024]]
 const rect=trimmed(sheet,xs[col],ys[row],xs[col+1]-xs[col],ys[row+1]-ys[row])
 const height=width*rect[3]/rect[2]
 g.drawImage(images[sheet],...rect,x-width/2,y+width*.21-height,width,height)
}
function extraSprite(g,type,hall,x,y,size){
 if(type<=5)return tile(g,18,type%3,Math.floor(type/3),x,y,size)
 const age=hall<6?0:hall<11?1:2
 tile(g,16,type===13?4:Math.min(3,type-6),age,x,y,size)
 if(type>=9&&type<=12)paintBadge(g,type-9,x+size*.22,y+size*.08,size*.24)
}
function animateSite(b,x,y,t){
 if(b.end&&b.type!==14){
  ctx.save();ctx.translate(x,y)
  function beam(x0,y0,x1,y1,width){
   ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1)
   ctx.lineWidth=width;ctx.strokeStyle='#603820';ctx.stroke()
   ctx.lineWidth=width*.56;ctx.strokeStyle='#c48c4c';ctx.stroke()
  }
  for(const side of [-1,1]){
   const u=side*64
   beam(u,10,u,-75,6)
   beam(u,10,u-side*26,-45,4)
   beam(u+side*8,-46,u-side*34,-46,8)
   for(let i=0;i<3;i++){
    ctx.fillStyle='#ebcc8d';ctx.fillRect(u-4,-44+i*2,8,1)
   }
  }
  for(const u of [-57,-40])beam(u,18,u+14,-53,4)
  for(let i=0;i<6;i++)beam(-56+i*2,12-i*11,-40+i*2,12-i*11,3)
  ctx.restore()
 }
 if(!b.level)return
 const hall=s.buildings[0].level
 if(b.type===7)villageSoldier(ctx,images,hall,1,x,y-94,t)
 if(b.type===6){
  const sheet=images[hall>=11?19:hall>=6?15:14]
  soldier(ctx,sheet,3,1,x+51,y+26,37)
  if(s.troops[1])soldier(ctx,sheet,1,Math.floor(t*2)%4,x-59,y+19,34)
  if(s.troops[0])soldier(ctx,sheet,0,Math.floor(t*2)%4,x-55,y+45,33)
  for(let i=0;i<Math.min(3,s.troops[2]);i++)soldier(ctx,sheet,2,Math.floor(t*7)%4,x+28*i-18+Math.sin(t)*10,y+47,34,Math.cos(t)>0?1:-1)
 }
 if(b.type>=9&&b.type<=12){
  const i=b.type-9
  villageMeter(x,y+30,70,clamp(s.stock[i]/cap(s,i),0,1),['#f5a85b','#a5d7e6','#ffe474','#e28466'][i])
 }
 if(hall>10&&[1,2,4,8].includes(b.type)){
  for(let i=0;i<5;i++){
   const k=(t*.38+i/5)%1
   oval(x+25*k,y-105-k*57,4+k*10,5+k*9,'rgba(250,237,204,'+(1-k)*.42+')')
  }
 }
}
function drawCoast(scale,t){
 const p=harborAtScale(scale),hall=s.buildings[0].level
 tile(ctx,17,hall<6?0:hall<11?1:2,0,p.x,p.y,174)
 sailingShip(p.x-132+Math.sin(t*.52)*26,p.y+96+Math.cos(t*2)*4,112)
}
function edgesMenu(){
 if(s.buildings[0].level<2)return note('Verdediging vanaf stadhuis 2')
 show('edges','Tik op een vakrand<br>')
 for(const [kind,name] of Object.entries({wall:'Muur',gate:'Poort',trap:'Val',remove:'Wissen'})){
  const cost=edgeCost[kind]
  action(name+(cost?'<small>'+cost[0]+' hout · '+cost[1]+' steen</small>':''),()=>{wallTool=kind;edgesMenu()},wallTool===kind)
 }
 action('Klaar',close)
}
function editEdge(p){
 let best=Infinity,chosen
 for(const [key,[[x,y],[u,v]]] of wallEdges(s.land)){
  const score=Math.hypot(p.x-(x+u)/2,p.y-(y+v)/2)
  if(score<best){best=score;chosen=key}
 }
 if(best>54)return note('Tik op het midden van een rand')
 const error=fortify(s,chosen,wallTool,testing)
 if(error)return note(error)
 persist();tick()
}
// Cache the six small fortification paintings. Both slope directions use
// the same texture in reverse, so the courses meet on shared plot corners.
const ramparts=new Map()
function fortSegment(kind,masonry){
 const c=document.createElement('canvas')
 c.width=272;c.height=296
 const g=c.getContext('2d')
 g.scale(2,2);g.translate(16,70)
 const slope=62/104
 const box=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)}
 const tip=(x,y,w,h,fill)=>{
  g.fillStyle=fill;g.beginPath();g.moveTo(x,y);g.lineTo(x+w/2,y-h);g.lineTo(x+w,y);g.fill()
 }
 const disk=(x,y,w,h,fill)=>{
  g.fillStyle=fill;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()
 }
 if(kind==='trap'){
  disk(52,31,26,13,'#63512e');disk(52,31,24,11,'#aa803e');disk(52,31,22,10,'#311f15')
  for(let i=0;i<7;i++){
   const x=34+i%4*10+(i>3?5:0),y=29+(i>3?8:0),h=14+(i%3)*3
   tip(x-1,y,8,h+2,'#432d1d');tip(x,y,6,h,masonry?'#91a9b0':'#b36b26')
   tip(x,y-4,5,h-3,masonry?'#e1f3ea':'#ffe095')
  }
  return c
 }
 const gate=kind==='gate'
 g.save();g.transform(1,slope,0,1,0,0)
 box(-3,-4,110,15,'#2d210f44')
 for(const [x,width] of gate?[[0,30],[74,30]]:[[0,104]]){
  g.save();g.beginPath();g.rect(x,-50,width,57);g.clip()
  box(0,-29,104,34,'#4e392d')
  if(masonry){
   for(let j=0;j<4;j++)for(let i=-1;i<7;i++){
    const u=i*18+j%2*9,v=-27+j*8
    box(u,v,17,7,['#c8af84','#b59c76','#d8c299','#ae9674'][(i+j*3+4)%4])
    box(u,v,17,1.3,'#f5dca3');box(u+15,v+1,2,6,'#75533c5f')
   }
   box(0,-30,104,4,'#ffe7b0')
   for(let i=0;i<104;i+=19){
    box(i,-38,11,8,'#5b402c');box(i,-37,10,7,'#c7af86');box(i,-38,10,3,'#fce5b5')
   }
  }else{
   for(let i=0;i<104;i+=8){
    const y=-29+(i%3)*2
    box(i,y,7,32,'#995020');box(i+1,y,2,32,'#cb8239')
    tip(i,y,7,10,'#6d411e');tip(i+1,y,5,8,'#f1bc64')
   }
   for(const y of [-20,-5]){
    box(0,y,104,5,'#512a18');box(0,y,104,1,'#da9e4b')
    for(let i=3;i<104;i+=8)box(i,y+2,1.6,1.6,'#d7aa69')
   }
  }
  g.restore()
 }
 if(gate){
  box(21,-47,62,12,'#52321c');box(21,-46,62,9,'#b5762f')
  box(22,-45,60,2,'#ffd978');box(22,-42,60,4,'#0e404c')
  for(let i=32;i<74;i+=6)tip(i,-36,5,-5,'#564335')
 }
 g.restore()
 for(const px of gate?[26,78]:[0,104]){
  const y=px*slope,h=gate?46:32,r=gate?9:6
  box(px-r,y-h,r*2,h+4,masonry?'#825f42':'#653819')
  box(px-r+1,y-h,r*1.1,h+3,masonry?'#d9b786':'#b9712e')
  for(let j=y-h+5;j<y;j+=masonry?8:22){
   box(px-r,j,2*r,1.5,'#603421af');box(px-r,j+2,r*1.2,1,'#f3cd81')
  }
  disk(px,y-h,r+1,r*.48,'#493524');disk(px,y-h-2,r+1,r*.5,masonry?'#f7daa3':'#d99b58')
  if(gate){
   tip(px-r-3,y-h-1,r*2+6,13,'#194354');tip(px-r-3,y-h-1,r*2+4,10,'#337081')
   disk(px,y-h-14,2.4,2.6,'#ffc554')
  }
 }
 return c
}
function barrier(x,y,u,v,kind){
 const masonry=s.buildings[0].level>=6,key=kind+Number(masonry)
 if(!ramparts.has(key))ramparts.set(key,fortSegment(kind,masonry))
 ctx.save();ctx.translate(y<v?x:u,Math.min(y,v))
 ctx.scale(y<v?1:-1,1)
 ctx.drawImage(ramparts.get(key),-16,-70,136,148);ctx.restore()
}
let edgeLevel,edgeList
function drawEdges(edit){
 if(edgeLevel!==s.land){edgeLevel=s.land;edgeList=wallEdges(edgeLevel)}
 ctx.save()
 for(const [key,[[x,y],[u,v]]] of edgeList){
  if(s.walls[key])barrier(x,y,u,v,s.walls[key])
  if(edit){
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v)
   ctx.strokeStyle='#1b3c39a0';ctx.lineWidth=4;ctx.stroke()
   ctx.strokeStyle='#ffedb9dc';ctx.lineWidth=1.5;ctx.stroke()
   const px=(x+u)/2,py=(y+v)/2
   oval(px,py,10,8,'#10373c')
   oval(px,py,8,6,s.walls[key]?'#ad692b':'#ffd675')
   oval(px,py,4,3,s.walls[key]?'#ffe9b9':'#7b501f')
  }
 }
 ctx.restore()
}
function ambience(t,trainState){
 const night=weather===2?1:weather===0?Math.max(0,-Math.cos(t*.032)):0
 ctx.save();ctx.setTransform(d,0,0,d,0,0)
 if(night){
  ctx.globalAlpha=night
  const dusk=ctx.createLinearGradient(0,0,w,h)
  dusk.addColorStop(0,'#1c255985');dusk.addColorStop(.52,'#0b214f91');dusk.addColorStop(1,'#0e1743aa')
  ctx.fillStyle=dusk;ctx.fillRect(0,0,w,h)
  for(const b of s.buildings){
   if(!b.level)continue
   const c=cells[b.cell],px=w/2+(c.x-cx)*z,py=h/2+(c.y-cy)*z
   if(px<-120*z||px>w+120*z||py<-120*z||py>h+170*z)continue
   const phase=t*3.1+b.cell
   const brightness=.82+.08*Math.sin(phase)+.06*Math.sin(3.9*phase)
   ctx.globalAlpha=night*brightness
   if(s.buildings[0].level>=16)illuminateFacade(ctx,b.type,px,py,(b.type?154:190)*z)
   const x=px+(b.cell%2?1:-1)*56*z,y=py+16*z
   const pool=ctx.createRadialGradient(x,y,0,x,y,38*z)
   pool.addColorStop(0,'#ffb33773');pool.addColorStop(1,'#ff8e0000')
   ctx.fillStyle=pool;ctx.fillRect(x-38*z,y-38*z,76*z,76*z)
   ctx.fillStyle='#3d2921';ctx.fillRect(x-1.6*z,y-21*z,3.2*z,24*z)
   ctx.fillRect(x-5*z,y-23*z,10*z,11*z)
   const light=ctx.createRadialGradient(x,y-18*z,0,x,y-18*z,24*z)
   light.addColorStop(0,'#ffef88');light.addColorStop(.23,'#ffab3690');light.addColorStop(1,'#ff700000')
   ctx.fillStyle=light;ctx.fillRect(x-24*z,y-42*z,48*z,48*z)
   ctx.fillStyle='#fff5b4';ctx.fillRect(x-2.8*z,y-21*z,5.6*z,7*z)
  }
  if(trainState){
   ctx.globalAlpha=night
   const e=trainState.stock.engine
   for(const p of [...railMap.stations.map(({mast})=>({x:mast.x,y:mast.y-71})),
    {x:e.x+e.ux*49,y:e.y+e.uy*49*railSlope-16}]){
    const x=w/2+(p.x-cx)*z,y=h/2+(p.y-cy)*z
    const light=ctx.createRadialGradient(x,y,0,x,y,15*z)
    light.addColorStop(0,'#fffada');light.addColorStop(.16,'#ffe59c');light.addColorStop(1,'#ffb31000')
    ctx.fillStyle=light;ctx.fillRect(x-16*z,y-16*z,32*z,32*z)
   }
  }
  ctx.globalAlpha=1
 }
 if(weather===3){
  ctx.fillStyle='#263a6138';ctx.fillRect(0,0,w,h)
  ctx.strokeStyle='#d2f3ff78';ctx.lineWidth=1;ctx.beginPath()
  for(let i=0;i<170;i++){
   const x=(i*317+t*94)%w,y=(i*213+t*(390+i%11*12))%h
   ctx.moveTo(x,y);ctx.lineTo(x+3,y+15)
  }
  ctx.stroke()
 }else if(night<.55){
  ctx.globalAlpha=1-night/.55
  for(let i=0;i<4;i++){
   const x=(t*27+i*29)%(w+160)-70,y=h*.23+Math.sin(i*1.14)*14+7*Math.sin(i+t)
   const flap=4.5*Math.sin(t*4.8+i*2)
   ctx.lineCap='round';ctx.strokeStyle='#303422bc';ctx.lineWidth=1.4;ctx.beginPath()
   ctx.moveTo(x-7,y+flap);ctx.quadraticCurveTo(x-3,y-3,x,y)
   ctx.quadraticCurveTo(x+3,y-3,x+7,y+flap);ctx.stroke()
  }
 }
 ctx.restore()
}
function tone(hz,seconds,gain){
 if(!soundOn)return
 const o=ambient.createOscillator(),v=ambient.createGain(),now=ambient.currentTime
 o.type='sine';o.frequency.value=hz;v.gain.setValueAtTime(gain,now)
 v.gain.exponentialRampToValueAtTime(.0001,now+seconds)
 o.connect(v);v.connect(ambient.destination);o.start();o.stop(now+seconds)
}
let musicTimer
function toggleSound(){
 ambient??=new AudioContext()
 ambient.resume()
 soundOn=!soundOn
 clearInterval(musicTimer)
 if(soundOn){
  let i=0
  musicTimer=setInterval(()=>{
   if(document.hidden)return
   const root=[146.83,110,130.81,98][Math.floor(i/8)%4]
   if(i%4===0)tone(root,1.8,.048)
   tone(root*[2,3,2.5,4,3.75,2.5,3,2.25][i++%8],.68,.026)
  },360)
 }
 settingsMenu()
}
document.addEventListener('click',()=>tone(550,.09,.04))

// Expeditions and raids
const theatre=$('#theatre'),commands=$('#commands')
let chosen=0,wave=0,formation=[0,0,0],aiming=false,combatScale=1
function portMenu(){
 show('port',s.won.length+' / '+missions.length+' eilanden · '+totalStars(s)+' / 54 sterren')
 const fleet=activeShip(s)
 const links=group('harborLinks')
 entry(links,9,'Wereldkaart',chapters[missions[Math.min(17,frontier(s))].chapter].name,()=>visit(Math.min(17,frontier(s))))
 entry(links,7,'Scheepswerf',fleet==null?s.voyage?'Handelsbrik bezet':'Bouw een schip':vessels[fleet].name,()=>yard(fleet??0))
 const links2=group('links')
 if(s.won.length){
  const label=!s.voyage?'Ruil voorraad voor bouwtijd':tradeRemaining(s)?'Route · '+islands[tradeRoutes[s.voyage.route].id]:'Schip lossen'
  const trade=entry(links2,7,'Handelsroutes',label,()=>tradeOffice())
  if(s.voyage&&!tradeRemaining(s))trade.classList.add('claim')
 }
 if(nextWave(s))entry(links2,7,'Stormvloot','Golf '+nextWave(s),startWave)
 if(raidDue(s)!=null)entry(links2,6,'Tegenaanval','Verdedig je stadhuis',raidBrief).classList.add('claim')
 if(patrol(s))entry(links2,9,'Dagpatrouille',islands[patrol(s).id]+' · +'+patrol(s).minutes+' min',()=>visit(patrol(s).id))
 entry(links2,6,'Verdediging testen','Oefen op eigen terrein',()=>startBattle(-1,1))
 entry(links2,11,'Verslagen','Bekijk je resultaten',reportsMenu)
 if(railSites(s))entry(links2,5,'Volg goederentrein','Laden en lossen',trackTrain)
 if(testing&&!sandbox)entry(links2,4,'Proefdorp','14 soldaten aan boord',toggleSample)
 action('Sluit',close)
}
$('#port').onclick=portMenu
function command(label,fn,gold=false){
 const el=document.createElement('button')
 el.textContent=label;el.onclick=fn
 if(gold)el.className='gold'
 commands.append(el)
 return el
}
function stage(title){
 close()
 $('main').hidden=true
 theatre.hidden=false
 $('#headline').textContent=title
 $('#atlas').replaceChildren()
 theatre.dataset.scene=''
 $('#orders').textContent=''
 commands.replaceChildren()
 worldButtons=[]
 $('#home').disabled=false
}
function goHome(){
 if(campaign?.mode==='fight'){const b=campaign.battle;b.finished=true;b.win=false;settle(s,b)}
 campaign=null;theatre.hidden=true;$('main').hidden=false;close();tick();persist()
}
$('#home').onclick=()=>{
 if(campaign?.mode==='fight')return pauseFight()
 goHome()
}
theatre.addEventListener('keydown',e=>{
 if(campaign?.mode==='map'&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault()
  chosen=(chosen+(e.key==='ArrowRight'?1:-1)+missions.length)%missions.length
  openWorld()
  commands.firstChild.focus()
 }
})
addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!campaign)return
 if(campaign.mode==='fight'){
  if(campaign.paused)commands.firstChild.click()
  else if(aiming)commands.firstChild.click()
  else pauseFight()
 }else if(campaign.mode==='landing')manifest()
 else if(['manifest','recon'].includes(campaign.mode))openWorld()
 else goHome()
})
function visit(id){
 chosen=id;openWorld()
}
function atlasButton(parent,label,aria,fn){
 const button=document.createElement('button')
 button.setAttribute('aria-label',aria);button.textContent=label;button.onclick=fn
 parent.append(button);return button
}
function starStrip(value){
 return '<span class="starStrip" aria-label="'+value+' van 3 sterren">'+'★'.repeat(value)+'<i>'+'★'.repeat(3-value)+'</i></span>'
}
function openWorld(){
 const m=missions[chosen],section=chapters[m.chapter]
 stage(section.name)
 campaign={mode:'map'}
 theatre.dataset.scene='map'
 aiming=false;wave=0
 const atlas=$('#atlas')
 for(const d of [-1,1]){
  const index=m.chapter+d
  if(d===1){
   const status=document.createElement('small')
   status.textContent=(m.chapter+1)+' / 3'
   atlas.append(status)
  }
  atlasButton(atlas,d<0?'‹':'›',d<0?'Vorige eilandgroep':'Volgende eilandgroep',()=>visit(clamp(frontier(s),index*6,index*6+5))).disabled=!chapters[index]
 }
 const lock=planAttack(s,chosen,sandbox)
 const fog=!sandbox&&chosen>=explored(s)
 const today=patrol(s)?.id===chosen
 $('#orders').innerHTML='<b>'+ (chosen+1)+' · '+(fog?'Onbekende kust':m.name)+'</b> '+(fog?'':starStrip(starCount(s,chosen)))+'<small>'+(lock||(today?'Dagpatrouille':m.boss?section.captain:m.enemy)+' · '+objectives[m.objective])+'</small>'
 if(fog)command('Naar '+islands[frontier(s)],()=>visit(frontier(s)),true)
 else{
  if(lock)command('Naar stadhuis',()=>{goHome();select(s.buildings[0])},true)
  else command('Troepen inschepen',embark,true)
  command('Verkennen',recon)
 }
 if(testing&&!sandbox&&(lock||!s.recruits))command('Proefdorp',()=>{goHome();toggleSample();visit(0)})
 if(nextWave(s))command('Golf '+nextWave(s),startWave)
}
function startWave(){
 wave=nextWave(s)
 if(!wave)return
 chosen=waveIsland(wave)
 recon()
}
function recon(){
 const m=missions[chosen]
 stage((wave?'Stormvloot · '+wave:m.boss?chapters[m.chapter].captain:m.enemy)+' · '+m.name)
 theatre.dataset.scene='recon'
 campaign={mode:'recon',battle:createBattle(s,chosen,1,[0,0,0],wave)}
 $('#orders').innerHTML='<b>'+objectives[m.objective]+'</b> · '+m.brief+'<small>'+m.hint+'</small>'
 command('Troepen inschepen',embark,true).disabled=!!planAttack(s,chosen,sandbox)
 command('Sterren',()=>{
  $('#orders').innerHTML='<b>Verdien tot drie sterren</b><small>Win de slag · binnen 35 s · minstens 75% overlevenden<br>Elke nieuwe ster levert '+2*m.level+' minuten bouwtijd op.</small>'
 })
 command('Kaart',openWorld)
}
function raidBrief(){
 const raid=raidDue(s)
 if(raid==null)return portMenu()
 const side=(raid+1)/3%3
 stage('Tegenaanval · '+missions[raid].enemy)
 campaign={mode:'raid',battle:createBattle(s,-1,side)}
 const reward=10*missions[raid].level
 $('#orders').innerHTML='<b>De vloot van '+islands[raid]+' valt aan uit het '+['westen','zuiden','oosten'][side]+'.</b><small>Bescherm je stadhuis voor '+reward+' min bouwtijd. Je dorp en voorraad blijven veilig.</small>'
 command('Verdedig',()=>startBattle(-1,side,raid),true)
 command('Versterk de kust',()=>{goHome();edgesMenu()})
 command('Later',goHome)
}
function embark(){
 if(planAttack(s,chosen,sandbox))return openWorld()
 if(!s.recruits){
  $('#orders').textContent=hasBarracks()?'Leid eerst soldaten op in de kazerne.':'Bouw je eerste kazerne.'
  commands.replaceChildren()
  if(hasBarracks())command('Legerkamp',()=>{goHome();openCamp(false)},true)
  else command('Kazerne',()=>{
   goHome()
   const b=s.buildings.find(o=>o.type===5)
   if(b)focusSite(b);else place({type:5,level:0})
  },true)
  command('Terug',openWorld)
  return
 }
 // Embark a mixed squad, even when the island has more troops than berths.
 let left=Math.min(shipSize(),s.recruits)
 formation=[0,0,0]
 while(left)for(const i of [0,1,2])if(left&&formation[i]<s.troops[i]){formation[i]++;left--}
 manifest()
}
function shipSize(){return 6+s.buildings[0].level*2}
function manifest(){
 stage('Inschepen · '+islands[chosen])
 campaign={mode:'manifest'}
 const count=formation.reduce((a,b)=>a+b,0)
 $('#orders').textContent=count+' / '+shipSize()+' plaatsen bezet'
 const manifestRow=document.createElement('div')
 manifestRow.className='passengers'
 commands.append(manifestRow)
 units.forEach((unit,i)=>{
  const group=document.createElement('div')
  const countLabel=document.createElement('span')
  countLabel.textContent=unit.name+' '+formation[i]+'/'+s.troops[i]
  for(const delta of [-1,1]){
   const btn=command(delta<0?'−':'+',()=>{formation[i]+=delta;manifest()})
   btn.disabled=delta<0?!formation[i]:formation[i]>=s.troops[i]||count>=shipSize()
   btn.setAttribute('aria-label',(delta<0?'Minder ':'Meer ')+unit.name.toLowerCase()+'s')
   group.append(btn)
   if(delta<0)group.append(countLabel)
  }
  manifestRow.append(group)
 })
 command('Landingsplaats',landing,true).disabled=!count
 command('Kaart',openWorld)
}
function landing(){
 stage(islands[chosen]+' · Kies je strand')
 campaign={mode:'landing',battle:createBattle(s,chosen,1,formation,wave)}
 $('#orders').textContent=objectives[missions[chosen].objective]+' · Kies je landingsplek'
 for(const [i,name] of ['West','Zuid','Oost'].entries())command(name,()=>startBattle(chosen,i),true)
 command('Terug',manifest)
}
function startBattle(id,side,raid){
 if(id>=0&&planAttack(s,id,sandbox))return openWorld()
 const title=id<0?raid==null?'Oefenaanval':'Tegenaanval':wave?'Stormvloot · golf '+wave:missions[id].name
 stage(title)
 theatre.dataset.scene='fight'
 const b=createBattle(s,id,side,formation,id<0?0:wave)
 if(raid!=null)b.raid=raid
 if(patrol(s)?.id===id)b.patrolDay=patrol(s).day
 campaign={mode:'fight',battle:b,arrival:0}
 if(b.boss)$('#atlas').innerHTML='<div class="boss"><span>'+chapters[missions[id].chapter].captain+'</span><progress max="1" value="1" aria-label="Sterkte van het fort"></progress></div>'
 lastStep=performance.now()/1000
 aiming=false
 fightCommands()
}
function fightCommands(){
 const b=campaign.battle
 commands.replaceChildren()
 const fire=command('Artillerie · '+b.shells,()=>{
  aiming=!aiming
  fire.classList.toggle('gold',aiming)
  fire.setAttribute('aria-pressed',String(aiming))
 },aiming)
 fire.disabled=!b.shells
 fire.setAttribute('aria-pressed',String(aiming))
 if(!b.defense){
  const signal=command('Aanvalssignaal',()=>{
   if(ability(b,'rally')){signal.disabled=true;aiming=false;tone(400,.42,.09);fightCommands()}
  })
  signal.title='Laat je troepen 8 seconden sneller aanvallen'
  signal.disabled=!!b.rallyUntil
  const heal=command('Genees',()=>{
   if(ability(b,'heal')){aiming=false;tone(620,.46,.08);fightCommands()}
   else b.warning=b.elapsed+1.6
  })
  heal.title='Herstel 40% van de gezondheid van alle levende soldaten'
  heal.disabled=!!b.healed
 }
 command('Pauze',pauseFight)
}
function pauseFight(){
 const b=campaign.battle
 if(campaign.paused)return
 campaign.paused=true
 $('#home').disabled=true
 $('#orders').textContent=b.defense?'Je gebouwen blijven veilig.':'Aanvalssignaal geeft 8 s extra vuurkracht. Genees herstelt 40% gezondheid. Gesneuvelden blijven verloren.'
 commands.replaceChildren()
 command('Hervatten',()=>{
  campaign.paused=false;$('#home').disabled=false
  lastStep=performance.now()/1000
  fightCommands()
 },true)
 command('Terugtrekken',()=>{b.finished=true;b.win=false;finishFight(b)})
}
function finishFight(b){
 const detail=debrief(s,b)
 if(!detail)return
 persist()
 tone(b.win?740:165,.85,.08)
 campaign.mode='result'
 theatre.dataset.scene='result'
 aiming=false;$('#home').disabled=false
 const chapter=b.boss&&detail.first&&frontier(s)>b.id
 const finale=chapter&&frontier(s)===missions.length
 $('#headline').textContent=finale?'De IJzerzee is vrij':chapter?'Eilandgroep bevrijd':b.win?'Overwinning':'Terugtocht'
 const head=chapter?chapters[missions[b.id].chapter].end:!b.win&&!b.defense?missions[b.id].hint:''
 $('#atlas').replaceChildren()
 campaign.completedAt=performance.now()/1000
 campaign.rating=detail.stars
 const title=b.defense?b.raid==null?'Oefenaanval':'Tegenaanval':(b.wave?'Golf '+b.wave+' · ':'')+islands[b.id]
 $('#orders').innerHTML='<b>'+title+'</b> '+(b.defense?'':starStrip(detail.stars))+(head?'<div>'+head+'</div>':'')+'<small>'+detail.result.split(' · ').slice(2).join(' · ')+'</small>'
 commands.replaceChildren()
 if(b.win&&(finale||b.wave))command('Golf '+nextWave(s),startWave,true)
 else if(b.win&&b.raid==null&&!b.defense&&frontier(s)<missions.length)command('Volgend eiland',()=>visit(sandbox&&missions[b.id+1]?b.id+1:frontier(s)),true)
 else if(!b.win&&b.raid!=null)command('Nog eens',raidBrief,true)
 else if(!b.win&&!b.defense)command(s.recruits?'Opnieuw':'Legerkamp',()=>s.recruits?embark():(goHome(),openCamp(false)),true)
 if(raidDue(s)!=null&&b.win)command('Tegenaanval',raidBrief)
 command('Wereldkaart',openWorld,!commands.children.length)
 command('Dorp',goHome)
}
theatre.addEventListener('click',e=>{
 if(e.target!==theatre||!campaign)return
 const x=e.clientX,y=e.clientY
 if(campaign.mode==='map'){
  const marker=worldButtons.find(p=>p.length>0&&Math.abs(x-p.x)<p.length/2&&Math.abs(y-p.labelY)<15)||worldButtons.find(p=>Math.hypot(x-p.x,y-p.y)<p.r)
  if(!marker)return
  visit(marker.i)
  return
 }
 if(campaign.mode==='landing'){
  const beach=worldButtons.find(p=>Math.hypot(x-p.x,y-p.y)<p.r)
  if(beach)startBattle(chosen,beach.i)
  return
 }
 if(campaign.mode==='fight'&&!campaign.paused){
  const b=campaign.battle
  const targets=(b.defense?b.army:b.structures).filter(o=>o.hp)
  const score=o=>{
   const dx=w/2+(o.x-780)*combatScale-x,dy=combatY+(o.y-460)*combatScale-y
   const center=Math.hypot(dx,dy-(b.defense?18:40)*combatScale)
   if(b.defense||!o.objective||aiming||o===b.focus)return center
   return Math.min(center,Math.hypot(dx,dy-markerHeight(o)*combatScale))
  }
  const target=targets.sort((a,b)=>score(a)-score(b))[0]
  if(!target||score(target)>Math.max(42,105*combatScale))return
  if(aiming){
   bombard(b,target);tone(85,.45,.16);aiming=false
   commands.firstChild.classList.remove('gold')
   commands.firstChild.setAttribute('aria-pressed','false')
   commands.firstChild.textContent='Artillerie · '+b.shells
   commands.firstChild.disabled=!b.shells
  }else b.focus=target
 }
})
function label(text,x,y,selected){
 ctx.save();ctx.font='bold '+(w<500?11:14)+'px system-ui';ctx.textAlign='center'
 const width=ctx.measureText(text).width+18
 ctx.fillStyle=selected?'#f7bd4d':'#082b38e8'
 ctx.beginPath();ctx.roundRect(x-width/2,y-15,width,23,9);ctx.fill()
 ctx.fillStyle=selected?'#392515':'#fff4cf';ctx.fillText(text,x,y+1)
 ctx.restore()
}
// Lay out the sea between the live controls. On narrow screens the commands
// wrap, so a fixed fraction of the canvas can hide the southern landing.
function seaBounds(){
 const top=$('#theatre header').getBoundingClientRect().bottom+4
 const bottom=$('#controls').getBoundingClientRect().top-6
 return {top,bottom,cy:(top+bottom)/2,height:Math.max(1,bottom-top)}
}
function waterLight(x,y,r,color){
 const g=ctx.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color);g.addColorStop(1,'#0eb6b800')
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
}
function region(){
 if(['yard','manifest','trade'].includes(campaign.mode)||campaign.battle?.defense)return 0
 return missions[chosen].chapter
}
function oceanBackdrop(t){
 const colors=[['#155b6c','#057784','#052a46'],['#773c33','#266366','#142535'],['#506c88','#285583','#101d37']][region()]
 const g=ctx.createLinearGradient(0,0,w*.35,h)
 g.addColorStop(0,colors[0]);g.addColorStop(.47,colors[1]);g.addColorStop(1,colors[2])
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
 ctx.save()
 ctx.globalAlpha=.27;ctx.translate(t*2%440,0);ctx.fillStyle=ocean;ctx.fillRect(-440,0,w+440,h)
 ctx.restore()
 for(let i=0;i<78;i++){
  const x=(i*283.13+t*3)%w,y=i*173.75%h
  const glint=Math.max(0,Math.sin(t*1.6+i*7))
  if(glint>0)oval(x,y,glint*3.5,.75,'#cffbff66')
 }
}
function compassRose(x,y,r,alpha){
 ctx.save();ctx.translate(x,y);ctx.globalAlpha=alpha
 ctx.strokeStyle='#ffdea0';ctx.lineWidth=1
 for(const scale of [.72,.88,.94]){
  ctx.beginPath();ctx.arc(0,0,r*scale,0,Math.PI*2);ctx.stroke()
 }
 for(let i=0;i<64;i++){
  ctx.rotate(Math.PI/32)
  ctx.beginPath();ctx.moveTo(0,r*.88);ctx.lineTo(0,r*(i%4?.83:.75));ctx.stroke()
 }
 for(let i=0;i<8;i++){
  const tip=(i%2?.66:1.04)*r
  ctx.beginPath();ctx.moveTo(0,-tip);ctx.lineTo(r*.115,-r*.12);ctx.lineTo(0,0);ctx.lineTo(-r*.115,-r*.12);ctx.closePath()
  ctx.fillStyle='#063741';ctx.fill();ctx.stroke()
  ctx.beginPath();ctx.moveTo(0,-tip);ctx.lineTo(r*.115,-r*.12);ctx.lineTo(0,0)
  ctx.fillStyle='#ffdea0';ctx.fill()
  ctx.rotate(Math.PI/4)
 }
 oval(0,0,r*.12,r*.12,'#153f4d');oval(0,0,r*.075,r*.075,'#ffdea0')
 ctx.fillStyle='#ffedaf';ctx.textAlign='center';ctx.font='bold '+Math.max(10,Math.min(16,r*.35))+'px Georgia,serif';ctx.fillText('N',0,-r*1.11)
 ctx.restore()
}
function seaBirds(t){
 ctx.save()
 ctx.lineWidth=1.35;ctx.strokeStyle='#fff4c9c0'
 for(let i=0;i<5;i++){
  const x=(t*14+Math.abs(i-2)*18)%(w+100)-50,y=h*.23+i*10+Math.sin(t*1.3+i)*3
  const wing=3*Math.sin(5*t+i*.33)
  ctx.beginPath();ctx.moveTo(x-6,y+wing);ctx.quadraticCurveTo(x-3,y-3,x,y)
  ctx.quadraticCurveTo(x+3,y-3,x+6,y+wing);ctx.stroke()
 }
 ctx.restore()
}
// Two edges of the original island form a protected bay around the ship.
let dockCoast
function coastalOutcrop(){
 if(!dockCoast){
  dockCoast=document.createElement('canvas')
  dockCoast.width=380;dockCoast.height=1024
  const g=dockCoast.getContext('2d')
  g.drawImage(coast,1156,0,380,1024,0,0,380,1024)
  g.globalCompositeOperation='destination-in'
  const fade=g.createRadialGradient(0,492,120,0,492,360)
  fade.addColorStop(0,'black');fade.addColorStop(1,'transparent')
  g.save();g.scale(1,1.08);g.fillStyle=fade;g.fillRect(0,0,380,1024);g.restore()
 }
 return dockCoast
}
function dryDock(t,manifestView){
 const {cy,height}=seaBounds()
 const span=Math.min(w*.42,height*.89),quayY=cy-height*.25
 const size=Math.min(w*.64,height*1.27)
 waterLight(w*.5,cy,Math.max(w,h)*.38,'#4dd7cda0')
 ctx.save()
 for(const sign of [1,-1]){
  ctx.save()
  ctx.translate(sign===1?0:w,sign===1?quayY:cy+height*.22);ctx.scale(sign,1)
  const scale=span/690
  ctx.drawImage(coastalOutcrop(),span*.30-380*scale,-582*scale,380*scale,1024*scale)
  ctx.restore()
 }
 ctx.restore()
 const dockWidth=Math.min(w*.20,span*.45)
 const harborStyle=s.buildings[0].level>=11?2:0
 tile(ctx,17,harborStyle,0,dockWidth*.49,quayY+dockWidth*.26,dockWidth)
 tile(ctx,17,1,0,w-dockWidth*.41,cy+height*.22+dockWidth*.09,dockWidth*.82)
 seaBirds(t)
 if(!manifestView){
  const y=cy+Math.min(height*.45,size*.415),gap=20
  for(let i=0;i<3;i++){
   ctx.save();ctx.translate(w/2+(i-1)*gap,y);ctx.rotate(Math.PI/4)
   const side=campaign.i===i?9:6
   ctx.fillStyle=campaign.i===i?'#ffcd70':'#102f3c';ctx.strokeStyle='#ffe0a2';ctx.lineWidth=1.3
   ctx.fillRect(-side/2,-side/2,side,side);ctx.strokeRect(-side/2,-side/2,side,side);ctx.restore()
  }
 }
 const shipSize=manifestView?size*.84:size*.93
 const y=cy+3*Math.sin(t*1.6)-(manifestView?0:Math.min(height*.035,16))
 // Several small wave bands sit at the ship's waterline and swell outwards.
 ctx.save();ctx.translate(w/2,y+shipSize*.23)
 for(let j=0;j<4;j++){
  const p=(j/4+t*.16)%1
  ctx.globalAlpha=.65*(1-p);ctx.strokeStyle='#b9ffff';ctx.lineWidth=1.5
  ctx.beginPath();ctx.ellipse(0,0,shipSize*(.37+p*.26),shipSize*(.11+p*.13),.08,-.8,Math.PI+.6);ctx.stroke()
 }
 ctx.restore()
 if(manifestView){
  if(activeShip(s)==null)tile(ctx,17,0,1,w*.5,y+shipSize*.13,shipSize*.77)
  else drawVessel(activeShip(s),w*.5,y,shipSize)
 }else drawVessel(campaign.i,w*.5,y,shipSize)
}
function chartName(text,x,y,selected){
 ctx.save()
 ctx.font='bold '+(w<500||h<420?12:14)+'px system-ui';ctx.textAlign='center'
 const width=ctx.measureText(text).width+20
 ctx.strokeStyle=selected?'#fff4c4':'#c4b786';ctx.lineWidth=1.3
 ctx.beginPath();ctx.roundRect(x-width/2,y-13,width,26,8)
 ctx.fillStyle=selected?'#efc173':'#0a2e3bf5';ctx.fill();ctx.stroke()
 ctx.fillStyle=selected?'#352210':'#fff4d8';ctx.fillText(text,x,y+4.5)
 ctx.restore();return width
}
function flurries(t){
 const climate=region()
 if(!climate)return
 ctx.save()
 for(let n=0;n<85;n++){
  const drift=climate===1?-20:38
  const x=(w+n*142.7+t*16+14*Math.sin(t*.6+n))%w
  const y=((n*103.52+t*drift)%h+h)%h
  ctx.globalAlpha=.24+Math.sin(n*17+t)*.16
  oval(x,y,1+n%3,1+n%2,climate===1?'#ffc565':'#eaf6ff')
 }
 ctx.restore()
}
function seaMap(t){
 oceanBackdrop(t)
 worldButtons=[]
 const {top,height,cy}=seaBounds(),tall=w<h||height>w*.72
 const start=missions[chosen].chapter*6
 const upto=sandbox?missions.length:explored(s)
 const positions=tall?[[.25,.145],[.73,.165],[.71,.475],[.27,.46],[.25,.775],[.72,.79]]:[[.109,.30],[.26,.65],[.41,.29],[.57,.65],[.726,.30],[.89,.64]]
 const size=Math.max(28,Math.min(tall?w*.33:w*.17,tall?height*.245:height*.41))
 const stops=positions.map(([x,y],i)=>{
  if(start===6)y=tall?y+(i%2?.02:-.015):.95-y
  if(start===12&&tall)x=1-x
  return {x:x*w,y:top+y*height}
 })
 // Bathymetric grid, receding route and bearing rose.
 ctx.save();ctx.strokeStyle='#d3e2be23';ctx.lineWidth=1
 const gap=Math.max(53,Math.min(132,w/10))
 ctx.beginPath()
 for(let x=w*.5%gap;x<w;x+=gap){ctx.moveTo(x,0);ctx.lineTo(x,h)}
 for(let y=cy%gap;y<h;y+=gap){ctx.moveTo(0,y);ctx.lineTo(w,y)}
 ctx.stroke();ctx.restore()
 const radius=Math.min(w*.06,height*.12)
 compassRose(tall?w*.5:w*.904,top+height*(tall?.315:start===6?.78:.19),radius,.66)
 ctx.save()
 for(let i=1;i<stops.length;i++){
  const a=stops[i-1],b=stops[i],dx=b.x-a.x,dy=b.y-a.y
  const bend=(i%2?1:-1)*.20
  ctx.beginPath();ctx.moveTo(a.x,a.y)
  ctx.quadraticCurveTo((a.x+b.x)*.5-dy*bend,(a.y+b.y)*.5+dx*bend,b.x,b.y)
  ctx.setLineDash([3,8]);ctx.lineWidth=i+start<upto?2.7:1.8;ctx.lineCap='round'
  ctx.strokeStyle=i+start<upto?'#ffe4a3':'#d6f7ed80'
  ctx.lineDashOffset=i+start===frontier(s)?-t*7:0;ctx.stroke()
 }
 ctx.restore()
 stops.forEach(({x,y},local)=>{
  const i=local+start
  const hidden=i>=upto,selected=chosen===i,won=s.won.includes(i)
  const extent=size*(selected?1.06:hidden?.75:1)
  waterLight(x,y,size*.85,hidden?'#90bdb677':'#4de2cabc')
  if(selected||i===frontier(s)){
   ctx.save()
   ctx.strokeStyle=selected?'#ffda79':'#d4ecddbb';ctx.lineWidth=selected?2:1.5
   ctx.beginPath();ctx.ellipse(x,y+size*.12,size*.57,size*.245,0,0,Math.PI*2);ctx.stroke()
   ctx.restore()
  }
  ctx.save()
  if(hidden)ctx.globalAlpha=.28
  const col=[[0,1,2,0,1,2],[1,0,1,2,0,2],[1,1,2,0,1,0]][region()][local]
  if(local%2){ctx.translate(x*2,0);ctx.scale(-1,1)}
  if(start===12)ctx.filter='saturate(.38) brightness(1.19)'
  tile(ctx,17,col,3,x,y+extent*.052,extent)
  ctx.filter='none'
  if(local>=3||start>0)tile(ctx,17,local===5?0:local%3,local===5?2:0,x+extent*.17,y+extent*.045,extent*(local===5?.46:.31))
  if(won)tile(ctx,17,0,1,x-extent*.36,y+extent*.18+Math.sin(t*1.6+i)*2,extent*.26)
  ctx.restore()
  if(hidden){
   const number=i+1,r=Math.max(13,Math.min(18,size*.14))
   for(let j=0;j<5;j++)waterLight(x+extent*.12*Math.sin(.53*t+i+j),y+extent*.1*Math.cos(j),extent*.48,'#d0e6df49')
   oval(x,y,r,r,'#0b3346de')
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
   ctx.strokeStyle=selected?'#ffe0a0':'#b8e4deac';ctx.lineWidth=1.4;ctx.stroke()
   ctx.fillStyle='#f6ead1';ctx.font='bold '+r+'px Georgia,serif';ctx.textAlign='center'
   ctx.fillText(number,x,y+r*.35)
  }
  const caption=hidden?(selected?'Onverkend':''):(won?'✓ ':'')+islands[i]
  const labelY=Math.min(top+height-13,y+extent*.27+14)
  const length=caption?chartName(caption,x,labelY,selected):0
  worldButtons.push({x,y,r:Math.max(24,size*.49),labelY,length,i})
 })
 seaBirds(t);flurries(t)
}
let combatY=0
function statusBar(o,width){
 if(o.hp===o.max)return
 const size=Math.max(7,3/combatScale)
 ctx.fillStyle='#221913';ctx.fillRect(o.x-width/2-2,o.y+12,width+4,size+4)
 ctx.fillStyle='#633425';ctx.fillRect(o.x-width/2,o.y+14,width,size)
 const enemy=campaign.battle.defense?o.unit!==undefined:o.unit===undefined
 ctx.fillStyle=enemy?'#f96a44':'#a2e469';ctx.fillRect(o.x-width/2,o.y+14,width*o.hp/o.max,size)
}
function targetRing(o,t,unit,orange){
 const size=Math.max(unit?24:93,13/combatScale)
 ctx.save();ctx.translate(o.x,o.y-(unit?24:42))
 ctx.strokeStyle=orange?'#ff8b38':'#ffed86';ctx.lineWidth=2/combatScale
 const pulse=1+Math.sin(4*t)*.08
 ctx.shadowColor='#492115';ctx.shadowBlur=3
 ctx.beginPath();ctx.arc(0,0,size*pulse,0,Math.PI*2);ctx.stroke()
 ctx.beginPath()
 for(let n=0;n<4;n++){
  ctx.rotate(Math.PI/2)
  ctx.moveTo(0,size*.64);ctx.lineTo(0,size*1.24)
 }
 ctx.stroke();ctx.restore()
}
const beaches=[[-465,191],[0,345],[441,204]]
const themedCoast=[coast]
function battleCoast(index){
 if(themedCoast[index])return themedCoast[index]
 const texture=uniform(coast,'none')
 const g=texture.getContext('2d')
 const terrain=g.getImageData(0,0,texture.width,texture.height),pixels=terrain.data
 // Keep shallow water, buildings and soldiers distinct from the island.
 for(let i=0;i<pixels.length;i+=4){
  const r=pixels[i],green=pixels[i+1],blue=pixels[i+2]
  const luminance=.26*r+.61*green+.13*blue
  const ground=clamp((green-blue+15)/44,0,1)
  if(index===1){
   pixels[i]=r*(1-ground)+ground*(luminance*1.27)
   pixels[i+1]=green*(1-ground)+ground*(luminance*.85)
   pixels[i+2]=blue*(1-ground)+ground*(luminance*.54)
  }else{
   pixels[i]=r*(1-ground)+ground*(luminance*.98+6)
   pixels[i+1]=green*(1-ground)+ground*(luminance*1.10+14)
   pixels[i+2]=blue*(1-ground)+ground*(luminance*1.23+24)
  }
 }
 g.putImageData(terrain,0,0)
 themedCoast[index]=texture
 return texture
}
function markerHeight(o){return o.type===14?155:118}
function fieldMarker(o,t){
 const dy=markerHeight(o)
 const r=clamp(7/combatScale,10,31)
 ctx.save();ctx.translate(o.x,o.y-dy-7*Math.sin(3*t))
 ctx.fillStyle='#ffda65';ctx.strokeStyle='#4e241b';ctx.lineWidth=1.5/combatScale
 ctx.beginPath();ctx.moveTo(-r,-r);ctx.lineTo(0,-r*.54);ctx.lineTo(r,-r);ctx.lineTo(0,r*.39);ctx.closePath()
 ctx.stroke();ctx.fill();ctx.restore()
}
function battleView(b,t,arrival){
 const scale=b.fieldScale
 const {cy,height}=seaBounds()
 combatScale=Math.min(w/1140,height/730,h/900)/scale
 const k=combatScale
 combatY=cy-58*k*scale
 ctx.save();ctx.translate(w/2,combatY);ctx.scale(k,k);ctx.translate(-780,-460)
 ctx.drawImage(battleCoast(region()),780-780*scale,460-460*scale,1536*scale,1024*scale)
 if(['recon','raid','landing'].includes(campaign.mode)){
  ctx.save()
  const color=b.defense?'#57e5ac':'#f5743e'
  ctx.strokeStyle=color+'ce';ctx.fillStyle=color+'28';ctx.lineWidth=1.3/k;ctx.setLineDash([6/k,4/k])
  for(const o of b.structures)if(o.range){
   ctx.beginPath();ctx.arc(o.x,o.y,o.range,0,Math.PI*2);ctx.fill();ctx.stroke()
  }
  ctx.restore()
 }
 for(const o of b.barriers)if(o.hp)barrier(o.x1,o.y1,o.x2,o.y2,o.type)
 const [ex,ey]=b.entry
 const drift=Math.max(0,1-arrival)*240
 if(!['landing','recon'].includes(campaign.mode))sailingShip(780+ex*scale+Math.sign(ex)*drift,460+ey*scale+58+drift,132,b.defense)
 // Use the same painter's order as in the village. Draw command
 // indicators separately so a unit can pass behind a taller building.
 const visible=arrival>=1?b.structures.concat(b.army.filter(a=>a.hp)):b.structures.slice()
 for(const o of visible.sort((a,b)=>a.y-b.y)){
  if(o.unit!=null){
   const a=o
   if(b.rallyUntil>b.elapsed||b.healUntil>b.elapsed)oval(a.x,a.y,28,12,b.healUntil>b.elapsed?'#61f498ae':'#ffb73aaf')
   if(a===b.focus)oval(a.x,a.y,35,13,'#ff8819')
   soldier(ctx,images[b.defense?20:s.buildings[0].level>=11?19:s.buildings[0].level>=6?15:14],a.unit,Math.floor(t*5)%4,a.x,a.y,64,a.x<780?1:-1)
   statusBar(a,45)
   continue
  }
  if(!o.hp){
   oval(o.x,o.y,60,21,'#5441339c')
   for(let j=0;j<7;j++)oval(o.x+Math.sin(j)*43,o.y+Math.cos(j*2.2)*12,13,9,'#694d3e')
   continue
  }
  if(o===b.focus)oval(o.x,o.y,114,48,'#ffb83ad0')
  if(b.defense)sprite(ctx,s.buildings[b.structures.indexOf(o)],o.x,o.y,154)
  else{
   const width=o.type===14?196:142
   oval(o.x,o.y+10,width*.49,width*.18,'#3e2e1b77')
   if(o.type===14)tile(ctx,17,0,2,o.x,o.y,width*(b.boss?1.18:1))
   else if(o.weapon==='sniper')tile(ctx,17,1,2,o.x,o.y,width)
   else tile(ctx,16,o.type===16?3:2,o.weapon==='mortar'?2:region(),o.x,o.y,width)
  }
  if(o.hp<o.max*.55)for(let j=0;j<5;j++)oval(o.x+j*3,o.y-70-((t*32+j*13)%70),12,14,'#48382e78')
  statusBar(o,105)
 }
 if(!b.finished)for(const o of visible){
  if(!o.hp)continue
  if(o.objective&&!aiming&&b.focus!==o)fieldMarker(o,t)
  if(b.defense===(o.unit!=null)&&(o===b.focus||aiming))targetRing(o,t,b.defense,aiming)
 }
 if(!b.finished)for(const e of b.effects){
  if(e.from){
   const u=Math.min(1,e.age*5)
   oval(e.from.x*(1-u)+e.x*u,e.from.y*(1-u)+(e.y-20)*u-99*u*(1-u),7,6,'#ffc635')
  }
  if(e.blast)for(let i=0;i<10;i++){
   const r=e.age*190
   oval(e.x+r*Math.sin(i*3),e.y-20+r*Math.cos(i*3),18-r*.2,17-r*.2,i%2?'#ff7b12':'#ffe094')
  }
 }
 ctx.restore()
 flurries(t)
 if(campaign.mode==='landing'){
  worldButtons=beaches.map(([ex,ey],i)=>{
   const x=w/2+ex*k,y=combatY+ey*k
   chartName(['West','Zuid','Oost'][i],x,y,true)
   return {x,y,r:31,i}
  })
 }
}
function victoryPennant(t){
 const {cy,height}=seaBounds(),elapsed=Math.max(0,t-campaign.completedAt)
 const size=Math.min(height*.57,w*.32,158)
 if(size<36)return
 const alpha=Math.min(1,elapsed*3)
 ctx.save();ctx.translate(w*.5,cy);ctx.globalAlpha=alpha
 const glow=size*1.35
 waterLight(0,0,glow,'#f3d577bb')
 ctx.save();ctx.rotate(t*.08)
 for(let i=0;i<18;i++){
  ctx.rotate(Math.PI/9)
  ctx.beginPath();ctx.moveTo(-2,0);ctx.lineTo(-size*.09,-size);ctx.lineTo(size*.1,-size);ctx.lineTo(1,0);ctx.closePath()
  ctx.fillStyle='#ffe29e38';ctx.fill()
 }
 ctx.restore()
 paintBadge(ctx,4,0,-size*.1,size*(.82+.18*alpha))
 if(campaign.rating){
  const r=size*.192
  for(let i=0;i<3;i++){
   ctx.save();ctx.translate((i-1)*r*1.94,size*(i===1?.44:.34));ctx.rotate((i-1)*.25)
   const filled=i<campaign.rating&&elapsed>.21+i*.16
   ctx.beginPath()
   for(let j=0;j<10;j++){
    const a=j*Math.PI/5,l=(j%2?.5:1)*r
    ctx.lineTo(l*Math.sin(a),-l*Math.cos(a))
   }
   ctx.closePath();ctx.strokeStyle='#4d2a15';ctx.lineWidth=4;ctx.stroke()
   const shine=ctx.createLinearGradient(0,-r,0,r)
   shine.addColorStop(0,'#fff9c6');shine.addColorStop(.47,'#ffdc62');shine.addColorStop(1,'#da781b')
   ctx.fillStyle=filled?shine:'#213848';ctx.fill();ctx.restore()
  }
 }
 ctx.restore()
}
function paintCampaign(t){
 ctx.setTransform(d,0,0,d,0,0)
 if(campaign.mode==='map')return seaMap(t)
 oceanBackdrop(t)
 if(campaign.mode==='trade')return tradeView(t)
 if(campaign.mode==='yard'||campaign.mode==='manifest')return dryDock(t,campaign.mode==='manifest')
 if(['landing','recon','raid'].includes(campaign.mode))return battleView(campaign.battle,t,0)
 const b=campaign.battle
 const dt=clamp(t-lastStep,0,.1);lastStep=t
 if(campaign.mode==='fight'&&!campaign.paused){
  campaign.arrival+=dt*.65
  if(campaign.arrival>1)stepBattle(b,dt)
  const objectivesLeft=b.structures.filter(o=>o.objective&&o.hp).length
  const count=b.army.filter(a=>a.hp).length
  const target=b.defense?'Houd stand':({fort:'Fort',stores:'Depots',guns:'Kanonnen'})[missions[b.id].objective]
  const order=b.warning>b.elapsed?'Geen gewonden':b.rallyUntil>b.elapsed?'Signaal '+Math.ceil(b.rallyUntil-b.elapsed)+' s':b.enraged?'Snelvuur':target+(b.defense?'':' · '+objectivesLeft)
  if(b.boss){
   const bar=$('#atlas progress')
   bar.value=b.structures[0].hp/b.structures[0].max
   if(b.enraged&&!bar.parentElement.classList.contains('rapid')){
    bar.parentElement.classList.add('rapid')
    bar.previousElementSibling.textContent='Snelvuur!'
   }
  }
  const status=aiming?'Artillerie · tik op een doel':campaign.arrival<1?'Ontschepen…':!b.focus&&b.elapsed<3?'Tik op '+(b.defense?'een aanvaller':'een doel')+' om het vuur te richten':order+'  /  '+count+' '+(b.defense?'piraten':'soldaten')+'  /  '+Math.max(0,Math.ceil(65-b.elapsed))+' s'
  if($('#orders').textContent!==status)$('#orders').textContent=status
  if(b.finished)finishFight(b)
 }
 battleView(b,t,campaign.arrival)
 if(campaign.mode==='result'&&b.win)victoryPennant(t)
}

// Separate crowns and trunks keep the sway rooted in the shore.
const palmFronds=[]
function palm(x,y,t){
 if(!palmFronds.length){
  for(const light of [false,true]){
   const leaf=document.createElement('canvas')
   leaf.width=150;leaf.height=126
   const g=leaf.getContext('2d')
   g.translate(8,64);g.scale(2,2)
   for(let i=0;i<46;i++){
    const u=i/46,px=63*u,py=u*(91*u-74)
    const length=3+14*Math.sin(Math.PI*u)**.66
    g.fillStyle=(light?['#537915','#759916','#87ab10','#d9dd34']:['#204c0c','#396014','#508611','#739817'])[i%4]
    const tx=px+length*(.2+.65*u),ty=py+length
    g.beginPath();g.moveTo(px,py)
    g.quadraticCurveTo(px+9,py+1,tx,ty)
    g.quadraticCurveTo(px+6,py+5,px-2,py+1)
    g.fill()
   }
   g.strokeStyle=light?'#f0d95f':'#9eb827';g.lineWidth=.9
   g.beginPath();g.moveTo(0,1);g.quadraticCurveTo(32,-37,63,18);g.stroke()
   palmFronds.push(leaf)
  }
 }
 ctx.save();ctx.translate(x,y);ctx.scale(.74,.74)
 oval(4,0,23,5,'#162b1260')
 ctx.lineCap='round'
 for(let i=0;i<19;i++){
  const u=i/18,px=11*Math.sin(2.6*u),py=-i*3.4
  ctx.lineWidth=10-4*u;ctx.strokeStyle='#5e3518'
  ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px,py-4);ctx.stroke()
  ctx.lineWidth=2;ctx.strokeStyle=i%2?'#b8792b':'#d6a652'
  ctx.beginPath();ctx.moveTo(px-3,py);ctx.lineTo(px+1,py-1);ctx.stroke()
 }
 ctx.translate(6,-64)
 for(let i=0;i<8;i++){
  ctx.save()
  ctx.scale(i%2?-1:1,1);ctx.rotate(-.8+Math.floor(i/2)*.49+.08*Math.sin(t*1.2+i+x))
  ctx.scale(.77+i%3*.115,.9)
  ctx.drawImage(palmFronds[i<4?1:0],-4,-32,75,63)
  ctx.restore()
 }
 for(let i=0;i<3;i++)oval(-3+i*4,5+i%2*4,3,4,'#814c16')
 ctx.restore()
}

// Wood transport follows the same obstacle map as the builders.
let roadCache,journeyText='',beforeFollowing
const journey=$('#journey'),journeyLabel=$('#journey span'),journeyStop=$('#journey button')
function stopFollowing(){
 tracking=followWood=false
 if(beforeFollowing){[cx,cy,z,manualView]=beforeFollowing;bounds()}
}
journeyStop.onclick=stopFollowing
function peopleMenu(){
 show('people',population(s)+' bewoners · '+s.buildings.filter(b=>b.type===14&&b.level).length+' woningen')
 group('explain').textContent='De houthakker, voerman, zager en twee bouwers werken op je eiland. Elk gezin begint met twee personen, groeit elke minuut tot de woning vol is en levert 3 hout per minuut.'
 action('Volg de houtkar',()=>{close();followWood=true;frameRoute()})
 action('Woning plaatsen',()=>{const b={type:14,level:0},reason=requirement(s,b);if(reason)return note(reason);place(b)},true)
 action('Sluit',close)
}
function tryHouse(){
 tick()
 const b={type:14,level:0}
 let path
 const cell=[17,16,13,15,...plots(s.land).keys()].find(i=>!s.buildings.some(o=>o.cell===i||o.moveTo===i)&&(!s.rail||(path=trackChange(b,i))))
 const error=order(s,b,cell,true)
 if(error)return note(error)
 if(path)railMap=switchRail(s,path,railMap.last,s.time,railMap)
 close();tick();persist();followWood=true;frameRoute()
}
function frameRoute(){
 beforeFollowing=[cx,cy,z,manualView]
 if(s.rail&&railSites(s))trainPosition()
 const {network,site,paths}=roads()
 if(site.shipment==null)cartTrip(s,null,Date.now(),true)
 const points=[network.forest,cells[network.saw.cell],cells[site.cell],...paths[0],...paths[1]]
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
 const left=Math.min(...xs)-85,right=Math.max(...xs)+100
 const top=Math.min(...ys)-135,bottom=Math.max(...ys)+55
 cx=(left+right)/2;cy=(top+bottom)/2
 z=Math.min(1.45,w/(right-left),(h-126)/(bottom-top));bounds()
}
function roads(){
 const rail=s.rail&&railMap?.owner===s?railMap:null
 const key=[s.land,...s.buildings.map(o=>o.cell+':'+Number(!!o.level)),JSON.stringify(s.walls)].join('/')
 if(roadCache?.owner!==s||roadCache.key!==key||roadCache.rail!==rail){
  const network=planRoads(s,rail)
  const lanes=[]
  for(const b of s.buildings)if(b.type===14&&b.level){
   const path=network.route(network.doors.get(b),network.mill)
   if(path.length>1)lanes.push({b,paths:[path,[...path].reverse()]})
  }
  // Short forecourts blend the doors into the road edge beneath the
  // building artwork. They are never used as shortcuts across a plot.
  const surfaces=[...network.streets]
  for(const [b,p] of network.doors){
   const c=cells[b.cell]
   surfaces.push([p,{x:p.x+(c.x-p.x)*.39,y:p.y+(c.y-p.y)*.39}])
  }
  surfaces.push([network.yard,network.forest])
  roadCache={owner:s,key,rail,network,lanes,surfaces}
 }
 const {network:{doors,mill,saw,route,yard}}=roadCache
 const site=s.buildings.find(o=>o.type===14&&o.end)||s.buildings.find(o=>o.end&&o!==saw)||s.buildings.find(o=>o.type===9&&o.level)||s.buildings[0]
 if(site!==roadCache.site){
  const door=doors.get(site)
  const paths=[route(yard,mill),route(mill,door)]
  paths.push([...paths[1]].reverse(),[...paths[0]].reverse())
  Object.assign(roadCache,{site,door,paths})
 }
 return roadCache
}
const travelLengths=new WeakMap(),travellers=new WeakMap()
function along(points,f){
 let line=travelLengths.get(points)
 if(!line){
  const lengths=points.slice(1).map((b,i)=>Math.hypot(b.x-points[i].x,b.y-points[i].y))
  line={lengths,total:lengths.reduce((a,b)=>a+b,0)}
  travelLengths.set(points,line)
 }
 let dist=line.total*f,face=1
 for(let i=0;i<line.lengths.length;i++){
  const a=points[i],b=points[i+1],n=line.lengths[i]
  if(b.x!==a.x)face=Math.sign(b.x-a.x)
  if(dist<=n||i===line.lengths.length-1)return {x:a.x+(b.x-a.x)*dist/(n||1),y:a.y+(b.y-a.y)*dist/(n||1),face}
  dist-=n
 }
 return {...points[0],face:1}
}
// When a plot moves mid-trip, approach the new road from the current
// position. Keep the delivery appointment and original order clock.
function travel(actor,leg,path,f){
 const last=travellers.get(actor)
 let trip=last
 if(!last||last.path!==path||last.leg!==leg||f<last.progress){
  trip={leg,path,points:path,start:0}
  if(last?.leg===leg&&f>0&&f<1&&last.progress<=f){
   const detour=roadCache.network.rejoin(last.point,path.at(-1))
   if(detour.length){trip.points=detour;trip.start=f}
  }
  travellers.set(actor,trip)
 }
 trip.progress=f
 trip.point=along(trip.points,(f-trip.start)/(1-trip.start))
 return trip.point
}
// Render each segment once in its own local frame. Paint shoulders below
// all the road surfaces, so forks meet without a dark seam across the lane.
const villagePaths=new WeakMap()
function trailStrip(a,b,paved){
 const length=Math.hypot(b.x-a.x,b.y-a.y)
 let seed=(a.x*151+a.y*421+b.x*107+b.y*257)>>>0
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const strip=document.createElement('canvas')
 strip.width=Math.ceil(length+36);strip.height=84
 const g=strip.getContext('2d')
 g.translate(18,21)
 function dab(x,y,w,h,tint){
  g.fillStyle=tint;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()
 }
 const center=x=>1.15*Math.sin(x*.042)+.45*Math.sin(x*.17)
 for(let x=0;x<=length;x+=2){
  const y=center(x),r=(paved?8.2:7.3)+random()*1.8
  dab(x,y,10,r+3+random()*3,'#63522618')
  dab(x,y+.9,8,r+1.5,paved?'#473c2a43':'#85501c2b')
  dab(x,y,8,r+.5,paved?'#93795599':'#ae733a51')
  for(const side of [-1,1]){
   const edge=y+side*(r+random()*6)
   dab(x,edge,1+random()*2,.8+random(),random()>.5?'#78832679':'#e6b97457')
   if(random()<.18){
    dab(x,edge,1.8,1.4,'#584326a8')
    dab(x,edge-.7,1.6,1,'#eed0a6bc')
   }
  }
 }
 g.translate(0,42)
 for(let x=0;x<=length;x+=2){
  const y=center(x),r=(paved?7.2:6.4)+random()*1.5
  dab(x,y,6,r,paved?'#a79377ba':'#ca904db0')
  dab(x,y,5,r-1.6,paved?'#bfaa87ab':'#e4b571a6')
 }
 if(paved)for(let row=-1;row<=1;row++){
  for(let x=(row+1)%2*4;x<length-4;){
   const width=5+random()*5,y=row*4.8-2+random()*.8+center(x)
   g.fillStyle='#5943308a';g.fillRect(x,y,width,4)
   g.fillStyle=['#a38f77','#bba687','#dfc8a9','#c9b099'][Math.floor(random()*4)]
   g.fillRect(x,y-.8,width,4)
   g.fillStyle='#fff0c76b';g.fillRect(x,y-1,width-1,1)
   x+=width+1
  }
 }else for(let x=3;x<length;x+=2+random()*10){
  const y=center(x)
  for(const side of [-1,1]){
   const track=y+side*(2.5+random()*1.6),size=2+random()*5
   dab(x,track,size,1.1,'#89512a30')
   dab(x,track+.9,size*.8,.7,'#ffe7a540')
  }
 }
 for(let i=0;i<length*1.35;i++){
  const x=random()*length,y=center(x)+(random()-.5)*17
  g.fillStyle=['#5c351b4a','#fff2c461','#97644266','#f8eabd52'][i%4]
  g.fillRect(x,y,.6+random()*2,.7+random())
 }
 return {strip,x:a.x,y:a.y,angle:Math.atan2(b.y-a.y,b.x-a.x),paved}
}
function roadLine(points,layer){
 const paved=s.buildings[0].level>=6
 let item=villagePaths.get(points)
 if(!item||item.paved!==paved){
  item=trailStrip(points[0],points[1],paved)
  villagePaths.set(points,item)
 }
 const {strip,x,y,angle}=item
 ctx.save();ctx.translate(x,y);ctx.rotate(angle)
 ctx.drawImage(strip,0,layer*42,strip.width,42,-18,-21,strip.width,42)
 ctx.restore()
}
// Retaining walls on the approaches. The rail bed is drawn uninterrupted
// above the tunnel, with the people and cart hidden beneath it.
function underpass(a,b){
 const dx=b.x-a.x,dy=(b.y-a.y)/railSlope
 const length=Math.hypot(dx,dy)
 ctx.save();ctx.translate(a.x,a.y);ctx.scale(1,railSlope);ctx.rotate(Math.atan2(dy,dx))
 const dark=ctx.createLinearGradient(0,0,length,0)
 dark.addColorStop(0,'#947b59');dark.addColorStop(.21,'#261e19');dark.addColorStop(.79,'#261e19');dark.addColorStop(1,'#947b59')
 ctx.fillStyle=dark;ctx.fillRect(-2,-13,length+4,26)
 for(const x of [0,length]){
  ctx.save();ctx.translate(x,0);if(x)ctx.scale(-1,1)
  for(const y of [-17,12]){
   ctx.fillStyle='#382e21';ctx.fillRect(-4,y,31,7)
   for(let j=0;j<3;j++){
    ctx.fillStyle='#aa9572';ctx.fillRect(-3+j*10,y,9,5)
    ctx.fillStyle='#e2c89b';ctx.fillRect(-3+j*10,y,9,1.5)
   }
   ctx.fillStyle='#4e3924';ctx.fillRect(-5,y-1,7,8)
   ctx.fillStyle='#f6d096';ctx.fillRect(-4,y,5,4)
  }
  ctx.restore()
 }
 ctx.restore()
}
function belowTrack(p,tunnels){
 return tunnels.some(([a,b])=>{
  const dx=b.x-a.x,dy=b.y-a.y
  const k=((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)
  return k>.15&&k<.85&&Math.hypot(p.x-a.x-k*dx,p.y-a.y-k*dy)<1
 })
}
function timber(i,x,y,width){
 const [u,v,sw,sh]=[[0,0,415,469],[440,0,387,471],[850,0,408,469],[0,502,408,296],[413,480,423,319],[840,480,421,320],[0,822,410,425],[417,817,398,430],[819,808,442,439]][i]
 const rect=trimmed(22,u,v,sw,sh),height=width*rect[3]/rect[2]
 ctx.drawImage(images[22],...rect,x-width/2,y-height,width,height)
}
function cargo(planks){timber(planks?7:6,0,-6,32)}
function wagon(p,t,load,moving){
 // All nine poses have the same axle and handle anchors within their cell.
 const column=moving?[0,1,2,1][Math.floor(t*8)%4]:1
 const u=column*512,v=[0,342,685][load]
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(.74*p.face,.74)
 oval(0,0,40,5,'#35261366')
 ctx.drawImage(images[25],u,v,512,338,-44,-56,88,58)
 ctx.restore()
}
function woodRoute(t){
 const {network:{tunnels,forest,mill,posts,yard},door,site,paths,lanes,surfaces}=roads()
 const now=Date.now(),elapsed=(now-(site.shipment??0))/1000
 const {elapsed:a,leg,progress:f,cargo:load}=cartTrip(s,site.shipment,now,!!$('#intro'))
 const items=[]
 for(const layer of [0,1])for(const path of surfaces)roadLine(path,layer)
 for(const [a,b] of tunnels)underpass(a,b)
 for(const lane of lanes){
  // The trip includes time to collect the planks and drop them at home.
  const cycle=Math.max(0,now-(lane.b.settled??now))%20000/1000
  const returning=cycle>=10
  const progress=clamp((cycle%10-.8)/8.4,0,1)
  const leg=Number(returning)
  const worker=travel(lane.b,leg,lane.paths[leg],progress)
  const face=worker.face
  if(!belowTrack(worker,tunnels))items.push({...worker,draw:()=>{
   person({...worker,face,walking:progress>0&&progress<1,job:0,time:t})
   if(returning){
    ctx.save();ctx.translate(worker.x+face*10,worker.y-9);ctx.scale(.60,.44);cargo(true);ctx.restore()
   }
  }})
  const home=posts.get(lane.b)[1]
  if(home)items.push({...home,job:1,face:home.x<cells[lane.b.cell].x?1:-1,time:t+lane.b.cell})
 }
 const blocked=!mill||!door
 const p=blocked?{...yard,face:1}:travel(s,leg,paths[leg],f)
 const cartX=p.x+15*p.face
 if(!belowTrack(p,tunnels))items.push({...p,draw:()=>wagon(p,t,blocked?0:load,!blocked&&f>0&&f<1)})
 items.push({...forest,draw:()=>{
  ctx.save();ctx.translate(forest.x,forest.y)
  oval(0,0,21,6,'#43261255')
  timber(1,0,2,33)
  if(blocked)timber(0,0,0,111)
  else if(a<3||a>15){
   if(a<3)ctx.rotate(Math.pow(clamp((a-2.25)/.75,0,1),2)*1.38)
   if(a>15)ctx.scale((a-15)/5,(a-15)/5)
   timber(a>15&&a<17?2:0,0,0,111)
  }
  ctx.restore()
 }})
 items.push({x:forest.x-28,y:forest.y+4,face:1,job:1,helper:'forest',time:a<3?t:Math.sin(t*1.1)*.025+.08})
 if(blocked){
  if(followWood||site.shipment!=null&&elapsed<20)journeyText='Houtkar geblokkeerd · maak een doorgang vrij'
  return items
 }
 // Visible handoffs. Neither the empty cart nor the inbound trip carries boards.
 if(a>=3&&a<3.6)items.push({y:p.y+1,draw:()=>{
  const u=(a-3)/.6
  timber(6,cartX-14*p.face*(1-u),p.y-17*u-8*Math.sin(Math.PI*u),25)
 }})
 if(a>=7&&a<10)items.push({y:p.y+1,draw:()=>{
  const tableX=mill.x+54*p.face,tableY=mill.y+3
  timber(8,tableX,tableY,58)
  const u=clamp((a-7)/.55,0,1)-clamp((a-9.45)/.55,0,1)
  const x=cartX+(tableX-cartX)*u
  timber(a>=9.3?7:6,x+(a-8.5)*7*u,p.y-16-14*u-9*Math.sin(Math.PI*u),25+6*u)
  if(a>7.55&&a<9.3)for(let k=0;k<8;k++){
   const r=(t*2.7+k/8)%1
   oval(tableX-18*r,tableY-35-r*(1-r)*(65+k*4),1.2,1,'#ffd174')
  }
 }})
 if(a>=14&&a<18)items.push({y:door.y+1,draw:()=>{
  const u=clamp((a-14)/.65,0,1)
  const {face}=along(paths[1],1)
  const x=door.x+(15+27*u)*face,y=door.y-6*u
  if(u>.8)oval(x,y,17,5,'#35261362')
  timber(7,x,y-16*(1-u)-16*Math.sin(Math.PI*u),25+9*u)
 }})
 if(followWood||site.shipment!=null&&elapsed<20){
  journeyText=a<3?'1 · Boom vellen':a<3.6?'1 · Stammen laden':a<7?'2 · Stammen vervoeren':a<10?'3 · Planken zagen':a<14?'4 · Planken leveren':site.end?'5 · Timmeren':'5 · Voorraad aanvullen'
 }
 return items
}
function cottage(g,b,x,y,size,hall){
 g.save();g.translate(x,y);g.scale(size/154,size/154)
 const progress=b.level?1:!b.end?1:clamp(1-(b.end-Date.now())/6000,0,1)
 const era=hall<6?0:hall<11?1:hall<16?2:3
 const rect=trimmed(24,era%2*656,era<2?0:590,656,era<2?590:609)
 const height=Math.min(145,136*rect[3]/rect[2])
 if(progress<1){
  g.fillStyle='#714220'
  for(let i=0;i<8;i++)g.fillRect(-53,-8+3*i,106,2)
  for(const u of [-48,-15,15,48])g.fillRect(u,-26,5,39)
  g.beginPath();g.rect(-70,31-height*progress,140,height*progress);g.clip()
 }
 g.drawImage(images[24],...rect,-68,31-height,136,height)
 g.restore()
}

function drawVessel(i,x,y,width){
 const [u,v,sw,sh]=[[0,268,489,339],[498,265,515,326],[1021,274,515,330]][i]
 const height=width*sh/sw
 oval(x,y+height*.31,width*.44,height*.09,'#00213366')
 ctx.drawImage(images[21],u,v,sw,sh,x-width/2,y-height/2,width,height)
}
function sailingShip(x,y,size,enemy=false){
 if(!enemy&&activeShip(s)!=null)return drawVessel(activeShip(s),x,y-size*.12,size)
 tile(ctx,17,enemy?1:0,1,x,y,size)
}
function tradeOffice(i=s.voyage?.route??0){
 const route=tradeRoutes[i]
 stage('Handelsroute · '+islands[route.id])
 campaign={mode:'trade',route:i}
 if(s.voyage){
  const remaining=tradeRemaining(s)
  campaign.returned=!remaining
  $('#orders').innerHTML='<b id="returnTime"></b><small>'+route.reward+' min bouwtijd na het lossen</small>'
  command(remaining&&testing?'Direct lossen':'Los de handelsbrik',()=>{
   const reward=unloadTrade(s,testing)
   if(!reward)return
   persist();goHome();note('Handelsbrik gelost · +'+reward+' min bouwtijd')
  },true).disabled=!!remaining&&!testing
 }else{
  const open=s.won.includes(route.id),owned=s.fleet?.includes(0)
  $('#orders').innerHTML='<b>'+clock(route.minutes*60000)+' varen · '+route.reward+' min bouwtijd</b><small>'+(open?(testing?'Gratis testvaart':costLine(cargoCost(s,i))):'Bevrijd eerst '+islands[route.id])+'</small>'
  command('‹ Vorige',()=>tradeOffice((i+2)%3))
  if(!open)command('Naar kaart',()=>visit(route.id),true)
  else if(!owned)command('Bouw handelsbrik',()=>yard(0,'',i),true)
  else command('Uitvaren',()=>{
   tick()
   const error=dispatch(s,i,testing)
   if(error){
    const small=$('#orders small')
    small.innerHTML=error+' · '+costLine(cargoCost(s,i))
    return
   }
   persist();tradeOffice(i)
  },true)
  command('Volgende ›',()=>tradeOffice((i+1)%3))
 }
 command('Haven',()=>{goHome();portMenu()})
}
function tradeView(t){
 const route=tradeRoutes[campaign.route],remaining=tradeRemaining(s)
 if(s.voyage){
  if(remaining===0&&!campaign.returned)return tradeOffice()
  const label=remaining?'Terug over '+clock(remaining):'Je handelsbrik ligt aan de kade'
  if($('#returnTime').textContent!==label)$('#returnTime').textContent=label
 }
 const {cy,height}=seaBounds(),portrait=height>w
 const r=Math.min(w*(portrait?.43:.23),height*(portrait?.27:.64))
 const a={x:w*(portrait?.29:.18),y:cy+height*(portrait?.26:.03)}
 const b={x:w*(portrait?.69:.82),y:cy-height*(portrait?.29:.12)}
 const offshore=r*(portrait?.74:.82)
 const sail=f=>({x:a.x+offshore+(b.x-a.x-2*offshore)*f+Math.sin(Math.PI*f)*r*(portrait?.15:0),y:a.y+r*.06+(b.y-a.y)*f+Math.sin(Math.PI*f)*r*(portrait?.03:.22)})
 ctx.save();ctx.beginPath()
 for(let n=0;n<=40;n++){const {x,y}=sail(n/40);ctx.lineTo(x,y)}
 ctx.strokeStyle='#ffe697b0';ctx.lineWidth=2;ctx.lineCap='round';ctx.setLineDash([3,8]);ctx.lineDashOffset=-t*6;ctx.stroke()
 ctx.restore()
 for(const loc of [a,b])waterLight(loc.x,loc.y,r*.9,'#41f3c8b3')
 tile(ctx,17,1,3,a.x,a.y,r)
 tile(ctx,17,s.land>=11?2:0,0,a.x-r*.14,a.y,r*.45)
 tile(ctx,17,route.id?2:0,3,b.x,b.y,r)
 tile(ctx,17,1,0,b.x-r*.16,b.y+r*.04,r*.34)
 chartName('Thuis',a.x,a.y+r*.25+15,false)
 chartName(islands[route.id],b.x,b.y+r*.25+15,true)
 const fraction=s.voyage?1-remaining/(route.minutes*60000):.25
 const location=sail(1-Math.abs(2*fraction-1))
 ctx.save();ctx.translate(location.x,location.y+3*Math.sin(t*1.45))
 if((fraction<.5)!==portrait)ctx.scale(-1,1)
 drawVessel(0,0,0,r*.58)
 ctx.restore();seaBirds(t)
}
function yard(i,message='',tradeRoute){
 const v=vessels[i],owned=s.fleet?.includes(i),active=activeShip(s)===i,locked=s.buildings[0].level<v.level
 const atSea=i===0&&!!s.voyage
 stage('Scheepswerf · '+v.name)
 campaign={mode:'yard',i}
 const cost=v.cost.map((n,k)=>n?n+' '+resources[k].toLowerCase():'').filter(Boolean).join(' · ')
 $('#orders').textContent=message||v.perk+' · '+(locked?'Vanaf stadhuis '+v.level:active?'Vlaggenschip':owned?'In bezit':testing?'Gratis testbouw':'Stadhuis '+v.level+' · '+cost)
 command('‹ Vorige',()=>yard((i+2)%3))
 command(atSea?'Op handelsvaart':locked?'Stadhuis '+v.level+' nodig':active?'In de vaart':owned?'Kies schip':'Bouw schip',()=>{
  const error=launchShip(s,i,testing)
  if(!error)persist()
  if(!error&&i===0&&tradeRoute!=null)return tradeOffice(tradeRoute)
  yard(i,error,tradeRoute)
 },true).disabled=active||locked||atSea
 command('Volgende ›',()=>yard((i+1)%3))
 if(tradeRoute!=null||atSea)command('Handelsroutes',()=>tradeOffice(tradeRoute))
 else command('Wereldkaart',()=>visit(Math.min(frontier(s),missions.length-1)))
}

// Feather the outside of each isometric foundation into the painted grass.
const groundTiles=[]
function terrainPad(b){
 const {x,y}=cells[b.cell],size=b.type?154:190
 const stage=s.buildings[0].level>=6?1:0
 if(!groundTiles[stage]){
  const base=trimmed(23,stage*630,700,624,554)
  const pad=document.createElement('canvas')
  pad.width=360;pad.height=212
  const g=pad.getContext('2d')
  g.drawImage(images[23],...base,0,0,360,212)
  g.globalCompositeOperation='destination-in'
  // Fade with a diamond-shaped mask rather than darkening the whole plot.
  for(let i=0;i<4;i++){
   const dirX=i%2?1:-1,dirY=i<2?1:-1
   const fade=g.createLinearGradient(180,106,180+dirX*46,106+dirY*78)
   fade.addColorStop(.71,'#000');fade.addColorStop(1,'#0000')
   g.fillStyle=fade;g.fillRect(0,0,360,212)
  }
  groundTiles[stage]=pad
 }
 ctx.save();ctx.translate(x,y)
 ctx.scale(b.cell%2?1:-1,1)
 ctx.drawImage(groundTiles[stage],-size*.7,-size*.36,size*1.4,size*.79)
 ctx.restore()
}
function freightZoom(){return Math.max(.45,Math.min(2.15,(w-54)/312,(h-132)/202))}
function trackTrain(){
 beforeFollowing=[cx,cy,z,manualView]
 close();note("");tracking=true;followWood=false;z=freightZoom()
}
function trainPosition(now=Date.now()){
 railMap=serviceRail(s,railMap,now)
 return railMap.last=trainAt(s,railMap,now)
}
function railCaption({leg,load,stop}){
 const destination=['Zagerij','Steengroeve','Haven','IJzermijn'][leg]
 const n=s.rail.load
 const status=stop<0?'Naar '+destination:['IJzermijn · laden','Zagerij · +'+2*n+' hout','Steengroeve · +'+2*n+' steen','Haven · +'+2*n+' ijzer'][stop]
 return status+' · '+load*n+' / '+4*n+' ijzer'
}
