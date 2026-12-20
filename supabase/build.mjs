import {build} from 'esbuild'
import fs from 'node:fs'
for(const ai of [false,true]){
const {outputFiles}=await build({
  entryPoints:[ai?'supabase/ai.ts':'supabase/workflow.ts'],bundle:true,write:false,platform:'neutral',format:'iife',globalName:'Rules',
  define:{'import.meta.env.MODE':'"edge"','import.meta.env.DEV':'false'},
  plugins:[{name:'server',setup(b){
    b.onResolve({filter:/\/remote$/},()=>({path:'remote',namespace:'edge'}))
    b.onLoad({filter:/.*/,namespace:'edge'},()=>({contents:'export const live=false, refresh=()=>{}, studentWrite=()=>{}, remote={}, invoke=()=>{}, logout=()=>{}, currentUser=()=>null'}))
  }}]
})
// Each invocation gets its own in-memory repository, never shared across tenants or requests.
const source=fs.readFileSync(ai?'supabase/ai-handler.js':'supabase/handler.js','utf8').replace('/* RULES */',()=>outputFiles[0].text)
fs.writeFileSync(ai?'supabase/ai-index.js':'supabase/index.js',source)
}

