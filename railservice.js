import {railSites,railClock,railArrival,extendRailLeg,freightCount} from './rules.js?v=081'
import {planRail,rerouteRail,rollingStock,stationSites,sameTrain} from './railway.js?v=081'

const railDepartures=[8,15,22,33]
const railArrivals=[13,20,29,44]

export function railLayout(s){
 return [s.land,...s.buildings.map(b=>b.cell),...railSites(s).map(b=>b.cell)].join('/')
}

function openLine(s,line){
 line.owner=s
 line.key=railLayout(s)
 line.stations=stationSites(line)
 return line
}

// Both the simulation and the crane read the same phase of the freight
// clock. A motion override lasts only until the next stop.
export function trainAt(s,line,now){
 const a=railClock(s,now)
 const leg=a<13?0:a<20?1:a<29?2:3
 const stop=a<railDepartures[leg]?leg:-1
 const end=line.marks[(leg+1)%4]
 const m=line.motion
 const diverted=m&&m.leg===leg&&m.cycle===s.rail.start
 const begin=diverted?m.from:line.marks[leg]
 const leave=diverted?m.leave:railArrival(s,railDepartures[leg])
 const arrival=railArrival(s,railArrivals[leg])
 const seconds=Math.max(.001,(arrival-leave)/1000)
 const f=Math.max(0,Math.min(1,(now-leave)/(seconds*1000)))
 const span=end-begin
 // Cubic Hermite: keep velocity at the switch and coast to a full stop.
 const tangent=diverted?Math.sign(span)*Math.min(Math.abs(span)*2.8,m.speed*seconds):0
 const d=begin+span*f*f*(3-2*f)+tangent*f*(1-f)*(1-f)
 const speed=stop>=0?0:Math.abs((span*6*f*(1-f)+tangent*(1-f)*(1-3*f))/seconds)
 return {a,stop,leg,d,speed,p:line.at(d),stock:rollingStock(line,d),load:freightCount(a),
  wheel:d+(line.wheelOffset||0),cycle:s.rail.start}
}

// Save only the pinned junctions and the one running leg. Rebuild the
// track from the village on load, including its regular alternative.
export function initialRail(s){
 const base=planRail(s)
 const saved=s.rail.detour
 if(!saved||saved.key!==railLayout(s)||saved.motion?.cycle!==s.rail.start)return openLine(s,base)
 const {constraint,motion,wheelOffset,lift}=saved
 if(!Number.isFinite(wheelOffset)||!Number.isSafeInteger(motion.leave)||
    !Number.isFinite(motion.from)||!Number.isFinite(motion.speed)||![0,1,2,3].includes(motion.leg))return openLine(s,base)
 if(constraint&&(!Array.isArray(constraint.section)||constraint.section.length<2||constraint.section.length>8||
    !constraint.section.every(k=>Number.isInteger(k?.x)&&Number.isInteger(k.y))||
    ![0,1,2].includes(constraint.leg)))return openLine(s,base)
 const line=constraint?planRail(s,constraint):base
 if(!line||motion.from<-.001||motion.from>line.marks[3]+.001)return openLine(s,base)
 openLine(s,line)
 line.motion=motion;line.wheelOffset=wheelOffset
 if(lift&&lift.index===motion.leg&&motion.leave>s.time&&
    [lift.berth,lift.pad,lift.mast].every(p=>Number.isFinite(p?.x)&&Number.isFinite(p.y))){
  line.berth={end:motion.leave,site:line.stations[lift.index]}
  line.stations[lift.index]=lift
 }
 planShortening(line,base)
 return line
}

// Obsolete track can be removed only when BOTH bodies match the regular
// siding. On a return journey that may be at the next visit to the pier.
function planShortening(line,base){
 if(line===base)return
 const {leg,cycle}=line.motion
 const when=leg<3?[[3,29],[0,44]]:[[0,44],[3,29]]
 for(const [i,arrival] of when){
  if(!sameTrain(rollingStock(line,line.marks[i]),rollingStock(base,base.marks[i])))continue
  line.shorten={base,i,arrival,after:leg===3&&i===3?cycle:null}
  break
 }
}

export function switchRail(s,change,train,now,old){
 const {line,base,d}=change
 const {leg,stop}=train
 const leave=Math.max(now,railArrival(s,railDepartures[leg]))
 const distance=Math.abs(line.marks[(leg+1)%4]-d)
 // Even an edit just before arrival must leave time for the detour.
 // On short routes preserve the original timetable.
 extendRailLeg(s,leave,railArrivals[leg],distance/180)
 line.motion={from:d,speed:train.speed,leg,leave,cycle:s.rail.start}
 line.wheelOffset=train.wheel-d
 openLine(s,line)
 if(stop>=0){
  // Finish a lift on the same platform, even if its building just moved.
  line.berth={end:leave,site:line.stations[stop]}
  line.stations[stop]=old.stations[stop]
 }
 planShortening(line,base)
 // Subsequent legs in this journey can also be longer than the timetable
 // allows. Keep full crane stops between them and budget for each detour.
 for(let i=leg+1;i<4;i++){
  const path=i===3&&line.shorten?.i===3?base:line
  const length=Math.abs(path.marks[(i+1)%4]-path.marks[i])
  extendRailLeg(s,railArrival(s,railDepartures[i]),railArrivals[i],length/180)
 }
 s.rail.detour={key:line.key,motion:line.motion,constraint:line.constraint,
  wheelOffset:line.wheelOffset,lift:stop>=0?old.stations[stop]:undefined}
 return line
}

export function serviceRail(s,line,now){
 if(!line||line.owner!==s)line=initialRail(s)
 if(line.berth&&now>=line.berth.end){
  const stations=line.stations.slice(),site=line.berth.site
  stations[site.index]=site
  line={...line,stations,berth:null}
 }
 if(line.shorten){
  const {base,i,arrival,after}=line.shorten
  const newCycle=line.motion.cycle!==s.rail.start
  const ready=after==null?newCycle||now>=railArrival(s,arrival):newCycle&&now>=railArrival(s,arrival)
  if(ready){
   base.wheelOffset=(line.wheelOffset||0)+line.marks[i]-base.marks[i]
   line=openLine(s,base)
   delete s.rail.detour
  }
 }
 if(line.key===railLayout(s))return line
 // An expanding island may move the pier. If the train is occupying the
 // old pier we keep it until departure, then try at the next free junction.
 if(line.retry>now)return line
 const previous=trainAt(s,line,now)
 const path=rerouteRail(s,line,previous)
 if(path)return switchRail(s,path,previous,now,line)
 line.retry=now+400
 return line
}
