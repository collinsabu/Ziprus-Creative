"use client";
import {useMemo} from "react";
import {useToast} from "./admin-toasts";
// QR Model 2, version 4-L, byte mode, one RS block, mask 0.
// Branded URLs have a fixed length well below the 78-byte capacity.
function qrMatrix(text:string):number[][]{
 const bytes=new TextEncoder().encode(text);if(bytes.length>78)throw Error("QR URL too long");
 const bits:number[]=[];const put=(v:number,n:number)=>{for(let i=n-1;i>=0;i--)bits.push((v>>>i)&1);};put(4,4);put(bytes.length,8);for(const b of bytes)put(b,8);put(0,Math.min(4,640-bits.length));while(bits.length%8)bits.push(0);
 const data:number[]=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((v,b)=>(v<<1)|b,0));for(let i=0;data.length<80;i++)data.push(i%2?17:236);
 const mul=(a:number,b:number)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((b>>>i)&1)*a;}return z;};
 const g=Array<number>(20).fill(0);g[19]=1;let root=1;for(let i=0;i<20;i++){for(let j=0;j<20;j++){g[j]=mul(g[j],root);if(j<19)g[j]^=g[j+1];}root=mul(root,2);}
 const ecc=Array<number>(20).fill(0);for(const b of data){const factor=b^ecc.shift()!;ecc.push(0);for(let i=0;i<20;i++)ecc[i]^=mul(g[i],factor);}
 const stream=[...data,...ecc].flatMap(v=>Array.from({length:8},(_,i)=>(v>>>(7-i))&1));const n=33,m=Array.from({length:n},()=>Array<number>(n).fill(-1));const set=(x:number,y:number,b:boolean|number)=>{if(x>=0&&x<n&&y>=0&&y<n)m[y][x]=b?1:0;};
 for(const [cx,cy] of [[3,3],[29,3],[3,29]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4);}
 for(let i=8;i<n-8;i++){set(i,6,i%2===0);set(6,i,i%2===0);}
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(26+dx,26+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 const fmt=0x77c4,bit=(i:number)=>(fmt>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(n-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,n-15+i,bit(i));set(8,n-8,1);
 let k=0,up=true;for(let x=n-1;x>=1;x-=2){if(x===6)x--;for(let i=0;i<n;i++){const y=up?n-1-i:i;for(let dx=0;dx<2;dx++){const xx=x-dx;if(m[y][xx]!==-1)continue;set(xx,y,(stream[k++]||0)^((xx+y)%2===0?1:0));}}up=!up;}
 return m;
}
export function CampaignQr({url,name}:{url:string;name:string}){
 const toast=useToast();
 const path=useMemo(()=>qrMatrix(url).flatMap((row,y)=>row.map((b,x)=>b?"M"+(x+4)+" "+(y+4)+"h1v1h-1z":"")).join(""),[url]);
 function download(){try{const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 41 41" width="820" height="820" shape-rendering="crispEdges"><rect width="41" height="41" fill="white"/><path fill="black" d="'+path+'"/></svg>';const blob=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));const a=document.createElement("a");a.href=blob;a.download=(name.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,70)||"campaign")+"-qr.svg";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(blob),1000);toast({kind:"success",title:"QR code prepared"});}catch{toast({kind:"error",title:"QR download unavailable"});}}
 return <div className="link-qr-card"><strong>Campaign QR code</strong><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 41 41" shapeRendering="crispEdges" role="img" aria-label="QR code for the branded campaign link"><rect width="41" height="41" fill="white"/><path fill="black" d={path}/></svg><p>Scan-test at the final printed size before ordering.</p><button type="button" className="action secondary" onClick={download}>Download QR (SVG)</button></div>;
}
