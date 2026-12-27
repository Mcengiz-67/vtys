import { onMounted,ref } from 'vue'
export function useRequest<T>(request:()=>Promise<T>,autostart=true){
 const data=ref<T>()
 const pending=ref(false)
 const error=ref('')
 let sequence=0
 async function load(){
  const version=++sequence
  pending.value=true;error.value=''
  try {const result=await request();if(sequence===version)data.value=result}
  catch(e){if(sequence===version)error.value=(e as Error).message}
  finally{if(sequence===version)pending.value=false}
 }
 if(autostart)onMounted(load)
 return {data,pending,error,load}
}
