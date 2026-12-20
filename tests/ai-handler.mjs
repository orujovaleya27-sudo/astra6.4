// Offline transport test using the production handler and simulated external services.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const code=fs.readFileSync('supabase/ai-index.js','utf8')
let handler,calls=0,status=200,result,mode
const account={role:'student',active:true,profile:{faculty:'Fizika'},rows:[],config:{staff:{},departments:{'dean:physics':{},p1:{}},settings:{},students:{},routing:{},states:{},categories:{},deadlines:{},log:[]}}
const cache=new Map()
const client={
 auth:{getUser:async token=>({data:{user:token==='verified'?{id:'student',email_confirmed_at:'verified'}:null}})},
 async rpc(name,args){
   assert.equal(args.uid,'student')
   if(name==='uf_read')return {data:account}
   assert.equal(name,'uf_ai_gate')
   if(args.answer)cache.set(args.fingerprint_key,args.answer)
   return {data:cache.get(args.fingerprint_key)||{}}
 }
}
vm.runInNewContext(code.slice(code.indexOf('const headers=')),{
 crypto,TextEncoder,structuredClone,Event,console,Response,AbortSignal,setTimeout:cb=>cb(),
 Deno:{serve:fn=>handler=fn,env:{get:()=> 'synthetic'}},createClient:()=>client,
 fetch:async(url,opts)=>{
  calls++
  assert.equal(url,'https://api.openai.com/v1/responses')
  assert.equal(opts.method,'POST')
  assert.equal(JSON.parse(opts.body).store,false)
  if(mode==='timeout')throw new DOMException('synthetic','TimeoutError')
  if(mode==='offline')throw Error('sensitive backend details')
  return Response.json(status===200?{status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(result)}]}]}:{error:{code:mode,message:'sensitive backend details'}},{status})
 }
})
const send=(body={},token='verified')=>handler(new Request('http://localhost/',{method:'POST',headers:{authorization:'Bearer '+token},body:JSON.stringify(body)}))
assert.equal((await send({},'invalid')).status,401)
assert.equal((await send({role:'super',task:'insights'})).status,403)
account.active=false
assert.equal((await send({task:'classify'})).status,403)
account.active=true
assert.equal(calls,0)
const task={task:'classify',text:'I want to study abroad for a semester'}
result={category:'1',language:'en',intent:'request',topic:'Mübadilə proqramı',formalBody:'Xahiş edirəm, mübadilə proqramı barədə məlumat verəsiniz.',subject:'',explanation:'Exchange',uncertain:false}
const first=await (await send(task)).json()
assert.equal(first.formalBody,result.formalBody)
assert.equal(first.department,'p1')
assert.equal((await (await send(task)).json()).cached,true)
assert.equal(calls,1)
task.text+=' please'
for(const [http,reason,error] of [[401,null,'aiAuth'],[403,null,'aiPermission'],[404,null,'aiModel'],[429,'insufficient_quota','aiQuota'],[429,null,'aiLimit'],[503,null,'aiOffline'],[200,'timeout','aiTimeout'],[200,'offline','aiOffline'],[200,null,'aiInvalid']]){
 status=http;mode=reason;result={};calls=0
 const response=await send(task)
 assert.deepEqual(await response.json(),{error})
 assert.equal(calls,status===503?2:1)
}
console.log('Mock Edge handler passed authentication, role checks, cache, draft, safe errors and retry bounds')

