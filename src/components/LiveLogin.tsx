import {useState} from "react"
import i18n,{useText,languages} from "../locales"
import {area,client,loginPath,refresh,remote,logout} from "../shared/remote"
export function LiveLogin({reset=false,blocked=false}){
 const t=useText(), [mode,set]=useState(reset?"reset":"login"),[message,status]=useState(blocked?"denied":""),[busy,wait]=useState(false),[show,toggle]=useState(false)
 return <main className="wrap narrow panel stack" style={{maxWidth:460,margin:"5vh auto"}}>
 <strong>UniFlow · {t(area==="admin"?"liveAdmin":area==="staff"?"liveStaff":"uni")}</strong>
 <select aria-label="AZ EN RU" value={i18n.language} onChange={e=>{localStorage.language=e.target.value;void i18n.changeLanguage(e.target.value)}}>{languages.map(l=><option key={l} value={l}>{l.toUpperCase()}</option>)}</select>
 <h1>{t(mode==="reset"?"liveReset":mode)}</h1>
 <form className="stack" onSubmit={async e=>{
 e.preventDefault()
 if(busy||!client)return
 wait(true);status("")
 const f=new FormData(e.currentTarget), email=String(f.get("email")).trim(),password=String(f.get("password"))
 try{
 const auth=client.auth
 if(mode==="forgot"){
 const r=await auth.resetPasswordForEmail(email,{redirectTo:location.origin+loginPath+"?recover=1"})
 if(r.error)throw r.error
 status("verifyEmail");return
 }
 if(mode==="reset"){
 const r=await auth.updateUser({password})
 if(r.error)throw r.error
 await logout();return
 }
 const r=mode==="register"&&area==="student"?await auth.signUp({email,password,options:{emailRedirectTo:location.origin+"/profile"}}):await auth.signInWithPassword({email,password})
 if(r.error)throw r.error
 if(!r.data.session){status("verifyEmail");return}
 await refresh()
 location.replace(area==="student"?"/profile":"/"+area+"/dashboard")
 }catch{status("denied")}finally{wait(false)}
 }}>
 {mode!=="reset"&&<label>{t("email")}<input name="email" type="email" required autoComplete="email"/></label>}
 {mode!=="forgot"&&<><label>{t("passwordLabel")}<input name="password" type={show?"text":"password"} minLength={mode==="login"?1:8} required autoComplete={mode==="login"?"current-password":"new-password"}/></label><button type="button" onClick={()=>toggle(!show)}>{t("showPass")}</button></>}
 <button className="btn" disabled={busy||!client}>{t(mode==="reset"?"liveReset":mode)}</button>
 </form>
 {message&&<p role="status">{t(message)}</p>}
 {!client&&<p role="alert">{t("storage")}</p>}
 {mode!=="reset"&&["login","forgot",...(area==="student"?["register"]:[])].filter(k=>k!==mode).map(k=><button key={k} onClick={()=>{set(k);status("")}}>{t(k)}</button>)}
 {(blocked||remote.role)&&<button onClick={()=>void logout()}>{t("logout")}</button>}
 </main>
}
