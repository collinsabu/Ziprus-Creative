import type {ReactNode} from "react";
import styles from "./hannah-dashboard.module.css";
// Deliberately small text-only formatter: React escapes every fragment. No HTML, external
// links, embedded media or executable markup are parsed from model output.
function inline(text:string):ReactNode[]{return text.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`)/g).map((s,i)=>s.startsWith("**")&&s.endsWith("**")||s.startsWith("__")&&s.endsWith("__")?<strong key={i}>{s.slice(2,-2)}</strong>:s.startsWith("`")&&s.endsWith("`")?<code key={i}>{s.slice(1,-1)}</code>:s);}
export function HannahAnswerText({text}:{text:string}){
 const lines=text.replace(/\r\n?/g,"\n").split("\n"),blocks:ReactNode[]=[];let paragraphs:string[]=[],items:string[]=[],type:"ul"|"ol"|null=null,code:string[]|null=null;
 const flushParagraph=()=>{if(paragraphs.length){blocks.push(<p key={blocks.length}>{inline(paragraphs.join("\n"))}</p>);paragraphs=[];}};
 const flushList=()=>{if(items.length&&type){const Tag=type;blocks.push(<Tag key={blocks.length}>{items.map((v,i)=><li key={i}>{inline(v)}</li>)}</Tag>);}items=[];type=null;};
 for(const raw of lines){const s=raw.trim();
  if(/^\x60\x60\x60/.test(s)){flushParagraph();flushList();if(code!==null){blocks.push(<pre key={blocks.length}>{code.join("\n")}</pre>);code=null;}else code=[];continue;}
  if(code!==null){code.push(raw);continue;}
  if(!s){flushParagraph();flushList();continue;}
  const heading=/^(#{1,6})\s+(.+)$/.exec(s),boldHeading=/^\*\*(.{1,90})\*\*:?$/.exec(s),colonHeading=/^([A-Za-z][^.!?\n]{0,55}):$/.exec(s);
  const bullet=/^[-*•]\s+(.+)$/.exec(s),numbered=/^\d+[.)]\s+(.+)$/.exec(s);
  if(heading||boldHeading||colonHeading){flushParagraph();flushList();const title=heading?.[2]||boldHeading?.[1]||colonHeading?.[1]||s;blocks.push(heading&&heading[1].length>2?<h4 key={blocks.length}>{inline(title)}</h4>:<h3 key={blocks.length}>{inline(title)}</h3>);continue;}
  if(bullet||numbered){flushParagraph();const next=bullet?"ul":"ol";if(type&&type!==next)flushList();type=next;items.push((bullet||numbered)![1]);continue;}
  if(type&&/^\s{2,}/.test(raw)){items[items.length-1]+="\n"+s;continue;}
  flushList();paragraphs.push(raw);
 }
 flushParagraph();flushList();if(code!==null)blocks.push(<pre key={blocks.length}>{code.join("\n")}</pre>);
 return <div className={styles.answerBody}>{blocks}</div>;
}
