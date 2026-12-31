import {wallEdges,pay} from './rules.js'
import {islands,factions,discoveries,researchPrice,learn,fortify,edgeCost,sampleVillage,reach,createBattle,stepBattle,bombard,settle} from './campaign.js'
import {soldier,drawCamp,villageSoldier} from './camp.js'
import {walk} from './walking.js'
import {units,graduate,output,workplace,finishTestBuild,plots,plotCount,islandScale,harborAtScale,capacity,train,housing,fresh,unlocked,requirement,duration,cells,advance,rates,free,names,resources,cap,order,price} from './rules.js'
import {save,load,parse} from './storage.js'
const $=q=>document.querySelector(q), canvas=$('canvas'),ctx=canvas.getContext('2d'),panel=$('section')
const release='0.6.1'
let sandbox=false,originalVillage,wallTool='wall',campaign=null,worldButtons=[],lastStep=0,weather=0,soundOn=false,ambient
let testing=true
try{testing=localStorage.getItem('iron-mode-'+release)!=='normal'}catch{}
let s=load(testing),selected,placing,mode='',timer
const images=await Promise.all(['island','b0','b1','b2','b3','stages','barracks','early','late','stone','masonry','residents','helpers','camp','soldiers','elite','fort','sea','industry'].map(async name=>{
 const img=new Image();img.src=name+'.webp';await img.decode();return img
}))
function uniform(source,filter){
 const sheet=document.createElement('canvas')
 sheet.width=source.width;sheet.height=source.height
 const g=sheet.getContext('2d')
 g.filter=filter;g.drawImage(source,0,0)
 return sheet
}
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
 $('#crew').innerHTML=icon(4)+free(s)
 $('#hq').textContent=(testing?(sandbox?'Proef · ':'Test · '):'Dorp ')+s.buildings[0].level
}
tick();setInterval(tick,500);setInterval(persist,5000)
addEventListener('pagehide',persist)
document.onvisibilitychange=()=>{tick();persist()}
function show(m,title=''){
 if(m!=='preview'&&demo){demo=null;overview=false;[cx,cy,z]=savedView;bounds()}
 mode=m;placing=null;selected=null
 panel.hidden=!m;$('footer').hidden=!!m
 panel.innerHTML=title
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
 const era=level<6?'Hout':level<11?'Steen':'Staal'
 demo=names.map((_,type)=>({type,level,cell:[11,3,14,13,1,21,17,5,9,2,4,0,18,22][type]}))
 bounds()
 if(level>1)action('‹',()=>preview(level-1))
 action(era+' · '+level+' / 15',()=>preview(level%15+1),true)
 if(level<15)action('›',()=>preview(level+1))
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
 if(!b.level)panel.insertAdjacentHTML('beforeend',' '+costs(b)+' · 10 s')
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
  panel.insertAdjacentHTML('beforeend','<small>'+(b.level>=11?'Industrie':b.level>=6?'Steen · Staal vanaf 11':'Hout')+(next?' · Hierna '+next:'')+'</small>')
 }
 if(b.type===13&&b.level)action('Onderzoek',academy)
 if([5,6].includes(b.type)&&b.level)action('Legerkamp',()=>openCamp(false))
 if(reason)panel.insertAdjacentHTML('beforeend','<small>'+reason+'</small>')
 else action('Verbeter · '+clock(duration(b.level))+'<small style="color:#402610">'+costs(b)+'</small>',()=>submit(b),true)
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
$('#build').onclick=()=>{
 show('build','Kies een gebouw · '+(plotCount(s.land)-s.buildings.length)+' vakken vrij<br>')
 if(s.buildings[0].level>=2)action('Muren en vallen',edgesMenu)
 panel.append(document.createElement('br'))
 names.slice(1).forEach((n,i)=>{
  const b={type:i+1,level:0},reason=requirement(s,b)
  const {used,limit}=capacity(s,b.type)
  const count=used||limit?' · '+used+'/'+limit:''
  action('<canvas width="86" height="80"></canvas>'+n+count+'<small>'+(reason||costs(b))+'</small>',()=>place(b))
  const el=panel.lastChild
  el.disabled=!!reason
  sprite(el.firstChild.getContext('2d'),b,43,61,73)
 })
 panel.append(document.createElement('br'));action('Sluit',close)
}
$('#hq').onclick=()=>select(s.buildings[0])
$('#crew').onclick=()=>note(free(s)+' van 2 bouwers vrij')
$('aside').onclick=()=>note(testing?'Teststand · onbeperkte grondstoffen':resources.filter((r,i)=>unlocked(s,i+1)).map((r,i)=>r+' +'+rates(s)[i]).join(' · ')+' per minuut · max '+cap(s))
$('#menu').onclick=()=>{
 show('menu','Iron Isles · '+release+'<small>'+(testing?'Testdorp · onbeperkte grondstoffen':'Gewoon dorp')+'</small>')
 if(testing)action(sandbox?'Proefdorp verlaten':'Proefdorp',toggleSample,true)
 if(testing&&!sandbox)action('Industrieel proefdorp',()=>toggleSample(11))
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
$('#fit').onclick=()=>{z=0;bounds()}
$('#plus').onclick=()=>zoom(1.3);$('#minus').onclick=()=>zoom(.77)
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.002),e.clientX,e.clientY)}
const pointers=new Map()
let start,drag,hits=[]
const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)||1}
function pick(p){return hits.find(o=>Math.abs(p.x-o.x)<o.size*.45&&p.y>o.y-o.size*.72&&p.y<o.y+o.size*.21)?.b}
canvas.onpointerdown=e=>{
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
  const target=task||home
  const side=task?-1:i===0?1:-1
  const x=cells[target.cell].x+side*(task?32:i?15:65)
  const y=cells[target.cell].y+(task?45:i?52:25)
  worker.x??=x;worker.y??=y
  const walking=walk(worker,{x,y},s.buildings,dt)
  list.push({x:worker.x,y:worker.y,face:walking?worker.face||-side:-side,job:task?0:home.type,helper:!task&&home.type>0,time:t+i*1.6,walking})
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
 if(level>=11)railway(t,scale)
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
 if(!demo)drawEdges(mode==='edges')
 if(selected&&reach(selected)){
  ctx.beginPath();const loc=cells[selected.cell];ctx.arc(loc.x,loc.y,reach(selected),0,Math.PI*2);ctx.fillStyle='#ffcb4426';ctx.fill();ctx.strokeStyle='#ffdc79';ctx.lineWidth=2;ctx.stroke()
 }
 hits=(demo||s.buildings).map(b=>({...cells[b.cell],b,size:b.type?154:190})).sort((a,b)=>a.y-b.y)
 const scene=demo?hits:[...hits,...residents(t)].sort((a,b)=>a.y-b.y)
 for(const item of scene){
 if(item.job===6){villageSoldier(ctx,images,level,item.unit,item.x,item.y,t);continue}
 if(!item.b){person(item);continue}
 const {x,y,size,b}=item
 oval(x+6,y+6,size*.46,size*.19,'#21381955')
 if(selected===b)oval(x,y,size*.53,size*.26,'#ffec8cbd')
 ctx.globalAlpha=b.level?1:.6
 sprite(ctx,b,x,y,size,demo?.[0].level)
 if(!demo)animateSite(b,x,y,t)
 ctx.globalAlpha=1
 if(b.end){
 ctx.fillStyle='#422c20';ctx.fillRect(x-61,y-22,122,9)
 ctx.fillStyle='#ffd064';ctx.fillRect(x-60,y-21,120*Math.max(0,1-(b.end-s.time)/duration(b.level)),7)
 }
 if(b.end||b.training){
 ctx.font='bold 22px system-ui';ctx.textAlign='center';ctx.lineWidth=5;ctx.strokeStyle='#243338';ctx.fillStyle='#ffe393'
 const label=clock((b.end||b.training)-s.time)
 ctx.strokeText(label,x,y+22);ctx.fillText(label,x,y+22)
 }
 }
 hits.reverse()
 if(!demo)ambience(t)

}
// EXPEDITION
requestAnimationFrame(frame)
setTimeout(()=>{$('#intro').style.opacity=0;setTimeout(()=>$('#intro').remove(),520)},850)

