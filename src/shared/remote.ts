import {createClient} from '@supabase/supabase-js'
import type {Database} from './database.types'
import type {Ticket,User} from '../services/model'
import type {Policy,Fields} from './policy'
import type {Snapshot} from '../staff/actions'
import type {Summary} from '../admin/metrics'
export const live=import.meta.env.MODE!=='demo'
export const area=location.pathname.match(/^\/(admin|staff)(?:\/|$)/)?.[1]||'student'
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const client=live&&url&&key?createClient<Database>(url,key,{auth:{storageKey:'uf-live-'+area,storage:sessionStorage,detectSessionInUrl:true}}):null
type Remote={directory?:import("../services/university").Profile[];role?:string;email?:string;employee?:string;config?:Policy;user?:User;rows?:Ticket[];office?:Snapshot;summary?:Summary;filters?:Fields;revision?:number}
export let remote:Remote={}
let filters:Fields|undefined, started=false, leaving=false, sequence=0
export const loginPath=(area==='student'?'':'/'+area)+'/login'
export async function logout(){
 if(leaving)return
 leaving=true
 remote={}
 await client?.auth.signOut({scope:'local'})
 location.replace(loginPath)
}
async function call(op:string,data?:unknown,pdf?:string):Promise<Remote>{
 if(!client)throw Error('storage')
 const {data:result,error}=await client.functions.invoke('uniflow',{body:{op,data,filters,pdf}})
 if(error){
   const detail=await error.context?.json?.().catch(()=>null)
   if([401,403].includes(error.context?.status)&&started)void logout()
   throw Error(detail?.error || (op==='profile' ? 'profileSaveFailed' : op==='admin' && (data as {page:string}).page==='staff' ? 'staff_save_failed' : 'denied'))
 }
 return result
}
export async function refresh(next?:Fields){
 if(next)filters=next
 const id=++sequence
 const result=await call('read')
 if(leaving||(id!==sequence&&(remote.revision??-1)>=(result.revision??0)))return
 const expected=result.role==='student'?'student':result.employee?'staff':'admin'
 if(expected!==area||(started&&remote.role!==result.role)){
  await client?.auth.signOut({scope:'local'})
  if(started)location.replace(loginPath)
  throw Error('denied')
 }
 remote=result
 window.dispatchEvent(new Event('uf-directory'))
 window.dispatchEvent(new Event('uniflow-updated'))
}
export async function invoke(op:string,data:unknown,pdf?:string){
 try{await call(op,data,pdf)}catch(e){await refresh().catch(()=>{});throw e}
 await refresh()
}
export async function boot(){
 if(!client)throw Error('storage')
 const {data}=await client.auth.getSession()
 if(!data.session)return
 await refresh()
 started=true
 const reload=()=>void refresh().catch(()=>window.dispatchEvent(new Event('uniflow-storage-error')))
 client.auth.onAuthStateChange(event=>{
   if(event==='SIGNED_OUT'&&!leaving){remote={};location.replace(loginPath)}
 })
 client.channel('uf-revision').on('postgres_changes',{event:'UPDATE',schema:'public',table:'uf_revision'},reload)
 .subscribe(status=>{if(status==='SUBSCRIBED')reload()})
 window.addEventListener('focus',reload)
 window.addEventListener('online',reload)
 setInterval(()=>{if(!document.hidden)reload()},60000)
}
async function generated(ticket:Ticket){
 if(!ticket.document)return
 const {bytes}=await (await import('../services/pdf')).renderDocument(ticket.document)
 return new Promise<string>((resolve,reject)=>{
 const reader=new FileReader()
 reader.onload=()=>resolve(String(reader.result))
 reader.onerror=reject
 reader.readAsDataURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}))
 })
}
export async function studentWrite(before:Ticket[],after:Ticket[]){
 for(const x of after){
 const old=before.find(r=>r.id===x.id)
 if(old===x)continue
 const action=!old?'new':x.feedback!==old.feedback?'feedback':x.invitations?.at(-1)?.state!==old.invitations?.at(-1)?.state?'invite':x.history.at(-1)?.status===21&&x.history!==old.history?'withdraw':x.messages?.length!==old.messages?.length?'reply':x.checklist!==old.checklist||x.mockCertificate!==old.mockCertificate?'checklist':'read'
 await invoke('student',{action,ticket:x},!old?await generated(x):undefined)
 }
 return remote.rows||[]
}

