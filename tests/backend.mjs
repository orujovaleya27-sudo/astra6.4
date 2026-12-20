import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const source=fs.readFileSync('supabase/index.js','utf8')
const run=vm.runInNewContext(source.slice(source.indexOf('function workflow'),source.indexOf('Deno.serve('))+'\nworkflow',{crypto,structuredClone,Event,console})
const staff=Object.fromEntries(['a','b','manager','other','home'].map(id=>[id,{id,role:id==='manager'?'department_manager':'employee',department:id==='home'?'housingOffice':id==='other'?'p6':'p1',categories:[0,1,2,3,4,5,6],available:true,name:id,email:id+'@example.com'}]))
const profile={studentId:'TEST',faculty:'Fizika',email:'user@example.com',firstName:'Test',lastName:'Student',academicYear:'I',groupNumber:'1',educationLevel:'BA',specialization:'Fizika'}
const db={active:true,config:{staff,students:{},settings:{capacity:'1'},departments:{},categories:{},deadlines:{},routing:{},states:{},log:[]},rows:[],notes:[]}
const actor=(id)=>staff[id]?{employee:id,role:staff[id].role}:{role:id==='second'?'student':id,profile:id==='second'?{...profile,studentId:'TEST2'}:profile}
async function call(id,op='read',data){
 const {output,patch}=await run({...db,...actor(id),email:id+'@example.com'},{op,data})
 for(const {queue,...r} of patch.rows||[])db.rows=[r,...db.rows.filter(x=>x.id!==r.id)]
 db.notes.push(...patch.notes||[])
 return output
}
const id='UF-2026-'+crypto.randomUUID()
const submit=(id,cat=1)=>call('student','student',{action:'new',ticket:{id,cat,text:'Question',fields:{topic:'Demo'},document:{body:'Demo'}}})
await submit(id)
await assert.rejects(submit(id))
assert.equal((await call('second')).rows.length,0)
assert.equal((await call('other')).rows.length,0)
assert.equal((await call('a')).rows.length,1)
const office=(user,kind,extra={})=>call(user,'office',{id,version:db.rows[0].version,kind,...extra})
await assert.rejects(office('other','claim'))
await assert.rejects(office('student','claim'))
await office('a','claim')
await assert.rejects(office('b','claim'))
await office('manager','assign',{target:'b'})
await assert.rejects(office('a','message',{body:'denied'}))
await office('b','note',{body:'staff-only'})
assert(!JSON.stringify(await call('student')).includes('staff-only'))
const deadline=db.rows[0].deadline
await office('b','forward',{target:'p6'})
assert.equal(db.rows[0].deadline,deadline)
await office('other','claim')
await office('other','official',{body:'Answer'})
assert.equal((await call('student')).rows[0].messages.at(-1).text,'Answer')
await office('other','complete')
await call('student','student',{action:'feedback',ticket:{id,version:db.rows[0].version,feedback:{rating:5,text:'ok'}}})
const lead=await call('lead')
assert.equal(lead.summary.total.rating,5)
assert(!lead.rows&&!JSON.stringify(lead).includes('user@example.com'))
await assert.rejects(call('lead','admin',{page:'settings'}))
await assert.rejects(call('student','admin',{page:'staff'}))
assert.equal((await call('super')).rows.length,1)
console.log('Bundled Edge rules passed: submission, privacy, staff queue, claim, reassignment, notes, transfer, response, completion, feedback and leadership')

const homeId='UF-2026-'+crypto.randomUUID()
const fields={residence:'Demo',phone:'0500000000',reason:'Demo',previous:'no'}
await call('student','student',{action:'new',ticket:{id:homeId,cat:2,text:'Housing',fields,intent:'placement',document:{body:'Demo'}}})
assert(!db.rows[0].deadline)
const home=(kind,extra={})=>office('home',kind,{id:homeId,...extra})
await home('claim')
await home('review',{stage:12})
const meeting={at:Date.now()+86400000,kind:'initialMeeting',instructions:'',documents:'',location:'Demo'}
await home('schedule',{meeting})
assert.equal((await call('home')).office.places.available,0)
await assert.rejects(home('schedule',{meeting}))
await assert.rejects(home('review',{stage:14}))
await call('student','student',{action:'invite',ticket:{id:homeId,version:db.rows[0].version,invitations:[{state:'declinedInvite'}]}})
assert.equal((await call('home')).office.places.available,1)
await home('schedule',{meeting})
await call('student','student',{action:'invite',ticket:{id:homeId,version:db.rows[0].version,invitations:[{state:'acceptedInvite'}]}})
assert.equal((await call('home')).office.places.available,0)
await assert.rejects(home('simulateHeld',{target:'1'}))
const ids=Array.from({length:37},()=> 'UF-2026-'+crypto.randomUUID())
for(const [i,rid] of ids.entries())db.rows.push({id:rid,studentId:'S'+i,version:1,department:{key:'housingOffice'},intent:'question',cat:2,fields:{},text:'How much is the dormitory fee?',history:[{status:0,time:Date.now()}]})
await home('bulk',{ids,topic:'fee',body:'75 AZN',finish:true})
await assert.rejects(home('bulk',{ids,topic:'fee',body:'75 AZN'}))
const report=(await call('lead')).summary.total
assert.equal(report.avoided,36)
assert.equal(report.reduction,'97.3%')
console.log('Bundled housing reservation, meeting gate, acceptance, decline, 37 grouped replies and deduplication passed')
const semanticIds=['fee','fee','skip'].map((semanticTopic,i)=>{
 const id='UF-2026-'+crypto.randomUUID()
 db.rows.push({id,studentId:'AI'+i,version:1,department:{key:'housingOffice'},intent:'question',cat:2,fields:{},text:['yataqxana ayligi necedi','BDU yataqxanasında qalmaq üçün ayda nə qədər ödəməliyəm?','How much is the dormitory fee?'][i],history:[{status:0,time:Date.now()}],semanticTopic})
 return id
})
await assert.rejects(home('bulk',{ids:semanticIds,topic:'fee',body:'75 AZN'}))
await home('bulk',{ids:semanticIds.slice(0,2),topic:'fee',body:'75 AZN'})
for(const [i,key] of semanticIds.entries()){
 const ticket=db.rows.find(r=>r.id===key)
 assert.equal(ticket.messages?.length||0,i===2?0:1)
 if(i!==2)assert.equal(ticket.messages[0].text,'75 AZN')
}
console.log('Reviewed semantic matches received separate replies and an excluded record received none')
