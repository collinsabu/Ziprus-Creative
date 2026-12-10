"use client";
import {useRef,useState} from "react";
import {AdminIcon} from "./admin-icon";
import styles from "./social-workspace.module.css";
type Metadata={title:string;description:string;tags:string};
type Idea={title:string;hook:string;outline:string};
export function HannahYouTubeTools({enabled,disabled,title,description,tags,onApply}:{enabled:boolean;disabled:boolean;title:string;description:string;tags:string;onApply:(metadata:Partial<Metadata>)=>void}){
 const [open,setOpen]=useState(false),[mode,setMode]=useState<"metadata"|"ideas">("metadata"),[brief,setBrief]=useState(""),[tone,setTone]=useState("Professional and friendly"),[format,setFormat]=useState("Standard video"),[knowledge,setKnowledge]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[metadata,setMetadata]=useState<Metadata|null>(null),[ideas,setIdeas]=useState<Idea[]>([]);
 const lock=useRef(false);
 function clear(){setMetadata(null);setIdeas([]);setError("");}
 async function generate(topic=brief,requestedMode=mode){
 if(!enabled||disabled||lock.current)return;
 if(!topic.trim()&&(requestedMode==="ideas"||!title.trim())){setError("Describe the video or topic first.");return;}
 lock.current=true;setBusy(true);clear();
 try{
 const r=await fetch("/api/admin/youtube-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:requestedMode,brief:topic,format,tone,title:requestedMode==="metadata"?title:"",description:requestedMode==="metadata"?description.slice(0,1200):"",knowledgeQuery:knowledge,confirmed:true}),signal:AbortSignal.timeout(35000)});
 const d=await r.json();if(!r.ok)throw Error(d.error||"Unable to generate.");
 if(requestedMode==="metadata"&&d.metadata&&["title","description","tags"].every(k=>typeof d.metadata[k]==="string"))setMetadata(d.metadata);
 else if(requestedMode==="ideas"&&Array.isArray(d.ideas)&&d.ideas.length===3)setIdeas(d.ideas);
 else throw Error("Hannah returned an incomplete suggestion.");
 }catch(e){setError(e instanceof Error?e.message:"Unable to generate.");}finally{lock.current=false;setBusy(false);}
 }
 function apply(value:Partial<Metadata>){if(disabled||busy)return;const overwrites=(value.title!==undefined&&!!title.trim()&&value.title!==title)||(value.description!==undefined&&!!description.trim()&&value.description!==description)||(value.tags!==undefined&&!!tags.trim()&&value.tags!==tags);if(overwrites&&!window.confirm("Replace the existing selected video fields with Hannah's suggestion?"))return;onApply(value);}
 return <section className={styles.hannahYouTube}><button className={styles.hannahToggle} type="button" aria-expanded={open} disabled={disabled} onClick={()=>setOpen(v=>!v)}><span className={styles.hannahMark}><AdminIcon kind="sparkles"/></span><span><strong>Create with Hannah</strong><small>AI titles, descriptions, tags &amp; video ideas</small></span><span aria-hidden="true">{open?"−":"+"}</span></button>
 {open&&<div className={styles.hannahBody}>{!enabled?<p>Hannah's AI provider is not configured.</p>:<>
 <div className={styles.hannahModes}><button type="button" aria-pressed={mode==="metadata"} disabled={busy||disabled} onClick={()=>{setMode("metadata");clear();}}>Video details</button><button type="button" aria-pressed={mode==="ideas"} disabled={busy||disabled} onClick={()=>{setMode("ideas");clear();}}>Video ideas</button></div>
 <label className={styles.field}><span>{mode==="metadata"?"What is your video about?":"What would you like to promote?"}</span><textarea rows={3} maxLength={1200} value={brief} disabled={busy||disabled} onChange={e=>setBrief(e.target.value)} placeholder="e.g. A behind-the-scenes video showing personalised mug printing for UK businesses"/></label>
 <div className={styles.audienceGrid}><label className={styles.field}><span>Video format</span><select value={format} disabled={busy||disabled} onChange={e=>setFormat(e.target.value)}><option>Standard video</option><option>Short</option></select></label><label className={styles.field}><span>Tone</span><select value={tone} disabled={busy||disabled} onChange={e=>setTone(e.target.value)}>{["Professional and friendly","Educational","Promotional","Short and engaging"].map(x=><option key={x}>{x}</option>)}</select></label></div>
 <details className={styles.channelDetails}><summary>Use published product details (optional)</summary><label className={styles.field}><span>Catalogue search</span><input value={knowledge} maxLength={120} disabled={busy||disabled} onChange={e=>setKnowledge(e.target.value)} placeholder="e.g. branded mugs"/></label></details>
 <small className={styles.hannahNote}>Generate sends your public brief, relevant existing text and optional published catalogue details to Groq. Hannah does not see or analyse the video file. Do not include private customer details. Nothing is published automatically.</small>
 <button className={styles.hannahGenerate} type="button" disabled={busy||disabled} onClick={()=>void generate()}>{busy?"Hannah is creating…":mode==="metadata"?"Generate video details":"Generate 3 video ideas"}</button>
 {error&&<p className="cms-warning" role="alert">{error}</p>}
 {metadata&&<div className={styles.hannahResult}><strong>Suggested video details</strong>{(["title","description","tags"] as const).map(key=><div className={styles.hannahSuggestion} key={key}><div><strong>{key==="title"?"Title":key==="description"?"Description":"SEO tags"}</strong><button type="button" disabled={disabled||busy} onClick={()=>apply({[key]:metadata[key]})}>Use {key}</button></div><p>{metadata[key]}</p></div>)}<button className={styles.hannahGenerate} type="button" disabled={disabled||busy} onClick={()=>{apply(metadata);}}>Use all suggestions</button><small>Review the fields for accuracy before uploading.</small></div>}
 {ideas.length>0&&<div className={styles.hannahResult}><strong>Video ideas</strong>{ideas.map((idea,i)=><article className={styles.hannahSuggestion} key={i}><strong>{idea.title}</strong><p><b>Opening hook:</b> {idea.hook}</p><p><b>Outline:</b> {idea.outline}</p><button type="button" disabled={disabled||busy} onClick={()=>{const topic=[idea.title,idea.hook,idea.outline].join("\n");setBrief(topic);setMode("metadata");void generate(topic,"metadata");}}>Develop this idea</button></article>)}</div>}
 </>}</div>}
 </section>;
}
