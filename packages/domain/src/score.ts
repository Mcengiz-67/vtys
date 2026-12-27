export const weights={interest:30,goal:20,distance:15,budget:15,time:10,weather:5,history:5}
export type Factor=keyof typeof weights
export type Factors=Partial<Record<Factor,number>>
const labels:Record<Factor,string>={
 interest:'İlgi ve kategori tercihlerinizle eşleşiyor',goal:'Bir kişisel hedefinizle ilgili',
 distance:'Mesafe tercihinize uyuyor',budget:'Bütçe tercihinize uyuyor',time:'Boş zamanınıza uyuyor',
 weather:'Hava koşullarına uyuyor',history:'Katılım geçmişinizle ilgili',
}
export const algorithmVersion='1.0'
export function score(factors:Factors) {
 const known=(Object.keys(weights) as Factor[]).filter(k=>typeof factors[k]==='number')
 const weighted=known.reduce((acc,k)=>acc+weights[k]*factors[k]!,0)
 const total=known.reduce((acc,k)=>acc+weights[k],0)
 return {
  ...(total?{score:Math.round(100*weighted/total)}:{}),breakdown:factors,
  reasons:known.filter(k=>factors[k]!>0).sort((a,b)=>factors[b]!*weights[b]-factors[a]!*weights[a]).slice(0,3).map(k=>labels[k]),
  unknown:(Object.keys(weights) as Factor[]).filter(k=>factors[k]===undefined).map(k=>k),
 }
}
export function groupScore(scores:number[]){return scores.length?Math.round(.6*Math.min(...scores)+.4*scores.reduce((a,b)=>a+b,0)/scores.length):undefined}
export const preferenceStatus=(mismatch:boolean,unknown:boolean)=>mismatch?'mismatch':unknown?'unknown':'match'
export function localTime(value:Date|string){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value))
 const get=(kind:string)=>parts.find(p=>p.type===kind)?.value
 return {date:`${get('year')}-${get('month')}-${get('day')}`,time:`${get('hour')}:${get('minute')}`}
}
export function available(availability:any[]|null,start?:Date,end?:Date){
 if(!availability||!start||!end)return undefined
 const first=localTime(start),last=localTime(end)
 if(first.date!==last.date)return 0
 const weekday=(new Date(first.date+'T12:00:00Z').getUTCDay()+6)%7+1
 return Number(availability.some(a=>a.weekday===weekday&&a.local_start.slice(0,5)<=first.time&&a.local_end.slice(0,5)>=last.time))
}
export function budgetFit(fee:number|null,budget:number|null,freeFirst:boolean) {
 if(fee===null||budget===null)return undefined
 if(fee>budget)return 0
 if(!freeFirst||fee===0)return 1
 return Math.max(0.25,1-fee/(budget||1))
}
