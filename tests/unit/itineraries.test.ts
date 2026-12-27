import { expect,test } from 'vitest'
import { itineraryOptions } from '../../services/recommendation-grpc/src/itineraries.ts'

type Stop={id:string;start:number;end:number;score:number;unchecked?:boolean}
const estimatedTransfer=15
const fit=(stop:Stop,items:Stop[])=>items.every(item=>
 stop.end+estimatedTransfer<=item.start||item.end+estimatedTransfer<=stop.start)?stop:undefined
const assess=(items:Stop[])=>({pending:items.length>1&&items.some(item=>item.unchecked)?1:0,
 score:items.reduce((sum,item)=>sum+item.score,0),travel:0})
const search=(stops:Stop[])=>itineraryOptions(stops,fit,assess,item=>item.id)

test('builds distinct three-stop alternatives around simultaneous events',()=>{
 const routes=search([
  {id:'long',start:10,end:180,score:100},
  {id:'first',start:10,end:40,score:60},
  {id:'workshop',start:55,end:85,score:60},
  {id:'concert',start:55,end:85,score:60},
  {id:'last',start:100,end:130,score:50},
 ])
 expect(routes.map(route=>route.map(stop=>stop.id))).toEqual([
  ['first','workshop','last'],['first','concert','last'],
 ])
 for(const route of routes)for(const [index,stop] of route.slice(1).entries()){
  expect(stop.start-route[index].end).toBeGreaterThanOrEqual(estimatedTransfer)
 }
})

test('prefers a verified route and skips subsets and insufficient transfer gaps',()=>{
 const routes=search([
  {id:'first',start:0,end:30,score:60},
  {id:'too-close',start:40,end:65,score:70},
  {id:'verified',start:65,end:95,score:50},
  {id:'unverified',start:65,end:95,score:100,unchecked:true},
 ])
 expect(routes[0].map(stop=>stop.id)).toEqual(['first','verified'])
 expect(routes[1].map(stop=>stop.id)).toEqual(['first','unverified'])
 expect(search([{id:'one',start:20,end:45,score:1},{id:'two',start:90,end:120,score:1}])).toHaveLength(1)
})