// Village extensions
function details(b){
 if(!b.type)return 'Basisopslag · '+cap(s)
 if(b.type<=4)return Math.round(output(s,b)*10)/10+' '+resources[b.type-1].toLowerCase()+' per minuut'
 if(b.type<=6)return s.recruits+' / '+housing(s)+' soldaten'
 if(b.type<=8)return 'Bereik · '+reach(b)
 if(b.type<=12)return resources[b.type-9]+' · '+Math.floor(s.stock[b.type-9])+' / '+cap(s,b.type-9)
 return 'Onderzoeksrang '+Math.min(5,b.level)
}
function toggleSample(level){
 if(!sandbox){
  persist();originalVillage=s;sandbox=true;s=sampleVillage(level===11?11:6)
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
 if(b.end){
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
 tile(ctx,17,hall<11?0:2,1,p.x-132+Math.sin(t*.52)*26,p.y+96+Math.cos(t*2)*4,112)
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
 $('#orders').textContent=count+' / '+shipSize()+' plaatsen · tik om het aantal te wijzigen'
 units.forEach((unit,i)=>command(unit.name+' '+formation[i]+'/'+s.troops[i],()=>{
  formation[i]=formation[i]>=s.troops[i]||count===shipSize()?0:formation[i]+1
  manifest()
 }))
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
 command('Artillerie · 2',()=>{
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
 tile(ctx,17,b.defense?1:s.buildings[0].level>=11?2:0,1,780+ex*scale+Math.sign(ex)*drift,460+ey*scale+58+drift,132)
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
 if(campaign.mode==='manifest'){
  const size=Math.min(w*.5,h*.48)
  tile(ctx,17,s.buildings[0].level>=11?2:0,1,w*.5,h*.54+Math.sin(t*2)*4,size)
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

function railway(t,scale){
 const length=220*scale
 ctx.save();ctx.translate(780,460+249*scale)
 ctx.fillStyle='#594430'
 for(let i=-length;i<length;i+=11)ctx.fillRect(i,-7,5,14)
 for(const y of [-4,3]){
  ctx.fillStyle='#293038';ctx.fillRect(-length,y,length*2,4)
  ctx.fillStyle='#b8bec0';ctx.fillRect(-length,y,length*2,1)
 }
 const phase=t*.29
 ctx.translate((length-60)*Math.sin(phase),0)
 ctx.scale(Math.cos(phase)>0?1:-1,1)
 ctx.fillStyle='#243338';ctx.fillRect(-25,-20,53,18);ctx.fillRect(15,-34,7,18)
 ctx.fillRect(12,-36,13,5);ctx.fillRect(-59,-16,30,14)
 ctx.fillStyle='#943e26';ctx.fillRect(-26,-31,22,25);ctx.fillRect(-60,-13,32,8)
 ctx.fillStyle='#edb24d';ctx.fillRect(-29,-33,28,4);ctx.fillRect(-21,-26,11,10)
 ctx.fillRect(-25,-9,55,3)
 for(const x of [-53,-36,-16,1,18]){
  oval(x,-3,6,6,'#1b252a');oval(x,-3,4,4,'#a26539')
  oval(x+2*Math.cos(t*10),-3+2*Math.sin(t*10),1.6,1.6,'ivory')
 }
 for(let n=0;n<6;n++){
  const a=(t+n/6)%1
  ctx.globalAlpha=.72*(1-a)
  oval(18-58*a,-38-36*a,5+11*a,5+10*a,'#fff6dc')
 }
 ctx.restore()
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
