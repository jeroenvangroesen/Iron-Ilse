import {planRail} from './railway.js'
import {activeShip,railSites,railClock,freightCount,vessels,launchShip,buildTime,family,population,wallEdges,pay} from './rules.js'
import {islands,factions,discoveries,researchPrice,learn,fortify,edgeCost,sampleVillage,reach,createBattle,stepBattle,bombard,settle} from './campaign.js'
import {soldier,drawCamp,villageSoldier} from './camp.js'
import {walkingRoute,walk} from './walking.js'
import {units,graduate,output,workplace,finishTestBuild,plots,plotCount,islandScale,harborAtScale,capacity,train,housing,fresh,unlocked,requirement,duration,cells,advance,rates,free,names,resources,cap,order,price} from './rules.js'
import {save,load,parse} from './storage.js'
const $=q=>document.querySelector(q), canvas=$('canvas'),ctx=canvas.getContext('2d'),panel=$('section')
const release='0.6.6'
let sandbox=false,originalVillage,wallTool='wall',campaign=null,worldButtons=[],lastStep=0,weather=0,soundOn=false,ambient
let tracking=false,railMap
let testing=true
try{testing=localStorage.getItem('iron-mode-'+release)!=='normal'}catch{}
let s=load(testing),selected,placing,mode='',timer
const images=await Promise.all(['island','b0','b1','b2','b3','stages','barracks','early','late','stone','masonry','residents','helpers','camp','soldiers','elite','fort','sea','industry','fleet','lumber','depot','homes'].map(async name=>{
 const img=new Image();img.src=name+'.webp';await img.decode();return img
}))
function uniform(source,filter){
 const sheet=document.createElement('canvas')
 sheet.width=source.width;sheet.height=source.height
 const g=sheet.getContext('2d')
 g.filter=filter;g.drawImage(source,0,0)
 return sheet
}
images[24]=images[22]
images[23]=images[21]
images[22]=images[20]
images[21]=images[19]
images[19]=uniform(images[15],'grayscale(.72) contrast(1.24) brightness(1.15)')
images[20]=uniform(images[14],'hue-rotate(135deg)')
const paths=[
'<path fill="#985026" d="M3 19L19 4Q31 3 30 16L13 30Z"/><circle fill="#ffbc64" cx="9" cy="23" r="7"/><path d="M8 25q-4-7 4-2M10 15L22 5" fill="none"/>',
'<path fill="#adbfc9" d="M2 23L6 10L19 4L29 12L31 24L15 29Z"/><path fill="#647184" d="M15 29L18 17L29 12L31 24Z"/><path fill="#ecffff" d="M6 10L19 4L29 12L18 17Z"/>',
'<path fill="#ffbc20" d="M5 31L12 21Q3 19 6 11L13 16Q8 10 14 6L18 11Q18 3 28 2L25 11Q33 10 27 16L21 17Q30 19 21 23L14 23Z"/>',
'<path fill="#8a4031" d="M2 23L7 9L18 4L29 12L31 24L15 29Z"/><path fill="#e88d57" d="M7 9L18 4L29 12L16 17Z"/><path fill="#344054" d="M8 21L15 14L21 23L14 26Z"/>',
'<path fill="#ac692e" d="M4 28L21 6L26 10L9 31Z"/><path fill="#cee4ed" d="M9 6L17 2L31 14L25 21Z"/>']
const icon=i=>'<svg viewBox="0 0 34 34" stroke="#432914" stroke-width="1.6">'+paths[i]+'</svg>'
$('aside').innerHTML=resources.map((r,i)=>'<button aria-label="'+r+'">'+icon(i)+'<b></b></button>').join('')
function note(msg){$('#note').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#note').textContent='',3200)}
function persist(){if(!sandbox&&!save(s,testing))note('Opslaan mislukt · exporteer een back-up')}
let drill=false,stoneDrill=false
function openCamp(sample){
 show('camp')
 drill=sample
 stoneDrill=s.buildings[0].level
 $('main').hidden=true
 $('#grounds').hidden=false
 refreshCamp()
}
function refreshCamp(){
 $('#campTitle').textContent=drill?'Demonstratie':'Legerkamp · '+s.recruits+'/'+housing(s)
 $('#era').hidden=!drill
 $('#era').textContent=stoneDrill>=11?'Staal':stoneDrill>=6?'Steen':'Hout'
 $('#switch').hidden=!testing
 $('#switch').textContent=drill?'Mijn leger':'Demo'
 const active=s.buildings.filter(b=>b.training)
 $('#schedule').textContent=drill?'Oefenploeg':active.length?active.map(b=>units[b.unit??0].name+' · '+clock(b.training-s.time)).join('  ·  '):!housing(s)?'Bouw een kazerne vanaf stadhuis 3':s.recruits>=housing(s)?'Kazerne vol':testing?'Kies een opleiding':'Graan · '+Math.floor(s.stock[2])
 units.forEach((unit,i)=>{
  const el=$('#unit'+i)
  el.disabled=drill||!housing(s)
  el.innerHTML=unit.name+' · '+(drill?[2,2,6]:s.troops)[i]+'<small>'+(drill?['Speerwerpen','Doelschieten','Formatie'][i]:testing?'Direct trainen':unit.food+' graan · '+unit.seconds+' s')+'</small>'
 })
}
$('#camp').onclick=()=>openCamp(testing&&!s.recruits)
$('#return').onclick=()=>{$('#grounds').hidden=true;$('main').hidden=false;close()}
$('#era').onclick=()=>{stoneDrill=stoneDrill>=11?1:stoneDrill>=6?11:6;refreshCamp()}
$('#switch').onclick=()=>openCamp(!drill)
units.forEach((_,i)=>$('#unit'+i).onclick=()=>{
 if(drill)return
 tick()
 const b=s.buildings.find(o=>o.type===5&&o.level&&!o.end&&!o.training)
 const error=b?train(s,b,testing,i):'Geen vrije kazerne'
 if(error){$('#schedule').textContent=error;return}
 if(testing)graduate(s,b)
 persist();refreshCamp()
})
function tick(){
 const oldLevel=s.buildings[0].level,before=free(s),army=s.recruits
 advance(s,Date.now())
 if(before!==free(s)||army!==s.recruits){
  if(selected&&mode==='detail')select(selected)
  if(mode==='build')$('#build').onclick()
  note(oldLevel!==s.buildings[0].level?'Eiland uitgebreid · 8 nieuwe bouwvakken':army!==s.recruits?'Rekruut klaar':'Bouw voltooid')
 }
 document.querySelectorAll('aside b').forEach((el,i)=>{el.textContent=testing?"∞":Math.floor(s.stock[i]);el.parentElement.hidden=!unlocked(s,i+1)})
 if(mode==='camp')refreshCamp()
 if(mode==='stock')refreshStock()
 $('#crew').innerHTML=icon(4)+free(s)
 $('#hq').textContent=(testing?(sandbox?'Proef · ':'Test · '):'Dorp ')+s.buildings[0].level
}
tick();setInterval(tick,500);setInterval(persist,5000)
addEventListener('pagehide',persist)
document.onvisibilitychange=()=>{tick();persist()}
function show(m,title=''){
 if(m){followWood=false;tracking=false}
 if(m!=='preview'&&demo){demo=null;overview=false;[cx,cy,z]=savedView;bounds()}
 mode=m;placing=null;selected=null
 panel.hidden=!m;$('footer').hidden=!!m
 panel.dataset.mode=m;panel.innerHTML=title;panel.scrollTop=0
}
function action(label,fn,gold=false){
 const el=document.createElement('button');el.innerHTML=label;el.onclick=fn
 if(gold)el.className='gold'
 panel.append(el)
}
let demo=null,overview=false,savedView
const close=()=>show('')
function preview(level){
 if(!demo)savedView=[cx,cy,z]
 show('preview','')
 const era=level<6?'Hout':level<11?'Steen':level<16?'Staal':'Elektriciteit'
 demo=names.map((_,type)=>({type,level,cell:[11,3,14,13,1,21,17,5,9,2,4,0,18,22,15][type]}))
 bounds()
 if(level>1)action('‹',()=>preview(level-1))
 action(era+' · '+level+' / 20',()=>preview(level%20+1),true)
 if(level<20)action('›',()=>preview(level+1))
 action(overview?'Dorp':plotCount(level)+' vakken',()=>{overview=!overview;preview(level)})
 action('Eiland',()=>{z=0;bounds()})
 action('Terug',close)
}
const costs=b=>testing?'Onbeperkt':price(b.type,b.level).map((v,i)=>v?v+' '+resources[i].toLowerCase():'').filter(Boolean).join(' · ')
function submit(b,cell){
 tick()
 const error=order(s,b,cell,testing)
 if(error)return note(error)
 close();tick();persist();note(b.end?'Bouw gestart':'Verplaatst')
}
function place(b){
 show('place','');placing=b;note('Tik op een vrij bouwvak')
 action('Annuleren',close)
 if(!b.level)panel.insertAdjacentHTML('beforeend',' '+costs(b)+' · '+clock(buildTime(b)))
}
function clock(ms){
 const sec=Math.ceil(ms/1000)
 return sec>=3600?Math.floor(sec/3600)+' u '+Math.floor(sec%3600/60)+' m':sec>=60?Math.floor(sec/60)+' m '+sec%60+' s':sec+' s'
}
function select(b){
 show('detail',names[b.type]+' · niveau '+b.level+'<small>'+details(b)+'</small>')
 selected=b
 const reason=requirement(s,b)
 if(!b.type){
  panel.insertAdjacentHTML('beforeend','<small>'+plotCount(s.land)+' bouwvakken</small>')
  const next=['','Steengroeve','Graanboerderij en kazerne','IJzermijn','Laatste houtfase','Steen'][b.level]
  panel.insertAdjacentHTML('beforeend','<small>'+(b.level>=16?'Elektriciteit':b.level>=11?'Industrie':b.level>=6?'Steen · Staal vanaf 11':'Hout')+(next?' · Hierna '+next:'')+'</small>')
 }
 if([1,2,4].includes(b.type)&&railSites(s))action('Volg trein',trackTrain)
 if(b.type===13&&b.level)action('Onderzoek',academy)
 if([5,6].includes(b.type)&&b.level)action('Legerkamp',()=>openCamp(false))
 if(reason)panel.insertAdjacentHTML('beforeend','<small>'+reason+'</small>')
 else action('Verbeter · '+clock(buildTime(b))+'<small style="color:#402610">'+costs(b)+'</small>',()=>submit(b),true)
 if(testing&&(!reason||b.end))action(b.end?'Direct klaar':'Instant upgrade',()=>{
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
 if(!b.end&&b.level)action('Verplaats',()=>place(b));action('Sluit',close)
}
let buildGroup=0
$('#build').onclick=()=>{
 show('build','Kies een gebouw · '+(plotCount(s.land)-s.buildings.length)+' vakken vrij<br>')
 if(buildGroup===2&&s.buildings[0].level>=2)action('Muren en vallen',edgesMenu)
 ;['Dorp','Opslag','Leger'].forEach((title,i)=>action(title,()=>{buildGroup=i;$('#build').onclick()},buildGroup===i))
 action('Sluit',close)
 panel.append(document.createElement('br'))
 const cards=document.createElement('div')
 cards.className='cards'
 panel.append(cards)
 for(const type of [[14,1,2,3,4,13],[9,10,11,12],[5,6,7,8]][buildGroup]){
  const n=names[type],i=type-1
  const b={type:i+1,level:0},reason=requirement(s,b)
  const {used,limit}=capacity(s,b.type)
  const count=used||limit?' · '+used+'/'+limit:''
  action('<canvas width="86" height="80"></canvas>'+n+count+'<small>'+(reason||costs(b))+'</small>',()=>place(b))
  const el=panel.lastChild
  cards.append(el);el.disabled=!!reason
  sprite(el.firstChild.getContext('2d'),b,43,61,73)
 }
}
$('#hq').onclick=()=>select(s.buildings[0])
$('#crew').onclick=()=>note(free(s)+' van 2 bouwers vrij')
function refreshStock(){
 const r=rates(s)
 const lines=resources.map((name,i)=>unlocked(s,i+1)?name+' · '+Math.floor(s.stock[i])+' / '+cap(s,i)+' · +'+Math.round(r[i])+'/min':'').filter(Boolean)
 if(s.rail){
  const n=s.rail.load
  lines.push('Elke 44 s gaat '+4*n+' ijzer van de mijn naar de trein.',
    'Leveringen · +'+2*n+' hout, +'+2*n+' steen, +'+2*n+' ijzer')
 }
 panel.querySelector('output').textContent=lines.join('\n')
}
$('aside').onclick=()=>{
 show('stock','Voorraad · basisproductie<output></output>')
 refreshStock()
 if(testing)panel.insertAdjacentHTML('beforeend','<small>Teststand · bouwen blijft gratis</small>')
 if(railSites(s))action('Volg goederentrein',trackTrain,true)
 action('Sluit',close)
}
$('#menu').onclick=()=>{
 show('menu','Iron Isles · '+release+'<small>'+(testing?'Testdorp · onbeperkte grondstoffen':'Gewoon dorp')+'</small>')
 action('Bewoners · '+population(s),peopleMenu)
 if(railSites(s))action('Volg goederentrein',trackTrain,true)
 if(testing)action('Bouw een woning · 20 s',tryHouse,true)
 if(testing)action(sandbox?'Proefdorp verlaten':'Proefdorp',toggleSample,true)
 if(testing&&!sandbox)action('Industrieel proefdorp',()=>toggleSample(11))
 if(testing&&!sandbox)action('Elektrisch proefdorp · 16',()=>toggleSample(16))
 action('Wereld & geluid',settingsMenu)
 action('Verslagen',reportsMenu)
 if(sandbox)return action('Sluit',close)
 action(testing?'Naar gewoon dorp':'Naar testdorp',()=>{
  if(!sandbox&&!save(s,testing))return note('Opslaan mislukt · maak eerst een back-up')
  testing=!testing
  try{localStorage.setItem('iron-mode-'+release,testing?'test':'normal')}catch{}
  s=load(testing);builders[0]={};builders[1]={}
  close();tick();resize();note(testing?'Testdorp':'Gewoon dorp')
 })
 action('Bouwfasen',()=>preview(1),true)
 action('Back-up',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}));a.download=(testing?'Iron-Isles-test-':'Iron-Isles-')+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)})
 action('Nieuw dorp',()=>{
  if(confirm('Opnieuw beginnen met alleen het stadhuis en de zagerij? Exporteer eerst een back-up als je dit dorp wilt bewaren.')){
   s=fresh(Date.now());close();tick();persist();resize()
  }
 })
 action('Herstel',()=>$('#file').click())
 action('Sluit',close)
}
$('#file').onchange=async e=>{
 try{const state=parse(await e.target.files[0].text())
 if(confirm('Huidige voortgang vervangen door deze back-up?')){s=state;tick();persist();close();resize()}}
 catch{note('Back-up onleesbaar')}
 e.target.value=''
}
let w,h,d,z,min,cx=770,cy=495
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
 w=innerWidth;h=innerHeight;d=Math.min(devicePixelRatio,2)
 canvas.width=w*d;canvas.height=h*d;z=fitted?0:event&&z?z:Math.max(w/1536,h/1024);bounds()
}
resize();addEventListener('resize',resize)
const world=(x,y)=>({x:cx+(x-w/2)/z,y:cy+(y-h/2)/z})
function zoom(f,x=w/2,y=h/2){
 const a=world(x,y);z=clamp(z*f,min,Math.max(w/1536,h/1024)*3);const b=world(x,y)
 cx+=a.x-b.x;cy+=a.y-b.y;bounds()
}
$('#fit').onclick=()=>{tracking=false;cx=780;cy=460;z=0;bounds()}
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
 if(!demo&&selected&&pick(world(start.x,start.y))===selected){drag=selected;place(drag)}
 start=null
 }
 if(!drag){cx-=(e.x-a.x)/z;cy-=(e.y-a.y)/z;bounds()}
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
 if(Math.hypot(p.x-dock.x,p.y-dock.y)<84*islandScale(mapLevel()))return portMenu()
 if(demo)return
 if(placing){
 const i=plots(mapLevel()).findIndex(c=>Math.abs(c.x-p.x)/104+Math.abs(c.y-p.y)/62<=1)
 submit(placing,i);return
 }
 const b=pick(p);if(b)select(b);else close()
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
  const [u,v,sw,sh]=[[505,595,504,426],[0,612,501,407],[1021,620,515,404]][b.type===0?0:b.type===4?1:2]
  return g.drawImage(images[21],u,v,sw,sh,x-size/2,y-size*.63,size,size*.84)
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
 ctx.save();ctx.translate(x,y);ctx.scale(face,1)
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
   oval(26,-2,11,6,'#77411d');oval(26,-6,11,4,'#edb86a');oval(26,-6,6,2,'#b67a3e')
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
 const sites=s.buildings.filter(b=>b.type&&b.type<=4&&b.level)
 for(const b of s.buildings)if(b.type===5&&b.level&&(b.training||s.recruits)){
  const p=cells[b.cell]
  list.push({x:p.x+45,y:p.y+33,face:-1,job:6,unit:b.training?b.unit??0:s.troops.findIndex(n=>n>0),time:t+b.cell})
 }
 for(const b of sites){
  const {x,y}=cells[b.cell]
  list.push({x:x-63,y:y+23,face:1,job:b.type,time:t+b.cell})
 }
 builders.forEach((worker,i)=>{
  const task=s.buildings.find(b=>b.end&&b.worker===i)
  const home=workplace(s,i)||s.buildings[0]
  const waiting=task?.type===14&&Date.now()-task.shipment<10000
  const target=waiting?home:task||home
  const side=task&&!waiting?-1:i===0?1:-1
  const x=cells[target.cell].x+side*(task&&!waiting?32:i?15:65)
  const y=cells[target.cell].y+(task&&!waiting?45:i?52:25)
  worker.x??=x;worker.y??=y
  const walking=walk(worker,{x,y},s.buildings,dt)
  if(task?.type===14&&Date.now()-task.shipment>=10000&&Date.now()-task.shipment<14000){
   const p=along(roads().paths[1],(Date.now()-task.shipment-10000)/4000)
   Object.assign(worker,p,{key:null});list.push({...p,x:p.x-p.face*34,job:0,time:t,walking:true});return
  }
  list.push({x:worker.x,y:worker.y,face:walking?worker.face||-side:-side,job:task&&!waiting?0:home.type,helper:(!task||waiting)&&home.type>0,time:t+i*1.6,walking})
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
function frame(t){
 requestAnimationFrame(frame)
 if(t-last<(pointers.size?12:40))return
 last=t;t/=1000
 if(campaign)return paintCampaign(t)
 if(mode==='camp')return drawCamp(ctx,images,w,h,d,t,drill?[2,2,6]:s.troops,drill?stoneDrill:s.buildings[0].level)
 const trainState=!demo&&s.rail&&railSites(s)?trainPosition():null
 if(tracking&&trainState){cx=trainState.p.x+15;cy=trainState.p.y-30}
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
 for(const [x,y] of [[288,602],[1180,193],[435,807],[1250,660]])palm(x,y,t)
 for(let i=0;i<30;i++)oval(440+i%9*3,207+(i*17+t*96)%57,1.3,5,'#ddffff77')
 ctx.restore()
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
 ctx.beginPath();for(const [x,y] of [[0,-59],[100,0],[0,59],[-100,0]])ctx.lineTo(c.x+x,c.y+y)
 ctx.closePath();ctx.fillStyle=(demo||s.buildings).some(b=>b.cell===i)?'#be362465':i>=plotCount(land-1)&&land>1?'#ffc448aa':'#085e5060';ctx.fill();ctx.strokeStyle='ivory';ctx.lineWidth=2;ctx.stroke()
 })
 const transport=demo?[]:woodRoute(t)
 if(trainState)tracks()
 if(!demo)drawEdges(mode==='edges')
 if(selected&&reach(selected)){
  ctx.beginPath();const loc=cells[selected.cell];ctx.arc(loc.x,loc.y,reach(selected),0,Math.PI*2);ctx.fillStyle='#ffcb4426';ctx.fill();ctx.strokeStyle='#ffdc79';ctx.lineWidth=2;ctx.stroke()
 }
 hits=(demo||s.buildings).map(b=>({...cells[b.cell],b,size:b.type?154:190})).sort((a,b)=>a.y-b.y)
 if(trainState)transport.push(...trainParts(trainState,t))
 const scene=demo?hits:[...hits,...transport,...residents(t)].sort((a,b)=>a.y-b.y)
 for(const item of scene){
 if(item.draw){item.draw();continue}
 if(item.job===6){villageSoldier(ctx,images,level,item.unit,item.x,item.y,t);continue}
 if(!item.b){person(item);continue}
 const {x,y,size,b}=item
 oval(x+2,y+size*.095,size*.41,size*.135,'#28190977')
 if(selected===b)oval(x,y,size*.53,size*.26,'#ffec8cbd')
 ctx.globalAlpha=b.level?1:.6
 sprite(ctx,b,x,y,size,demo?.[0].level)
 if(!demo)animateSite(b,x,y,t)
 ctx.globalAlpha=1
 if(b.end){
 ctx.fillStyle='#422c20';ctx.fillRect(x-61,y-22,122,9)
 ctx.fillStyle='#ffd064';ctx.fillRect(x-60,y-21,120*Math.max(0,1-(b.end-s.time)/buildTime(b)),7)
 }
 if(b.end||b.training){
 ctx.font='bold 22px system-ui';ctx.textAlign='center';ctx.lineWidth=5;ctx.strokeStyle='#243338';ctx.fillStyle='#ffe393'
 const label=clock((b.end||b.training)-s.time)
 ctx.strokeText(label,x,y+22);ctx.fillText(label,x,y+22)
 }
 }
 hits.reverse()
 if(!demo)ambience(t)
 if(tracking&&trainState)railCaption(trainState)

}
// EXPEDITION
requestAnimationFrame(frame)
setTimeout(()=>{$('#intro').style.opacity=0;setTimeout(()=>$('#intro').remove(),520)},850)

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
  persist();originalVillage=s;sandbox=true;s=sampleVillage(level===16?16:level===11?11:6)
 }else{
  s=originalVillage;sandbox=false
 }
 close();tick();cx=780;cy=460;resize()
 note(sandbox?'Proefdorp · tijdelijk · tik op Haven':'Testdorp hersteld')
}
function academy(){
 show('research','Academie · '+s.medals+' medailles<small>Elke rang kost één medaille en grondstoffen</small>')
 discoveries.forEach((name,i)=>{
  const l=s.research[i]
  action(name+' · '+l+'/5<small>'+(i===3?'+10% productie':'+22% kracht')+'</small><small>'+researchPrice(l).join(' / ')+'</small>',()=>{
   const error=learn(s,i,testing)
   if(error)return note(error)
   tick();persist();academy()
  })
 })
 panel.insertAdjacentHTML('beforeend','<small>Hout / steen / graan / ijzer</small>')
 action('Sluit',close)
}
function reportsMenu(){
 show('reports','Logboek · '+s.medals+' medailles')
 for(const text of s.reports.length?s.reports:['Nog geen gevechten']){
  const line=document.createElement('small');line.textContent=text;panel.append(line)
 }
 action('Sluit',close)
}
function settingsMenu(){
 show('settings','Eiland & geluid<br>')
 for(const [i,name] of ['Dagcyclus','Zon','Nacht','Regen'].entries())action(name,()=>{weather=i;settingsMenu()},i===weather)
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
 if(type>=9&&type<=12){
  g.save();g.translate(x,y)
  g.fillStyle=['#dd8849','#bfd2dd','#ffce46','#af4234'][type-9]
  g.strokeStyle='#432610';g.lineWidth=2;g.beginPath();g.arc(0,0,size*.09,0,Math.PI*2);g.fill();g.stroke()
  g.fillStyle='#2c1f15';g.font='bold '+size*.12+'px system-ui';g.textAlign='center';g.fillText(resources[type-9][0],0,size*.043);g.restore()
 }
}
function animateSite(b,x,y,t){
 if(b.end&&b.type!==14){
  ctx.strokeStyle='#7d421d';ctx.lineWidth=5
  for(const sign of [-1,1]){
   ctx.beginPath();ctx.moveTo(x+sign*64,y+12);ctx.lineTo(x+sign*64,y-89);ctx.lineTo(x-sign*64,y-25);ctx.stroke()
  }
  ctx.fillStyle='#e2aa5f';ctx.fillRect(x-76,y-70,152,7)
 }
 if(!b.level)return
 const hall=s.buildings[0].level
 if(b.type===7)villageSoldier(ctx,images,hall,1,x,y-94,t)
 if(b.type===6){
  const sheet=images[hall>=11?19:hall>=6?15:14]
  soldier(ctx,sheet,3,1,x+51,y+26,37)
  if(s.troops[1])soldier(ctx,sheet,1,Math.floor(t*2)%4,x-59,y+28,44)
  if(s.troops[0])soldier(ctx,sheet,0,Math.floor(t*2)%4,x-36,y+54,43)
  for(let i=0;i<Math.min(3,s.troops[2]);i++)soldier(ctx,sheet,2,Math.floor(t*7)%4,x+38*i-29+Math.sin(t)*22,y+76,44,Math.cos(t)>0?1:-1)
 }
 if(b.type>=9&&b.type<=12){
  const i=b.type-9
  ctx.fillStyle='#351e13';ctx.fillRect(x-42,y+24,84,8)
  ctx.fillStyle='#ffc95d';ctx.fillRect(x-40,y+26,80*s.stock[i]/cap(s,i),4)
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
function barrier(x,y,u,v,kind){
 ctx.save();ctx.translate(x,y)
 if(kind==='trap'){
  oval((u-x)/2,(v-y)/2,18,9,'#3f2a23')
  for(let i=-1;i<2;i++){ctx.fillStyle='#e6c8a4';ctx.fillRect((u-x)/2+i*9,(v-y)/2-12,4,13)}
 }else{
  const stone=s.buildings[0].level>=6
  for(let n=0;n<=10;n++){
   const i=y<v?n:10-n
   if(kind==='gate'&&i>2&&i<8)continue
   const high=kind==='gate'?42:27+i%2*4
   const px=(u-x)*i/10,py=(v-y)*i/10
   ctx.fillStyle=stone?'#635647':'#5d311b';ctx.fillRect(px-7,py-high,14,high)
   ctx.fillStyle=stone?'#b8a986':'#a26434';ctx.fillRect(px-5,py-high,9,high-3)
   oval(px,py-high,7,4,stone?'#efe0b3':'#efbb71')
  }
  if(kind==='gate'){
   ctx.strokeStyle='#164756';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(0,-43);ctx.lineTo(u-x,v-y-43);ctx.stroke()
  }
 }
 ctx.restore()
}
let edgeLevel,edgeList
function drawEdges(edit){
 if(edgeLevel!==s.land){edgeLevel=s.land;edgeList=wallEdges(edgeLevel)}
 for(const [key,[[x,y],[u,v]]] of edgeList){
  if(s.walls[key])barrier(x,y,u,v,s.walls[key])
  if(edit){
   ctx.lineWidth=2;ctx.strokeStyle='#fff5cbad';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
   oval((x+u)/2,(y+v)/2,9,7,'#ffcb46')
  }
 }
}
function ambience(t){
 const night=weather===2?1:weather===0?Math.max(0,-Math.cos(t*.032)):0
 ctx.save();ctx.setTransform(d,0,0,d,0,0)
 ctx.fillStyle='rgba(10,24,76,'+night*.53+')';ctx.fillRect(0,0,w,h)
 if(night)for(const b of s.buildings){
  const p=cells[b.cell],x=w/2+(p.x-cx)*z,y=h/2+(p.y-cy-24)*z
  const glow=ctx.createRadialGradient(x,y,0,x,y,43*z)
  glow.addColorStop(0,'rgba(255,215,114,'+night+')');glow.addColorStop(1,'#ff991100')
  ctx.fillStyle=glow;ctx.fillRect(x-45*z,y-45*z,90*z,90*z)
 }
 if(weather===3){
  ctx.fillStyle='#263a6138';ctx.fillRect(0,0,w,h)
  ctx.strokeStyle='#d2f3ff94';ctx.lineWidth=1;ctx.beginPath()
  for(let i=0;i<170;i++){
   const x=(i*317+t*94)%w,y=(i*213+t*(390+i%11*12))%h
   ctx.moveTo(x,y);ctx.lineTo(x+3,y+15)
  }
  ctx.stroke()
 }
 for(let i=0;i<4;i++){
  const x=(t*31+i*25)%(w+120)-50,y=h*.23+i*8+9*Math.sin(i+t)
  ctx.strokeStyle='#33322999';ctx.lineWidth=2;ctx.beginPath()
  ctx.moveTo(x-6,y+4*Math.sin(t*5));ctx.lineTo(x,y);ctx.lineTo(x+6,y+4*Math.sin(t*5));ctx.stroke()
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
let chosen=0,formation=[0,0,0],aiming=false,combatScale=1
function portMenu(){
 show('port','Haven · '+s.won.length+' / 6 eilanden<small>Veroverd gebied levert extra grondstoffen</small>')
 action('Scheepswerf',()=>yard(activeShip(s)??0),true)
 if(railSites(s))action('Volg goederentrein',trackTrain)
 action('Wereldkaart',openWorld,true)
 action('Verdediging testen',()=>startBattle(-1,1))
 action('Verslagen',reportsMenu)
 if(testing&&!sandbox)action('Proefdorp',toggleSample)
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
 $('#orders').textContent=''
 commands.replaceChildren()
 worldButtons=[]
}
function goHome(){
 if(campaign?.mode==='fight'){const b=campaign.battle;b.finished=true;b.win=false;settle(s,b)}
 campaign=null;theatre.hidden=true;$('main').hidden=false;close();tick();persist()
}
$('#home').onclick=goHome
function openWorld(){
 stage('De IJzerzee · '+s.medals+' medailles')
 campaign={mode:'map'}
 aiming=false
 if(chosen>=s.charted)chosen=0
 const locked=chosen>=s.charted
 $('#orders').textContent=islands[chosen]+' · '+factions[chosen%3]+' · '+(s.won.includes(chosen)?'Veroverd':'Sterkte '+(chosen+1))
 if(!locked)command('Troepen inschepen',embark,true)
 if(s.charted<6){
  const price=30*s.charted
  command('Verken · '+price+' hout',()=>{
   if(!pay(s,[price,0,0,0],testing))return $('#orders').textContent='Niet genoeg hout'
   chosen=s.charted++;persist();openWorld()
  })
 }
 command('Oefenaanval',()=>startBattle(-1,1))
}
function embark(){
 if(!s.recruits){
  $('#orders').textContent='Leid eerst soldaten op in de kazerne'
  commands.replaceChildren()
  command('Legerkamp',()=>{goHome();openCamp(false)},true)
  if(testing&&!sandbox)command('Proefdorp',()=>{goHome();toggleSample();openWorld()})
  return
 }
 let left=shipSize()
 formation=s.troops.map(n=>{const amount=Math.min(left,n);left-=amount;return amount})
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
 campaign={mode:'landing'}
 $('#orders').textContent='Vernietig het fort. Tik tijdens de strijd op je doel.'
 for(const [i,name] of ['West','Zuid','Oost'].entries())command(name,()=>startBattle(chosen,i),true)
 command('Terug',manifest)
}
function startBattle(id,side){
 stage(id<0?'Verdedig je stadhuis':'Aanval · '+islands[id])
 campaign={mode:'fight',battle:createBattle(s,id,side,formation),arrival:0}
 lastStep=performance.now()/1000
 aiming=false
 command('Artillerie · '+campaign.battle.shells,()=>{
  aiming=!aiming
  commands.firstChild.classList.toggle('gold',aiming)
 })
 command('Terugtrekken',()=>{
  const b=campaign.battle;b.finished=true;b.win=false;finishFight(b)
 })
}
function finishFight(b){
 const result=settle(s,b)
 if(!result)return
 persist()
 tone(b.win?740:165,.85,.08)
 campaign.mode='result'
 $('#headline').textContent=b.win?'Overwinning':'Terugtocht'
 $('#orders').textContent=result
 commands.replaceChildren()
 command('Wereldkaart',openWorld,true)
 command('Dorp',goHome)
}
theatre.addEventListener('click',e=>{
 if(e.target!==theatre||!campaign)return
 const x=e.clientX,y=e.clientY
 if(campaign.mode==='map'){
  const marker=worldButtons.find(p=>Math.hypot(x-p.x,y-p.y)<p.r)
  if(!marker)return
  if(marker.i>=s.charted)return $('#orders').textContent='Verken eerst het volgende gebied'
  chosen=marker.i;openWorld()
 }
 if(campaign.mode==='fight'){
  const b=campaign.battle
  const targets=(b.defense?b.army:b.structures).filter(o=>o.hp)
  const score=o=>Math.hypot(w/2+(o.x-780)*combatScale-x,h*.46+(o.y-460-(b.defense?18:40))*combatScale-y)
  const target=targets.sort((a,b)=>score(a)-score(b))[0]
  if(!target||score(target)>Math.max(45,105*combatScale))return
  if(aiming){
   bombard(b,target);tone(85,.45,.16);aiming=false
   commands.firstChild.classList.remove('gold')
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
function oceanBackdrop(t){
 const g=ctx.createLinearGradient(0,0,w,h)
 g.addColorStop(0,'#006d85');g.addColorStop(.6,'#139f9b');g.addColorStop(1,'#00294b')
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
 ctx.save();ctx.globalAlpha=.34;ctx.translate(t*3%440,0);ctx.fillStyle=ocean;ctx.fillRect(-440,0,w+440,h);ctx.restore()
}
function seaMap(t){
 oceanBackdrop(t)
 worldButtons=[]
 const tall=w<h
 const size=Math.min(tall?w*.31:w*.175,tall?h*.155:h*.283)
 const positions=tall?[[.24,.25],[.72,.26],[.32,.46],[.76,.51],[.22,.68],[.69,.72]]:[[.13,.37],[.31,.65],[.44,.32],[.56,.63],[.7,.34],[.87,.6]]
 ctx.save();ctx.strokeStyle='#ffecacb5';ctx.setLineDash([5,9]);ctx.lineWidth=2
 ctx.beginPath();positions.forEach(([x,y])=>ctx.lineTo(w*x,h*y));ctx.stroke();ctx.restore()
 positions.forEach(([px,py],i)=>{
  const x=px*w,y=py*h
  worldButtons.push({x,y,r:size*.62,i})
  const hidden=i>=s.charted
  ctx.save()
  if(hidden)ctx.globalAlpha=.24
  if(chosen===i)oval(x,y+size*.14,size*.61,size*.23,'#ffe085aa')
  tile(ctx,17,i%3,3,x,y+size*.15,size)
  ctx.restore()
  if(hidden)for(let k=0;k<8;k++)oval(x+Math.sin(k*2.7+t*.18)*size*.36,y+Math.cos(k*11)*size*.19,size*.31,size*.18,'#dae9e99c')
  label(hidden?'Mist':(s.won.includes(i)?'✓ ':'')+islands[i],x,y+size*.42,chosen===i)
 })
}
function statusBar(o,width){
 if(o.hp===o.max)return
 ctx.fillStyle='#522814';ctx.fillRect(o.x-width/2,o.y+12,width,7)
 ctx.fillStyle=o.unit===undefined?'#ff7056':'#9de256';ctx.fillRect(o.x-width/2,o.y+12,width*o.hp/o.max,7)
}
function battleView(b,t,arrival){
 const scale=b.fieldScale
 combatScale=Math.min(w/1270,h/920)/scale
 const k=combatScale
 ctx.save();ctx.translate(w/2,h*.46);ctx.scale(k,k);ctx.translate(-780,-460)
 ctx.drawImage(coast,780-780*scale,460-460*scale,1536*scale,1024*scale)
 for(const o of b.barriers)if(o.hp)barrier(o.x1,o.y1,o.x2,o.y2,o.type)
 for(const o of b.structures){
  if(!o.hp){
   oval(o.x,o.y,60,21,'#5441339c')
   for(let j=0;j<7;j++)oval(o.x+Math.sin(j)*43,o.y+Math.cos(j*2.2)*12,13,9,'#694d3e')
   continue
  }
  if(o===b.focus)oval(o.x,o.y,114,48,'#ffb83ad0')
  if(b.defense)sprite(ctx,s.buildings[b.structures.indexOf(o)],o.x,o.y,154)
  else tile(ctx,17,o.type-14,2,o.x,o.y,o.type===14?196:142)
  if(o.hp<o.max*.55)for(let j=0;j<5;j++)oval(o.x+j*3,o.y-70-((t*32+j*13)%70),12,14,'#48382e78')
  statusBar(o,105)
 }
 const [ex,ey]=b.entry
 const drift=Math.max(0,1-arrival)*240
 sailingShip(780+ex*scale+Math.sign(ex)*drift,460+ey*scale+58+drift,132,b.defense)
 if(arrival>=1)for(const a of b.army){
  if(!a.hp)continue
  if(a===b.focus)oval(a.x,a.y,35,13,'#ff8819')
  soldier(ctx,images[b.defense?20:s.buildings[0].level>=11?19:s.buildings[0].level>=6?15:14],a.unit,Math.floor(t*5)%4,a.x,a.y,64,a.x<780?1:-1)
  ctx.filter='none'
  statusBar(a,45)
 }
 for(const e of b.effects){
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
}
function paintCampaign(t){
 ctx.setTransform(d,0,0,d,0,0)
 if(campaign.mode==='map')return seaMap(t)
 oceanBackdrop(t)
 if(campaign.mode==='yard'){
  const width=Math.min(w*.68,h*.62)
  return drawVessel(campaign.i,w*.5,h*.47+4*Math.sin(t*1.6),width)
 }
 if(campaign.mode==='manifest'){
  const size=Math.min(w*.5,h*.48)
  sailingShip(w*.5,h*.54+Math.sin(t*2)*4,size)
  return
 }
 if(campaign.mode==='landing')return battleView(createBattle(s,chosen,1,formation),t,0)
 const b=campaign.battle
 const dt=clamp(t-lastStep,0,.1);lastStep=t
 if(campaign.mode==='fight'){
  campaign.arrival+=dt*.65
  if(campaign.arrival>1)stepBattle(b,dt)
  $('#orders').textContent=campaign.arrival<1?'Ontschepen…':aiming?'Tik op een doel voor artillerie':'Tik op een doel · '+b.army.filter(a=>a.hp).length+' '+(b.defense?'piraten':'soldaten')+' · '+Math.ceil(65-b.elapsed)+' s'
  if(b.finished)finishFight(b)
 }
 battleView(b,t,campaign.arrival)
}

function palm(x,y,t){
 ctx.save();ctx.translate(x,y)
 oval(0,0,24,7,'#162b1266')
 ctx.strokeStyle='#704325';ctx.lineWidth=7
 ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(10,-32,4,-56);ctx.stroke()
 ctx.translate(4,-56)
 for(let i=0;i<9;i++){
  ctx.save();ctx.rotate(i*.7+Math.sin(t*1.6+i+x)*.11)
  ctx.scale(1,.7)
  ctx.fillStyle=['#347629','#75a72c','#519523','#98bf37'][i%4]
  ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(21,-18,40,6)
  ctx.quadraticCurveTo(21,-3,0,0);ctx.fill()
  ctx.restore()
 }
 ctx.restore()
}

// Wood transport follows the same obstacle map as the builders.
let roadCache,followWood=false
function peopleMenu(){
 show('people',population(s)+' bewoners · '+s.buildings.filter(b=>b.type===14&&b.level).length+' woningen<small>2 bouwers · houthakker · voerman · zager</small><small>Per woning komt een gezin van twee. Elke minuut komt er één bewoner bij tot de woning vol is. Elk gezin levert 3 extra hout per minuut.</small>')
 action('Volg de houtkar',()=>{close();followWood=true;frameRoute()})
 action('Woning plaatsen',()=>{const b={type:14,level:0},reason=requirement(s,b);if(reason)return note(reason);place(b)},true)
 action('Sluit',close)
}
function tryHouse(){
 const b={type:14,level:0}
 const cell=[17,16,13,15,...plots(s.land).keys()].find(i=>!s.buildings.some(o=>o.cell===i))
 const error=order(s,b,cell,true)
 if(error)return note(error)
 close();tick();persist();followWood=true;frameRoute()
}
function frameRoute(){
 const {forest,mill,door}=roads()
 const left=Math.min(forest.x,mill.x,door.x)-90,right=Math.max(forest.x,mill.x,door.x)+90
 const top=Math.min(forest.y,mill.y,door.y)-135,bottom=Math.max(forest.y,mill.y,door.y)+52
 cx=(left+right)/2;cy=(top+bottom)/2
 z=Math.min(1.45,w/(right-left),(h-126)/(bottom-top));bounds()
}
function roads(){
 const saw=s.buildings.find(o=>o.type===1&&o.level)||s.buildings[0]
 const site=s.buildings.find(o=>o.type===14&&o.end)||s.buildings.find(o=>o.end&&o!==saw)||s.buildings.find(o=>o.type===9&&o.level)||s.buildings[0]
 const key=[s.land,site.cell,saw.cell,...s.buildings.map(o=>o.cell+":"+o.level)].join('/')
 if(roadCache?.key===key)return roadCache
 const obstacles=s.buildings.map(o=>cells[o.cell])
 const front=b=>({x:cells[b.cell].x,y:cells[b.cell].y+60})
 const forest={x:780-480*islandScale(s.land),y:486}
 const mill=front(saw),door=front(site)
 const path=(a,b)=>walkingRoute(a,b,obstacles)
 return roadCache={key,forest,mill,door,site,paths:[path(forest,mill),path(mill,door),path(door,mill),path(mill,forest)],lanes:s.buildings.filter(o=>o.type===14&&o.level).map(b=>({b,path:path(front(b),mill)}))}
}
function along(points,f){
 const lengths=points.slice(1).map((b,i)=>Math.hypot(b.x-points[i].x,b.y-points[i].y))
 let dist=lengths.reduce((a,b)=>a+b,0)*f
 for(let i=0;i<lengths.length;i++){
  const a=points[i],b=points[i+1],n=lengths[i]
  if(dist<=n||i===lengths.length-1)return {x:a.x+(b.x-a.x)*dist/(n||1),y:a.y+(b.y-a.y)*dist/(n||1),face:b.x>=a.x?1:-1}
  dist-=n
 }
 return {...points[0],face:1}
}
function roadLine(points){
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round'
 ctx.beginPath();for(const p of points)ctx.lineTo(p.x,p.y)
 for(const [width,color] of [[18,'#72431e99'],[14,'#dcac62'],[8,'#c38c49'],[5,'#e1b671']]){
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
 }
 ctx.restore()
}
function timber(i,x,y,width){
 const [u,v,sw,sh]=[[0,0,415,469],[440,0,387,471],[850,0,408,469],[0,502,408,296],[413,480,423,319],[840,480,421,320],[0,822,410,425],[417,817,398,430],[819,808,442,439]][i]
 const rect=trimmed(22,u,v,sw,sh),height=width*rect[3]/rect[2]
 ctx.drawImage(images[22],...rect,x-width/2,y-height,width,height)
}
function cargo(planks){timber(planks?7:6,0,-6,32)}
function wagon(p,t,load,moving){
 person({...p,job:0,walking:true,time:moving?t:0,x:p.x+p.face*36})
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.face,1)
 oval(-5,0,30,6,'#35261366')
 timber(3+load,0,moving?Math.sin(t*16):0,60)
 ctx.restore()
}
function woodRoute(t){
 const {forest,mill,door,site,paths,lanes}=roads()
 const now=Date.now(),elapsed=(now-(site.shipment??0))/1000
 const a=site.shipment!=null?Math.max(0,elapsed)%20:now/1000%20
 const items=[]
 for(const path of [paths[0],paths[1],...lanes.filter(l=>l.b!==site).map(l=>l.path)])roadLine(path)
 for(const lane of lanes){
  const cycle=Math.max(0,now-lane.b.settled)%20000/20000
  const returning=cycle>=.5
  const worker=along(lane.path,returning?2-2*cycle:2*cycle)
  const face=returning?-worker.face:worker.face
  items.push({...worker,draw:()=>{
   person({...worker,face,walking:true,job:0,time:t})
   if(returning){
    ctx.save();ctx.translate(worker.x,worker.y-14);ctx.scale(.72,.72);cargo(true);ctx.restore()
   }
  }})
  const home=cells[lane.b.cell]
  items.push({x:home.x+54,y:home.y+20,job:1,face:-1,time:t+lane.b.cell})
 }
 const leg=a<7?0:a<14?1:a<17?2:3
 const f=clamp((a-[3,10,14,17][leg])/[4,4,3,3][leg],0,1)
 const p=along(paths[leg],f)
 items.push({...p,draw:()=>wagon(p,t,a>=3&&a<7?1:a>=10&&a<14?2:0,f>0)})
 items.push({...forest,draw:()=>{
  ctx.save();ctx.translate(forest.x,forest.y)
  oval(0,0,21,6,'#43261255')
  timber(1,0,2,33)
  if(a<3||a>15){
   if(a<3)ctx.rotate(-Math.pow(clamp((a-2.2)/.8,0,1),2)*1.48)
   if(a>15)ctx.scale((a-15)/5,(a-15)/5)
   timber(a>15&&a<17?2:0,0,0,111)
  }
  ctx.restore()
 }})
 items.push({x:forest.x-28,y:forest.y+4,face:1,job:1,helper:true,time:a<3?t:0})
 if(a>=7&&a<10)items.push({...mill,draw:()=>{
  timber(8,mill.x-36,mill.y+4,65)
  timber(a>8.8?7:6,mill.x-52+(a-7)*13,mill.y-27,26)
 }})
 if(a>=14&&a<18)items.push({...door,draw:()=>{ctx.save();ctx.translate(door.x+22,door.y);cargo(true);ctx.restore()}})
 if(followWood||site.shipment!=null&&elapsed<20){
  const title=a<3?'1 · Boom vellen':a<7?'2 · Stammen vervoeren':a<10?'3 · Planken zagen':a<14?'4 · Planken leveren':site.end?'5 · Timmeren':'5 · Voorraad aanvullen'
  items.push({y:Infinity,draw:()=>{
   ctx.save();ctx.translate(cx,cy+(76-h/2)/z);ctx.scale(1/z,1/z);label(title,0,0,true);ctx.restore()
  }})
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
 const [u,v,sw,sh]=[[0,268,489,339],[498,265,515,326],[1021,274,515,347]][i]
 const height=width*sh/sw
 oval(x,y+height*.31,width*.44,height*.09,'#00213366')
 ctx.drawImage(images[21],u,v,sw,sh,x-width/2,y-height/2,width,height)
}
function sailingShip(x,y,size,enemy=false){
 if(!enemy&&activeShip(s)!=null)return drawVessel(activeShip(s),x,y-size*.12,size)
 tile(ctx,17,enemy?1:0,1,x,y,size)
}
function yard(i,message=''){
 const v=vessels[i],owned=s.fleet?.includes(i),active=activeShip(s)===i,locked=s.buildings[0].level<v.level
 stage('Scheepswerf · '+v.name)
 campaign={mode:'yard',i}
 const cost=v.cost.map((n,k)=>n?n+' '+resources[k].toLowerCase():'').filter(Boolean).join(' · ')
 $('#orders').textContent=message||v.perk+' · '+(locked?'Vanaf stadhuis '+v.level:active?'Vlaggenschip':owned?'In bezit':testing?'Gratis testbouw':'Stadhuis '+v.level+' · '+cost)
 command('‹ Vorige',()=>yard((i+2)%3))
 command(locked?'Stadhuis '+v.level+' nodig':active?'In de vaart':owned?'Kies schip':'Bouw schip',()=>{
  const error=launchShip(s,i,testing)
  if(!error)persist()
  yard(i,error)
 },true).disabled=active||locked
 command('Volgende ›',()=>yard((i+1)%3))
 command('Wereldkaart',openWorld)
}

// A soft, broken edge lets grass show through the apron beneath each foundation.
function terrainPad(b){
 const {x,y}=cells[b.cell],size=b.type?154:190
 const left=s.buildings[0].level>=6?630:0
 const base=trimmed(23,left,700,624,554)
 ctx.save();ctx.translate(x,y)
 ctx.scale(b.cell%2?1:-1,1)
 oval(0,6,size*.54,size*.245,'#3b311344')
 ctx.drawImage(images[23],...base,-size*.62,-size*.315,size*1.24,size*.66)
 ctx.restore()
}
function trackTrain(){
 close();note("");tracking=true;followWood=false;z=Math.min(1.85,w/340,(h-100)/174)
}
function trainPosition(){
 const sites=railSites(s)
 const key=[s.land,...s.buildings.map(b=>b.cell),...sites.map(b=>b.cell)].join('/')
 if(key!==railMap?.key||railMap.owner!==s){
  const previous=railMap?.owner===s?railMap.last:null
  railMap={key,owner:s,...planRail(s),previous}
 }
 const a=railClock(s,Date.now()),{marks,at}=railMap
 const stop=a<8?0:a<13?-1:a<15?1:a<20?-1:a<22?2:a<29?-1:a<33?3:-1
 const leg=a<13?0:a<20?1:a<29?2:3
 const f=clamp((a-[8,15,22,33][leg])/[5,5,7,11][leg],0,1)
 const start=marks[leg],end=marks[(leg+1)%4],progress=f*f*(3-2*f)
 let d=start+(end-start)*progress
 // During a relocation join the closest safe point on the new leg, then
 // cover its remaining length in time for the scheduled unloading.
 const old=railMap.previous
 if(old&&old.leg===leg&&stop<0&&old.stop<0&&a>=old.a){
  if(old.join===undefined){
   let best=Infinity
   for(let q=Math.min(start,end);q<=Math.max(start,end);q+=4){
    const loc=at(q),score=Math.hypot(loc.x-old.p.x,loc.y-old.p.y)+.02*Math.abs(q-d)
    if(score<best){best=score;old.join=q}
   }
   old.progress=progress
  }
  d=old.join+(end-old.join)*(progress-old.progress)/Math.max(1e-8,1-old.progress)
 }else railMap.previous=null
 return railMap.last={a,stop,leg,d,p:at(d),load:freightCount(a)}

}
function tracks(){
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round'
 const {points}=railMap
 const quay=railMap.stops[3]
 ctx.save();ctx.translate(quay.x-22,quay.y-6);ctx.rotate(Math.atan2(railMap.dock.y-quay.y,railMap.dock.x-quay.x))
 for(let i=0;i<railMap.dock.x-quay.x+24;i+=8){
  ctx.fillStyle=i%16?'#8f592d':'#ac7541'
  ctx.fillRect(i,0,8,27)
  ctx.fillStyle='#604020';ctx.fillRect(i,24,8,4)
  if(i%48===0)oval(i,24,4,4,'#e1b06d')
 }
 ctx.restore()
 ctx.beginPath();for(const p of points)ctx.lineTo(p.x,p.y)
 for(const [w,color] of [[21,'#47381988'],[17,'#786348'],[13,'#392c21'],[10,'#ded2af'],[7,'#594e41']]){
  ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()
 }
 ctx.setLineDash([2,8]);ctx.strokeStyle='#251810bb';ctx.stroke()
 ctx.restore()
}
function ironBundle(x,y){
 ctx.drawImage(images[23],690,185,550,402,x-10,y-14,21,15)
}
function lift(stop,a){
 const {x,y}=railMap.stops[stop],loading=stop===0
 const f=loading?a%2/2:(a-[0,13,20,29][stop])%2/2
 const u=loading?f:1-f
 const index=loading?freightCount(a):freightCount(a)-1
 const offset=clamp((u-.22)/.56,0,1)
 const hookX=x-62+(62+(index%3-1)*19)*offset
 const height=index===3?24:12
 const hookY=y-10-(height-10)*offset-45*Math.min(1,u*5,(1-u)*5)
 ctx.save()
 ctx.drawImage(images[23],0,0,770,185,x-112,y-100,142,30)
 ctx.drawImage(images[23],0,185,580,467,x-112,y-70,107,76)
 const piles=loading?3-Math.floor(a/2):stop===3&&a>=31?1:0
 for(let i=0;i<piles;i++)ironBundle(x-78+i*12,y-11)
 ctx.fillStyle='#222729';ctx.fillRect(hookX-1,y-82,2,hookY-y+70)
 oval(hookX,y-82,6,6,'#412f1b');oval(hookX,y-82,4,4,'#edb554')
 ironBundle(hookX,hookY)
 ctx.restore()
}
function trainParts({p,d:distance,load,stop,a},t){
 const {at}=railMap
 // Each vehicle has its own pair of bogies. Project its length onto the
 // track tangent while keeping the boiler and chimney upright.
 function vehicle(offset,half,paint){
  const pos=at(distance+offset),rear=at(distance+offset-half),front=at(distance+offset+half)
  const dx=(front.x-rear.x)/(2*half),dy=(front.y-rear.y)/(2*half)
  return {...pos,draw(){
   ctx.save();ctx.translate(pos.x,pos.y)
   ctx.transform((dx<0?-1:1)*Math.max(.34,Math.abs(dx)),dy,0,1,0,0)
   paint()
   ctx.restore()
  }}
 }
 const wagon=vehicle(0,30,()=>{
  oval(0,0,34,4,'#30190877')
  ctx.drawImage(images[21],0,160,410,96,-33,-14,66,15)
  for(let i=0;i<load-(stop>0?1:0);i++)ironBundle((i%3-1)*19,-12-(i===3?12:0))
 })
 const tender=vehicle(48,15,()=>{
  oval(0,0,16,4,'#26190788')
  ctx.drawImage(images[21],415,0,300,262,-16,-26,32,27)
 })
 const engine=vehicle(104,38,()=>{
  oval(0,0,41,5,'#26190788')
  ctx.drawImage(images[21],715,0,821,262,-42,-26,84,27)
  for(let i=0;i<9;i++){
   const f=(t*.7+i/9)%1
   ctx.globalAlpha=(1-f)*.55
   oval(25-36*f,-25-42*f,3+9*f,3+8*f,'#d7cdb8')
  }
 })
 const parts=[wagon,tender,engine]
 if(stop>=0)parts.push({y:p.y+1,draw:()=>lift(stop,a)})
 return parts
}
function railCaption({leg,load,stop}){
 ctx.save()
 {
  ctx.setTransform(d,0,0,d,0,0)
  const destination=['Zagerij','Steengroeve','Haven','IJzermijn'][leg]
  const n=s.rail.load
  const status=stop<0?'Naar '+destination:['IJzermijn · laden','Zagerij · +'+2*n+' hout','Steengroeve · +'+2*n+' steen','Haven · +'+2*n+' ijzer'][stop]
  label(status+'   ·   '+load*n+' / '+4*n+' ijzer',w/2,80,true)
 }
 ctx.restore()
}
