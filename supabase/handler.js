import {createClient} from "npm:@supabase/supabase-js@2"
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const respond=(data,status=200)=>Response.json(data,{headers,status})
function workflow(db,input){
 const localStorage={tickets:JSON.stringify(db.rows),ufPolicy:JSON.stringify(db.config),officeNotes:JSON.stringify(db.notes||[]),places:JSON.stringify(db.places||[]),staffSeen:JSON.stringify({[db.employee]:db.seen||[]})}
 const sessionStorage={staffUser:db.employee,ufAdmin:db.role}
 const location={pathname:db.employee?"/staff":"/admin"}
 const window={addEventListener(){},dispatchEvent(){}}
 /* RULES */
 return Rules.run(db,input)
}
function attachments(r){
 return [r.file,...(r.attachments||[]),...(r.messages||[]).map(m=>m.file)].filter(Boolean)
}
async function upload(bucket,r,f,files,kind){
 const match=/^data:(application\/pdf|image\/jpeg|image\/png);base64,(.+)$/.exec(f.url)
 if(!match)throw Error('fileError')
 const [,mime,encoded]=match
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 const signature={'application/pdf':[37,80,68,70,45],'image/jpeg':[255,216,255],'image/png':[137,80,78,71,13,10,26,10]}[mime]
 if(bytes.length>(kind==='generated'?6291456:2097152)||!signature.every((b,i)=>bytes[i]===b))throw Error('fileError')
 const path=r.id+'/'+crypto.randomUUID()
 const {error}=await bucket.upload(path,bytes,{contentType:mime,upsert:false})
 if(error)throw Error('fileError')
 files.push({path,id:r.id,kind})
 f.url=path
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST')return respond({},405)
 const client=createClient(Deno.env.get('SUPABASE_URL'),Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false,autoRefreshToken:false}})
 try{
  const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if(!token)return respond({},401)
  const {data:{user},error}=await client.auth.getUser(token)
  if(error||!user?.email_confirmed_at)return respond({},401)
  const uid=user.id
  const input=await req.json()
  const {data:db,error:failure}=await client.rpc('uf_read',{uid})
  if(failure)throw Error('storage')
  if(!db?.active)return respond({error:'inactive'},403)
  for(const k in db.config)db.config[k]??= k==='log'?[]:{}
  const {output,patch}=await workflow(db,input)
  const bucket=client.storage.from('uf-private')
  if(input.op!=='read'){
    patch.files=[]
    for(const r of patch.rows){
      for(const f of attachments(r)){
       if(f.url.startsWith(r.id+'/'))continue
       await upload(bucket,r,f,patch.files,'attachment')
      }
      if(input.op==='student'&&input.data.action==='new'&&input.pdf&&input.data.ticket.id===r.id&&r.document){
        const f={url:input.pdf,name:r.id+'.pdf'}
        await upload(bucket,r,f,patch.files,'generated')
        r.storedPdf=f
      }
    }
    const {error}=await client.rpc('uf_commit',{uid,expected:db.revision,patch})
    if(error){
      if(input.op==='admin'&&input.data.page==='staff'){
        if(['verified_account_required','staff_account_reserved','staff_link_conflict','conflict','denied'].includes(error.message))throw Error(error.message)
        throw Error(error.code==='23505'?'staff_link_conflict':'staff_save_failed')
      }
      if(error.message==='conflict'&&input.data.kind==='claim')throw Error('alreadyAssigned')
      throw Error('conflict')
    }
    return respond({ok:true})
  }
  const links=new Map()
  for(const r of output.rows||[])for(const f of [...attachments(r),r.storedPdf].filter(Boolean)){
    if(!f.url.startsWith(r.id+'/'))throw Error('fileError')
    if(!links.has(f.url))links.set(f.url,[])
    links.get(f.url).push(f)
  }
  if(links.size){
    const {data,error}=await bucket.createSignedUrls([...links.keys()],300)
    if(error)throw Error('fileError')
    for(const {path,signedUrl} of data)for(const f of links.get(path)||[])f.url=signedUrl
  }
  return respond({...output,revision:db.revision})
 }catch(e){
  const message=/^[a-zA-Z_]{2,40}$/.test(e.message)?e.message:'denied'
  return respond({error:message},400)
 }
})

