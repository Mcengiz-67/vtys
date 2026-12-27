import { api } from '../api/client'
const key='sana-metrics'
const exposures=new Map<string,string>()
function sessionKey(){
 let current=sessionStorage.getItem(key)
 if(!current){current=crypto.randomUUID();sessionStorage.setItem(key,current)}
 return current
}
export async function metric(id:string,action:'impression'|'view'|'apply-click'){
 const result=await api<{url?:string;exposureId?:string;demo?:boolean}>(`/events/${id}/${action}`,'POST',{sessionKey:sessionKey(),exposureId:exposures.get(id)})
 if(result.exposureId)exposures.set(id,result.exposureId)
 return result
}
