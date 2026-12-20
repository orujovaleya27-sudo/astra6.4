import {client,live,refresh} from "./remote"
import i18n from "../locales"
import type {Draft} from "../services/model"
import {analyzer} from "../services/analysis"

export type Classification = {
 cat:number;intent:string;fields:Record<string,string>;department:string|null
 formalBody?:string;language:string;explanation:string;uncertain:boolean;subject:string;missing:string[]
}
export type Interpretation={generated:number;overview:string;actions:string[];departments:string[]}
type Results={classify:Classification;groups:{checked:number;matched:number};reply:{draft:string;needsClarification:boolean};insights:Interpretation}
export function aiError(e:unknown){
 return e instanceof Error&&/^(ai(Auth|Permission|Model|Limit|Quota|Busy|Invalid|Timeout|Offline|Private|Empty)|denied)$/.test(e.message)?e.message:"aiOffline"
}
export async function requestAI<T extends keyof Results>(task:T,input:Record<string,unknown>={}):Promise<Results[T]>{
 if(!client||!live)throw Error("aiOffline")
 const {data,error}=await client.functions.invoke("uniflow-ai",{body:{...input,task,lang:i18n.language}})
 if(error){
   const detail=await error.context?.json?.().catch(()=>null)
   throw Error(detail?.error||"aiOffline")
 }
 if(data?.error||!data?.generated)throw Error(data?.error||"aiInvalid")
 if(task==="groups")await refresh()
 return data
}
export async function classify(text:string,signedIn:boolean):Promise<Draft>{
 if(!live)return analyzer.analyze(text)
 const local=await analyzer.analyze(text)
 if(!signedIn)return {...local,aiWarning:"aiLogin"}
 try{
   const result=await requestAI("classify",{text})
   const {cat,intent,explanation,uncertain}=result
   const fields={...(local.cat===cat&&cat!==0&&(cat!==2||intent==="placement")?local.fields:{}),...result.fields}
   if(cat===2&&intent==="placement"&&fields.reason===text.trim())delete fields.reason
   const residence=cat===2
   return {text,cat,fields,editedBody:result.formalBody,detected:Object.keys(fields),intent:residence?(uncertain?"choose":intent as Draft["intent"]):undefined,aiExplanation:explanation||"classified",aiUncertain:uncertain}
 }catch(e){return {...local,aiWarning:aiError(e)}}
}
