import "server-only";
import {parseDocument} from "htmlparser2";
type Node=ReturnType<typeof parseDocument>["children"][number];
export type MailHtml={blocked:string;withImages:string;imageCount:number};
const htmlEntities:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>htmlEntities[c]||c);
const tags=new Set("table tbody thead tfoot tr td th caption colgroup col div span p br hr h1 h2 h3 h4 h5 h6 strong b em i u s strike small big sub sup blockquote pre code ul ol li dl dt dd center font".split(" "));
const drop=new Set("head script style iframe frame frameset object embed svg math form input button select textarea video audio canvas template noscript link meta base title xml".split(" "));
const voidTags=new Set(["br","hr","col"]);
const styles=new Set("color background background-color border border-color border-width border-style border-top border-bottom border-left border-right border-radius border-collapse border-spacing padding padding-top padding-bottom padding-left padding-right margin margin-top margin-bottom margin-left margin-right width max-width min-width height max-height min-height font-family font-size font-weight font-style line-height letter-spacing text-align text-decoration vertical-align white-space overflow-wrap word-break display overflow table-layout list-style-type".split(" "));
function safeStyle(raw:string){
 return raw.slice(0,4000).split(";").flatMap(d=>{
 const i=d.indexOf(":");if(i<1)return [];
 const key=d.slice(0,i).trim().toLowerCase(),value=d.slice(i+1).trim();
 // No CSS escapes, functions, URLs, variables, positioning, imports or custom properties.
 if(!styles.has(key)||!value||value.length>180||!/^[a-zA-Z0-9#.,% \t'"-]+$/.test(value))return [];
 return [key+":"+value];
 }).join(";");
}
function httpsImage(raw:string){
 if(raw.length>2000||/[\u0000-\u0020\u007f]/.test(raw))return null;
 try{const u=new URL(raw);const h=u.hostname.toLowerCase();
 if(u.protocol!=="https:"||u.username||u.password||u.port||!/[a-z]/.test(h)||!h.includes(".")||h.endsWith(".local")||h.endsWith(".internal")||h.endsWith(".localhost")||h.endsWith(".test")||h.endsWith(".home")||h.endsWith(".lan")||h.endsWith(".")||h.includes(":"))return null;
 return u.href;
 }catch{return null;}
}
function attrs(a:Record<string,string>){
 const out:string[]=[];
 for(const k of ["width","height","cellpadding","cellspacing","border","colspan","rowspan","size"]){
 const v=a[k];if(v&&/^\d{1,4}%?$/.test(v)){const n=Number.parseInt(v,10),cap=k==="rowspan"||k==="colspan"?100:v.endsWith("%")?100:2400;if(n<=cap)out.push(k+'="'+escape(v)+'"');}
 }
 for(const k of ["align","valign","dir"]){const v=a[k];if(v&&/^(left|right|center|justify|top|middle|bottom|baseline|ltr|rtl|auto)$/i.test(v))out.push(k+'="'+escape(v)+'"');}
 for(const k of ["bgcolor","color"]){const v=a[k];if(v&&/^(#[0-9a-f]{3,8}|[a-z]{1,20})$/i.test(v))out.push(k+'="'+escape(v)+'"');}
 if(a.role==="presentation")out.push('role="presentation"');
 const style=safeStyle(a.style||"");if(style)out.push('style="'+escape(style)+'"');
 return out.length?" "+out.join(" "):"";
}
export function sanitiseMailboxHtml(raw:string):MailHtml|null{
 // Bound parse and serialisation work. Fail closed rather than cutting a tag or rendering raw HTML.
 if(!raw.trim()||raw.length>160000)return null;
 try{
 const root=parseDocument(raw),blocked:string[]=[],withImages:string[]=[];let count=0,visited=0;
 function emit(a:string,b=a){blocked.push(a);withImages.push(b);}
 function visit(n:Node,depth:number){
 if(++visited>8000||depth>60)throw Error("HTML preview limit");
 if(n.type==="text"){emit(escape(n.data));return;}
 if(n.type!=="tag")return;
 const tag=n.name.toLowerCase(),a=n.attribs;
 if(drop.has(tag))return;
 if(tag==="img"){
 const url=httpsImage(a.src||""),alt=(a.alt||"").slice(0,300);
 if(!url){emit('<span class="mail-image-placeholder">'+escape(alt||"Image unavailable")+'</span>');return;}
 count++;if(count>40){emit('<span class="mail-image-placeholder">Additional image omitted</span>');return;}
 emit('<span class="mail-image-placeholder">'+escape(alt||"Remote image blocked")+'</span>','<img'+attrs(a)+' src="'+escape(url)+'" alt="'+escape(alt)+'" referrerpolicy="no-referrer" loading="lazy">');return;
 }
 // Links are inert by design. Open the original in webmail to follow them.
 const name=tag==="a"?"span":tag==="body"?"div":tags.has(tag)?tag:null;
 if(name)emit("<"+name+attrs(a)+">");
 if(!name||!voidTags.has(name)){for(const c of n.children)visit(c,depth+1);if(name)emit("</"+name+">");}
 }
 for(const n of root.children)visit(n,0);
 const a=blocked.join(""),b=withImages.join("");
 if(!a.trim()||a.length>240000||b.length>240000)return null;
 return {blocked:a,withImages:b,imageCount:Math.min(count,40)};
 }catch{return null;}
}
