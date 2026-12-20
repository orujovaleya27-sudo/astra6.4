import {office} from '../src/staff/actions'
import {change,privateData} from '../src/admin/store'
import {accounts} from '../src/admin/access'
import {summary,day,period} from '../src/admin/metrics'
import {studentRepository,destination} from '../src/shared/repository'
import {requests,complete,residenceTicket,createTicket,createAppeal} from '../src/services/model'
import {profileKeys,profileComplete,facultyOf} from '../src/services/academics'
import {policy} from '../src/shared/policy'
import {syncPeople} from '../src/staff/people'
import {fullName} from '../src/services/university'

function check(ok:unknown){if(!ok) throw Error('denied')}
function strings(v:any){
 check(v && Object.values(v).every(x=>typeof x==='string'))
}
function file(f:any){
 if(!f)return
 check(typeof f.name==='string' && /^data:(application\/pdf|image\/(png|jpeg));base64,/.test(f.url))
 return {name:f.name,url:f.url}
}
function submit(x:any,p:any){
 check(profileComplete(p)&&/^UF-\d{4}-[0-9a-f-]{36}$/.test(x.id)&&typeof x.text==='string')
 const {cat,text,fields,id,document:doc}=x
 check(Number.isInteger(cat)&&cat>=0&&cat<=6)
 strings(fields)
 const d:any={cat,text,fields}
 const now=Date.now()
 if(cat===2){
   check(!x.file&&!x.attachments?.length)
   return residenceTicket({...d,intent:x.intent,questionExtra:x.questionExtra,socialSelections:x.socialSelections},p,doc,now,id)
 }
 check(doc && typeof doc.body==='string' && complete(cat,fields))
 d.file=file(x.file||x.attachments?.[0])
 if(cat!==0)return createTicket(d,p,doc,id,now)
 check(x.confirmationMethod==='SIMA_DEMO'&&x.confirmationStatus==='CONFIRMED')
 const appeal=createAppeal(d,p,{...doc,draft:true},{consume:()=>now} as any)
 return {...appeal,id,requestId:id,document:doc,formalApplicationSnapshot:doc}
}
export async function run(db:any,input:any) {
 const {role,email,employee,profile}=db, {op,data}=input
 check(db.active)
 const config=policy(), user={name:profile?fullName(profile):email,email,profile}
 const output:any={role,email,employee,config:{departments:config.departments,categories:config.categories,routing:config.routing,deadlines:config.deadlines,settings:config.settings,staff:{},students:{},states:{},log:[]}}
 // Compare normalized records so legacy projection fields never dirty unrelated cases.
 if(op!=='read')requests.save(requests.list())
 const baseline=localStorage.tickets
 const patch:any={operation:op==='office'?data.kind:op==='admin'?data.page:op==='student'?data.action:op}
 if(role==='student'){
   localStorage.user=JSON.stringify(user)
   if(op==='profile'){
     const p=Object.fromEntries(profileKeys.map(k=>[k,data[k]]))
     strings(p)
     check(p.email===email&&profileComplete(p as any)&&facultyOf(p.faculty)&&/^[\p{L}0-9_-]{2,48}$/u.test(p.studentId)&&!Object.hasOwn(Object.prototype,p.studentId))
     patch.profile=p
   }else if(op==='student'){
     check(profile)
     const before=studentRepository.list(), x=data.ticket
     const old=before.find(r=>r.id===x.id)
     let next:any
     if(data.action==='new'){
       check(!requests.list().some(r=>r.id===x.id))
       check(!before.some(r=>r.cat===x.cat&&r.text===x.text&&Date.now()-(r.submittedAt||0)<10000&&Object.keys(r.fields).every(k=>r.fields[k]===x.fields[k])))
       next=submit(x,profile)
       if(next.cat===2 && next.intent==='placement')check(!before.some(r=>r.cat===2&&r.intent==='placement'&&![19,21,22].includes(r.history.at(-1)!.status)))
     }else{
       check(old&&old.version===x.version)
       next={...old}
       switch(data.action){
        case 'read':next.read=true;break
        case 'feedback':next.feedback={rating:x.feedback.rating,text:x.feedback.text};break
        case 'withdraw':next.history=[...old!.history,{status:21,time:Date.now()}];break
        case 'reply':{
          const m=x.messages.at(-1)
          check(typeof m.text==='string')
          next.messages=[...(old!.messages||[]),{text:m.text,time:Date.now(),file:file(m.file)}];break
        }
        case 'invite':next.invitations=structuredClone(old!.invitations);next.invitations.at(-1).state=x.invitations.at(-1).state;break
        case 'checklist':check(!x.checklist||x.checklist.every((v:any)=>typeof v==='string')); next.checklist=x.checklist;next.mockCertificate=!!x.mockCertificate;break
        default:throw Error('denied')
       }
     }
     await studentRepository.commit(before,[next])
   }else check(op==='read')
   output.user=user
   output.rows=studentRepository.list()
 }else if(role==='employee'||role==='department_manager'){
   check(employee&&config.staff[employee]?.role===role)
   if(op==='office'){
     check(data.kind!=='simulateHeld'&&typeof data.kind==='string')
     if(data.file){check(['official','message','requestInfo'].includes(data.kind));data.file=file(data.file)}
     if(data.meeting)check(['initialMeeting','interview','docReview','other'].includes(data.meeting.kind))
     if(data.kind==='seen')check(data.ids?.every((s:any)=>typeof s==='string'&&s.length<300))
     await office.execute(data)
     if(data.kind==='seen')patch.seen=data.ids
     if(data.kind==='note')patch.notes=JSON.parse(localStorage.officeNotes).slice(-1)
   }else check(op==='read')
   output.office=office.snapshot()
   output.rows=output.office.rows
   output.config.staff=Object.fromEntries(Object.entries(config.staff).filter(([,e])=>e.department===output.office.user.department))
 }else{
   check(role==='super'||role==='lead')
   accounts.find(a=>a.id===role)!.email=email
   if(op==='admin'){
     check(role==='super' && data.page!=='demo' && typeof data.id==='string')
     strings(data.v)
     await change(data.page,data.id,data.v,data.why)
     patch.config=policy()
   }else check(op==='read')
   const filters=input.filters||{from:day(Date.now()-29*period),to:day(Date.now())}
   strings(filters)
   check(/^\d{4}-\d{2}-\d{2}$/.test(filters.from)&&/^\d{4}-\d{2}-\d{2}$/.test(filters.to))
   output.summary=summary(filters)
   output.filters=filters
   if(role==='super'){
     output.directory=db.directory||[]
     output.config=policy()
     output.rows=privateData().rows
   }
 }
 if(op!=='read'){
   const original=new Map(JSON.parse(baseline).map((r:any)=>[r.id,JSON.stringify(r)]))
   patch.rows=JSON.parse(localStorage.tickets).filter((r:any)=>original.get(r.id)!==JSON.stringify(r)).map((r:any)=>({...r,queue:destination(r)}))
 }
 return {output,patch}
}
