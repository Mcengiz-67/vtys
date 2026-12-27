import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api,clearSession,refreshSession } from '../api/client'
import type { User } from '../api/client'

export const useSession=defineStore('session',()=>{
 const user=ref<User|null>(null)
 const ready=ref(false)
 let pending:Promise<void>|undefined
 async function reload(){user.value=await api<User>('/auth/me')}
 function restore(){
  if(ready.value)return Promise.resolve()
  pending??=(async()=>{if(await refreshSession())await reload()})()
   .catch(()=>{user.value=null}).finally(()=>{ready.value=true;pending=undefined})
  return pending
 }
 async function signIn(mode:'login'|'register',values:object){
  await api('/auth/'+mode,'POST',values,false)
  await reload()
 }
 async function signOut(){
  await api('/auth/logout','POST',undefined,false)
  clearSession();user.value=null
 }
 return {user,ready,restore,reload,signIn,signOut}
})
