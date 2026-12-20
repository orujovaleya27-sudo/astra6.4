import {createClient} from "npm:@supabase/supabase-js@2"
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const respond=(data,status=200)=>Response.json(data,{headers,status})
function analyze(db,input,gate,model,ask){
 const localStorage={tickets:JSON.stringify(db.rows),ufPolicy:JSON.stringify(db.config)}
 const sessionStorage={staffUser:db.employee,ufAdmin:db.role}
 const location={pathname:db.employee?"/staff":"/admin"}
 const window={addEventListener(){},dispatchEvent(){}}
 /* RULES */
 return Rules.ai(db,input,gate,model,ask)
}
async function responses(body) {
 const key=Deno.env.get("OPENAI_API_KEY")
 if(!key)throw Error("aiAuth")
 for(let attempt=0;attempt<2;attempt++){
  let r
  try{
   r=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(16000)})
  }catch(e){throw Error(e.name==="TimeoutError"?"aiTimeout":"aiOffline")}
  if(r.status>=500&&!attempt){await new Promise(resolve=>setTimeout(resolve,450));continue}
  const json=await r.json()
  if(!r.ok){
   if(["insufficient_quota","billing_hard_limit_reached"].includes(json.error?.code))throw Error("aiQuota")
   throw Error(({401:"aiAuth",403:"aiPermission",404:"aiModel",429:"aiLimit"})[r.status]||"aiOffline")
  }
  const text=json.output?.find(x=>x.type==="message")?.content?.find(x=>x.type==="output_text")?.text
  if(json.status!=="completed"||!text)throw Error("aiInvalid")
  try{return JSON.parse(text)}catch{throw Error("aiInvalid")}
 }
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers})
 if(req.method!=="POST")return respond({},405)
 try{
  const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1]
  if(!token)return respond({},401)
  const client=createClient(Deno.env.get("SUPABASE_URL"),Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error}=await client.auth.getUser(token)
  if(error||!user?.email_confirmed_at)return respond({},401)
  const raw=await req.text()
  if(raw.length>4500)return respond({error:"aiInvalid"},400)
  const input=JSON.parse(raw),uid=user.id
  const {data:db,error:failure}=await client.rpc("uf_read",{uid})
  if(failure||!db?.active)return respond({error:"denied"},403)
  for(const k in db.config)db.config[k]??= k==="log"?[]:{}
  const gate=async(fingerprint_key,answer=null,matches=null)=>{
    const {data,error}=await client.rpc("uf_ai_gate",{uid,fingerprint_key,answer,matches})
    if(error)throw Error("aiOffline")
    return data
  }
  return respond(await analyze(db,input,gate,Deno.env.get("OPENAI_MODEL")||"gpt-5.4-mini",responses))
 }catch(e){
  return respond({error:/^(ai(Auth|Permission|Model|Limit|Quota|Busy|Invalid|Timeout|Offline|Private|Empty)|denied)$/.test(e.message)?e.message:"aiOffline"},e.message==="denied"?403:400)
 }
})
