"use client";
import {useRef,useState} from "react";
import {useFormStatus} from "react-dom";
import {useToast} from "./admin-toasts";
import {AdminIcon} from "./admin-icon";
type Mode="write"|"improve"|"hashtags";
type Target={id:string;name:string};
export function HannahCaptionTools({enabled,title,caption,targets,overrides,allowOverrides,onApply}:{enabled:boolean;title:string;caption:string;targets:Target[];overrides:Record<string,string>;allowOverrides:boolean;onApply:(target:string,value:string)=>void}){
 const toast=useToast(),{pending}=useFormStatus();
 const [open,setOpen]=useState(false),[mode,setMode]=useState<Mode>("write"),[target,setTarget]=useState("shared"),[brief,setBrief]=useState(""),[tone,setTone]=useState("Professional and friendly"),[knowledge,setKnowledge]=useState(""),[busy,setBusy]=useState(false),[answer,setAnswer]=useState<{text:string;target:string;mode:Mode}|null>(null),[error,setError]=useState("");
 const lock=useRef(false);
 const actualTarget=allowOverrides&&targets.some(t=>t.id===target)?target:"shared";
 const source=actualTarget==="shared"?caption:overrides[actualTarget]||caption;
 const platform=actualTarget==="shared"?targets.map(t=>t.name).join(" and ")||"social media":targets.find(t=>t.id===actualTarget)?.name||"social media";
 async function generate(){
  if(!enabled||lock.current||pending)return;
  const description=JSON.stringify({platform,tone,title,topic:brief,existingCaption:mode==="write"?"":source});
  if(description.length>2000){setError("Shorten your brief or existing caption to fit Hannah’s 2,000-character request limit.");return;}
  if(mode==="write"&&!brief.trim()&&!title.trim()||mode!=="write"&&!source.trim()){setError(mode==="write"?"Enter a topic or post title first.":"Write a caption first.");return;}
  lock.current=true;setBusy(true);setError("");setAnswer(null);
  try{
   const r=await fetch("/api/admin/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task:"social-caption",socialEditorMode:mode,brief:description,includeMetrics:false,includeKnowledge:!!knowledge.trim(),knowledgeQuery:knowledge.trim(),confirmed:true}),signal:AbortSignal.timeout(35000)});
   const d=await r.json();if(!r.ok||typeof d.answer!=="string"||!d.answer.trim())throw Error(d.error||"Hannah could not generate a caption.");
   const text=d.answer.trim();if(text.length>2200)throw Error("The generated text is too long. Try a shorter brief.");
   setAnswer({text,target:actualTarget,mode});toast({kind:"success",title:"Hannah’s suggestion is ready"});
  }catch(e){const message=e instanceof Error?e.message:"Hannah request failed.";setError(message);toast({kind:"error",title:"Hannah request failed",message});}
  finally{lock.current=false;setBusy(false);}
 }
 function apply(){
  if(!answer||pending||answer.target!=="shared"&&!targets.some(t=>t.id===answer.target))return;
  const current=answer.target==="shared"?caption:overrides[answer.target]||caption;
  if(answer.mode==="hashtags"&&!/^#[\p{L}\p{N}_]+(?:\s+#[\p{L}\p{N}_]+)*$/u.test(answer.text)){setError("Hannah returned more than hashtags. Generate again or copy the relevant hashtags manually.");return;}
  const next=answer.mode==="hashtags"?[current.trim(),answer.text].filter(Boolean).join("\n\n"):answer.text;
  const applicable=answer.target==="shared"?targets.map(t=>t.id):[answer.target];
  const limits:Record<string,number>={instagram:2200,tiktok:2200,pinterest:500,linkedin:3000,"google-business":1500};
  const limit=Math.min(5000,...applicable.map(id=>limits[id]||5000));
  if(next.length>limit){setError("This would exceed the platform caption limit. Shorten the caption first.");return;}
  onApply(answer.target,next);setAnswer(null);setOpen(false);toast({kind:"success",title:"Caption updated",message:"Nothing has been published."});
 }
 return <section className="connection-progress-form"><button type="button" className="action secondary" onClick={()=>setOpen(v=>!v)} disabled={pending} aria-expanded={open}><AdminIcon kind="sparkles"/> Write with Hannah</button>{open&&<><p className="overview-note">Generate editable marketing copy without leaving the composer. Nothing is published automatically.</p>{!enabled?<p>Hannah’s AI provider is not configured.</p>:<><label>What should Hannah do?<select value={mode} disabled={busy||pending} onChange={e=>{setMode(e.target.value as Mode);setAnswer(null);}}><option value="write">Write a caption</option><option value="improve">Improve my caption</option><option value="hashtags">Suggest hashtags</option></select></label>{allowOverrides&&targets.length>0&&<label>Caption for<select value={actualTarget} disabled={busy||pending} onChange={e=>{setTarget(e.target.value);setAnswer(null);}}><option value="shared">Shared caption</option>{targets.map(t=><option value={t.id} key={t.id}>{t.name} only</option>)}</select></label>}<label>Topic or extra instructions<textarea value={brief} maxLength={900} rows={3} disabled={busy||pending} onChange={e=>setBrief(e.target.value)} placeholder="e.g. personalised mugs for UK small businesses"/></label><label>Tone<select value={tone} disabled={busy||pending} onChange={e=>setTone(e.target.value)}><option>Professional and friendly</option><option>Promotional</option><option>Informative</option><option>Short and engaging</option></select></label><details><summary>Use published product or service details (optional)</summary><label>Catalogue search<input value={knowledge} maxLength={120} disabled={busy||pending} onChange={e=>setKnowledge(e.target.value)} placeholder="e.g. ceramic mugs"/></label></details><small>Clicking Generate sends the public marketing brief and optional matching published details to Groq. Do not include private customer information. No internal metrics are shared.</small><button className="action" type="button" onClick={()=>void generate()} disabled={busy||pending}>{busy?"Hannah is writing…":"Generate"}</button>{error&&<p role="alert" className="cms-warning">{error}</p>}{answer&&<div className="assistant-summary-card"><strong>Hannah’s suggestion</strong><p style={{whiteSpace:"pre-wrap"}}>{answer.text}</p><button type="button" className="action" onClick={apply} disabled={busy||pending||answer.target!=="shared"&&!targets.some(t=>t.id===answer.target)}>{answer.mode==="hashtags"?"Add hashtags":"Use caption"}</button><button type="button" className="action secondary" onClick={()=>setAnswer(null)} disabled={pending}>Discard</button></div>}</>}</>}</section>;
}
