const base=import.meta.env.VITE_PUBLIC_API_BASE ?? '/api/v1'
let token=''
let refreshing:Promise<boolean>|undefined
export type User={id:string;role:'citizen'|'institution'|'admin';display_name?:string;onboarding_done?:boolean;memberships?:{institution_id:string;name:string;permission:string}[]}
type Session={user:User;accessToken:string}
export class ApiError extends Error {
 constructor(public status:number,public code:string,message:string,public details?:unknown){super(message)}
}
export function clearSession(){token=''}
export async function refreshSession(){
 refreshing??=(async()=>{
  try {
   const res=await fetch(base+'/auth/refresh',{method:'POST',credentials:'same-origin'})
   if(!res.ok){token='';return false}
   token=(await res.json() as Session).accessToken
   return true
  } catch {token='';return false}
 })().finally(()=>{refreshing=undefined})
 return refreshing
}
export async function api<T=any>(path:string,method='GET',body?:unknown,retry=true):Promise<T> {
 let res:Response
 try {
  res=await fetch(base+path,{method,credentials:'same-origin',headers:{
   ...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'}),
  },...(body===undefined?{}:{body:JSON.stringify(body)})})
 } catch {throw new ApiError(0,'NETWORK','Bağlantı kurulamadı. Tekrar deneyin.')}
 if(res.status===401 && retry && token && !path.startsWith('/auth/') && await refreshSession())return api(path,method,body,false)
 if(!res.ok){
  const error=await res.json().catch(()=>({}))
  throw new ApiError(res.status,error.code??'HTTP',error.message??'İşlem tamamlanamadı.',error.details)
 }
 const result=res.status===204?undefined:await res.json()
 if(path==='/auth/login'||path==='/auth/register')token=(result as Session).accessToken
 return result
}
export function withQuery(path:string,values:Record<string,unknown>){
 const params=new URLSearchParams()
 for(const [key,val] of Object.entries(values))if(val!==null&&val!==undefined&&val!=='')params.set(key,String(val))
 return params.size?path+'?'+params:path
}
