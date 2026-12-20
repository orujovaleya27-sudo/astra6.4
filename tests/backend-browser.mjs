// Browser integration with intercepted HTTP only. No persistent Auth users or live test writes.
import {chromium} from 'playwright'
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs'
import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const code=fs.readFileSync('supabase/index.js','utf8')
const run=vm.runInNewContext(code.slice(code.indexOf('function workflow'),code.indexOf('Deno.serve('))+'\nworkflow',{crypto,structuredClone,Event,console})
const aiCode=fs.readFileSync('supabase/ai-index.js','utf8')
const analyze=vm.runInNewContext(aiCode.slice(aiCode.indexOf('function analyze('),aiCode.indexOf('async function responses('))+'\nanalyze',{crypto,TextEncoder,structuredClone,Event,console})
const reported='men imtahandan aldigim baldan naraziyam biokimya fenninden yeniden yoxlanilmasini isteyirem'
const staff={a:{id:'a',role:'employee',department:'housingOffice',categories:[2],available:true,name:'Operator',email:'operator@example.com'}}
const profile={studentId:'TEST',faculty:'Fizika',email:'student@example.com',firstName:'Test',lastName:'Student',academicYear:'I',groupNumber:'1',educationLevel:'Bakalavriat',specialization:'Fizika'}
let savedProfile=null
const db={active:true,config:{staff,students:{},settings:{capacity:'1'},departments:{'dean:physics':{}},categories:{},deadlines:{},routing:{},states:{},log:[]},rows:[],notes:[]}
const b=await chromium.launch({channel:'msedge'})
try{
const login=async(role,area,selector,staffId='a')=>{
 const p=await b.newPage()
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>console.log(e.name,e.message.slice(0,120)))
 const email=role==='employee'?db.config.staff[staffId].email:role+'@example.com'
 await p.routeWebSocket(/^wss:/,()=>{})
 p.on('requestfailed',r=>console.log('failed',new URL(r.url()).pathname))
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,52))})
 await p.route(/^https:/,async r=>{
 const url=new URL(r.request().url())

 const send=json=>r.fulfill({json,headers:{'access-control-allow-origin':'*'}})
 if(url.pathname==='/auth/v1/token')return send({access_token:[{alg:"HS256"},{sub:crypto.randomUUID(),iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600},"synthetic"].map(x=>Buffer.from(JSON.stringify(x)).toString("base64url")).join("."),token_type:'bearer',refresh_token:'synthetic-test',expires_in:3600,user:{id:crypto.randomUUID(),email}})
 if(url.pathname==='/auth/v1/logout')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}})
 if(url.pathname==='/functions/v1/uniflow-ai'){
   const {text,task}=r.request().postDataJSON()
   if(task==='reply')return send({draft:'Mock draft 75 AZN',generated:1})
   if(task==='groups')return send({checked:1,matched:1,generated:1})
   if(task==='insights')return send({overview:'Mock aggregate overview',actions:['Update FAQ'],departments:[],generated:1})
   if(text===reported)return send(await analyze({...db,profile:savedProfile,role},{task:'classify',text},async(k,a)=>a||{},'mock',async()=>({category:'0',language:'az',intent:'appeal',topic:'İmtahan',formalBody:'',subject:'Biokimya',explanation:'0 kateqoriyası seçildi.',uncertain:false})))
   return send(text.startsWith('Biokimya')?{cat:0,fields:{subject:'Biokimya'},generated:1,explanation:'0 kateqoriyası seçildi.'}:{error:'aiOffline'})
 }
 if(url.pathname!=='/functions/v1/uniflow')return r.abort()
 const input=r.request().postDataJSON()
 const {output,patch}=await run({...db,profile:savedProfile,role,email,employee:role==='employee'?staffId:null},input)
 if(patch.config)db.config=patch.config
 if(patch.profile)savedProfile=patch.profile
 for(const {queue,...row} of patch.rows||[])db.rows=[row,...db.rows.filter(x=>x.id!==row.id)]
 return send(input.op==='read'?{...output,revision:db.rows[0]?.version||0}:{ok:true})
 })
 await p.goto('http://localhost:3000'+area+'/login')
 await p.fill('input[type=email]',email)
 await p.fill('input[type=password]','isolated-only')
 await p.click('form .btn')
 await p.waitForSelector(selector).catch(async e=>{console.log(p.url(),(await p.innerText('body')).slice(-350));throw e})
 return p
}
const student=await login('student','','#studentId')
for(const [key,value] of Object.entries(profile)){
 if(key==='email')continue
 const input=student.locator('#'+key)
 if(await input.evaluate(el=>el.tagName==='SELECT'))await input.selectOption(value)
 else await input.fill(value)
}
await student.click('form .btn')
await student.waitForSelector('form .saved')
assert.equal(savedProfile.studentId,profile.studentId)
await student.reload()
assert.equal(await student.inputValue('#studentId'),profile.studentId)
const fresh=await login('student','','#studentId')
assert.equal(await fresh.inputValue('#studentId'),profile.studentId)
for(const text of ['imtahan balimla razi deyilem','Biokimya fenninden naraziyam']){
 await fresh.goto('http://localhost:3000/new')
 await fresh.fill('.composer textarea',text)
 await fresh.click('.composer button.btn')
 const status=await fresh.innerText('.hint[role=status]')
 assert.doesNotMatch(status,/OpenAI|0 kateqoriyası/)
 assert.equal(status.includes('Süni intellektin təhlili'),text.startsWith('Biokimya'))
 assert.equal(await fresh.locator('select:has(option[value="0"])').first().inputValue(),'0')
 if(text.startsWith('Biokimya')){await fresh.getByText(/· Biokimya$/).waitFor();await fresh.waitForSelector('input[name=date]')}
}
console.log('Isolated AI unavailable fallback and successful appeal prefill passed')
await fresh.goto('http://localhost:3000/new')
await fresh.fill('.composer textarea',reported)
await fresh.click('.composer button.btn')
assert.match(await fresh.innerText('.hint[role=status]'),/Süni intellektin təhlili .*Apellyasiya/)
await fresh.getByText(/· Biokimya$/).waitFor()
await fresh.fill('[name=date]','11.12.2026')
await fresh.click('main .btn')
const expected='11.12.2026-cı il tarixində Biokimya fənnindən verdiyim imtahanın nəticəsindən narazı olduğum üçün imtahan işimin yenidən qiymətləndirilməsini xahiş edirəm.'
async function verifyPreview(body){
 await fresh.waitForSelector('.pages .sheet')
 assert.equal(await fresh.inputValue('main details textarea'),body)
 const file=fresh.waitForEvent('download')
 await fresh.click('.exports button:nth-child(2)')
 const data=new Uint8Array(fs.readFileSync(await (await file).path()))
 const pdf=await getDocument({data}).promise
 const text=(await (await pdf.getPage(1)).getTextContent()).items.map(x=>x.str).join(' ').replace(/\s+/g,' ')
 assert(text.includes(body),text)
 assert(!text.includes('men imtahandan'))
}
await verifyPreview(expected)
await fresh.click('main details summary')
await fresh.fill('main details textarea','Əlavə yoxlama aparılmasını xahiş edirəm.')
await fresh.locator('main details textarea').blur()
await verifyPreview('Əlavə yoxlama aparılmasını xahiş edirəm.')
await fresh.click('main button:has-text("Düzəliş et")')
await fresh.click('main button.outlineBtn:has-text("Düzəliş et")')
await fresh.fill('[name=subject]','Analitik kimya')
await fresh.fill('[name=date]','10.12.2026')
await fresh.click('main .btn')
await verifyPreview(expected.replace('11.12','10.12').replace('Biokimya','Analitik kimya'))
const beforeSubmission=db.rows
await fresh.check('.confirmation input')
await fresh.click('main .btn')
await fresh.waitForSelector('.demoPattern')
await fresh.click('dialog .btn')
await fresh.waitForSelector('dialog .verified')
await fresh.click('dialog .btn')
await fresh.waitForSelector('.receipt')
const saved=db.rows[0]
assert.equal(saved.originalMessage,reported)
assert.equal(saved.subject,'Analitik kimya')
assert.equal(saved.examinationDate,'10.12.2026')
assert.equal(saved.formalApplicationSnapshot.body,expected.replace('11.12','10.12').replace('Biokimya','Analitik kimya'))
assert.equal(saved.document.body,saved.formalApplicationSnapshot.body)
assert.equal(saved.confirmationStatus,'CONFIRMED')
db.rows=beforeSubmission
console.log('SİMA demo submission preserved corrected snapshot and separate original message')
console.log('Reported appeal: formal PDF text, manual edit and regeneration from corrected fields passed')
await fresh.close()
console.log('Isolated profile submission, reload and fresh login passed')
const employee=await login('employee','/staff','.metric')
const id='UF-2026-'+crypto.randomUUID()
await student.evaluate(async id=>{
 const {studentRepository:r}=await import(performance.getEntriesByType('resource').find(x=>new URL(x.name).pathname==='/src/shared/repository.ts').name)
 await r.commit([], [{id,cat:2,intent:'question',text:'How much is the dormitory fee?',fields:{}}])
},id)
await employee.goto('http://localhost:3000/staff/groups')
await employee.getByRole('button',{name:/Oxşar sualları/}).click()
await employee.getByText(/Uyğun suallar · 1 \/ 1/).waitFor()
await employee.evaluate(async id=>{
 const {refresh}=await import(performance.getEntriesByType('resource').find(x=>new URL(x.name).pathname==='/src/shared/remote.ts').name)
 const {office}=await import(performance.getEntriesByType('resource').find(x=>new URL(x.name).pathname==='/src/staff/actions.ts').name)
 await refresh()
 await office.execute({id,kind:'claim',version:office.snapshot().rows[0].version})
},id)
await employee.goto('http://localhost:3000/staff/requests/'+id)
await employee.click('.mailDoc > summary')
await employee.click('.mailDoc details summary')
await employee.getByRole('button',{name:'AI ilə cavab hazırla'}).click()
await employee.getByText('Mock draft 75 AZN').waitFor()
await employee.getByRole('button',{name:'Təklifi qəbul et'}).click()
assert.equal(await employee.inputValue('.mailDoc textarea'),'Mock draft 75 AZN')
assert.equal(db.rows[0].messages?.length||0,0)
await employee.evaluate(async id=>{
 const {office}=await import(performance.getEntriesByType('resource').find(x=>new URL(x.name).pathname==='/src/staff/actions.ts').name)
 for(const kind of ['official','complete'])await office.execute({id,kind,body:'75 AZN',version:office.snapshot().rows[0].version})
},id)
assert.equal(await student.evaluate(async()=>{
 const {refresh}=await import(performance.getEntriesByType('resource').find(x=>new URL(x.name).pathname==='/src/shared/remote.ts').name)
 await refresh()
 return (await import(performance.getEntriesByType('resource').find(x=>new URL(x.name).pathname==='/src/shared/repository.ts').name)).studentRepository.list()[0].messages[0].text
}),'75 AZN')
const lead=await login('lead','/admin','.cardsA')
assert.equal(await lead.locator('nav a').count(),6)
await lead.goto('http://localhost:3000/admin/ai-insights')
await lead.getByRole('button',{name:'AI təhlilini yenilə'}).click()
await lead.getByText('Mock aggregate overview').waitFor()
console.log('Mock browser AI group action, draft approval without sending and leadership refresh passed')
const admin=await login('super','/admin','.cardsA')
assert.equal(await admin.locator('nav a').count(),16)
admin.on('dialog',d=>d.accept())
await admin.goto('http://localhost:3000/admin/staff')
await admin.locator('main section button').first().click()
for(const [k,value] of Object.entries({first:'New',surname:'Operator',position:'Advisor',email:'new@example.com',reason:'Test linkage'}))
 await admin.fill('form [name='+k+']',value)
await admin.selectOption('form [name=dept]','p1')
await admin.click('form button.gold')
await admin.waitForSelector('form [name=first]',{state:'hidden'})
await admin.reload()
await admin.getByText('New Operator',{exact:true}).first().waitFor()
const added=Object.values(db.config.staff).find(x=>x.email==='new@example.com')
assert.equal(added.department,'p1')
const linked=await login('employee','/staff','.metric',added.id)
await linked.reload()
await linked.waitForSelector('.metric')
console.log('Employee creation, directory reload and linked staff login passed with isolated transport')
await admin.click('header button:last-child')
await admin.waitForSelector('input[type=password]')
assert.equal(await admin.evaluate(()=>sessionStorage.getItem('uf-live-admin')===null),true)
console.log('Isolated browser transport passed: login, role redirects, multi-context submit/claim/respond/complete/refetch and admin logout')
}finally{await b.close()}
