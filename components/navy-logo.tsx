"use client";
import {useEffect,useState} from "react";
let cached:string|undefined;
let pending:Promise<string>|undefined;
function convert():Promise<string>{
 if(cached)return Promise.resolve(cached);
 if(pending)return pending;
 pending=new Promise<string>((resolve,reject)=>{
  const im=new Image();
  im.onload=()=>{
   try{
    const w=im.naturalWidth,h=im.naturalHeight;
    if(w<100||h<30||w/h<2.4||w/h>3.6)throw Error("Unexpected logo proportions");
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
    ctx.drawImage(im,0,0);
    const frame=ctx.getImageData(0,0,w,h),d=frame.data;
    for(let y=0;y<h;y++){
     const ny=y/h;let left=w,right=-1;
     if(ny>.686&&ny<.83){
      for(let x=Math.floor(w*.38);x<w*.96;x++){
       const i=(y*w+x)*4,r=d[i],g=d[i+1],b=d[i+2];
       if(d[i+3]>100&&Math.max(r,g,b)-Math.min(r,g,b)>55&&Math.min(r,g,b)<125){left=Math.min(left,x);right=Math.max(right,x);}
      }
     }
     for(let x=0;x<w;x++){
      const i=(y*w+x)*4,r=d[i],g=d[i+1],b=d[i+2],a=d[i+3],nx=x/w;
      if(!a)continue;
      const ribbon=ny>.686&&ny<.83&&right-left>w*.25&&x>left+2&&x<right-2;
      const nibWhite=nx>.369&&nx<.382&&ny>.235&&ny<.665 || ((nx-.376)**2+(ny-.42)**2/9<.00012)||((nx-.376)**2+(ny-.665)**2/9<.00012);
      const letterZone=(ny>.275&&ny<.695&&((nx>.18&&nx<.336)||(nx>.409&&nx<.954)||(nx>.13&&nx<.192&&ny<.53)))||(ny>.845&&ny<.925&&nx>.11&&nx<.9);
      const navy=b>r+15&&b>g+5&&g<155&&r<140&&b<215;
      const pale=Math.min(r,g,b)>225&&Math.max(r,g,b)-Math.min(r,g,b)<28;
      if(pale&&!ribbon&&!nibWhite){d[i+3]=0;continue;}
      if(letterZone&&navy&&!ribbon){d[i]=255;d[i+1]=255;d[i+2]=255;d[i+3]=Math.round(a*Math.min(1,(255-r)/175));}
      else if(!ribbon&&!nibWhite&&Math.min(r,g,b)>165){d[i+3]=Math.round(a*Math.max(0,(240-Math.min(r,g,b))/75));}
     }
    }
    ctx.putImageData(frame,0,0);cached=canvas.toDataURL("image/png");resolve(cached);
   }catch(e){reject(e);}
  };
  im.onerror=()=>reject(Error("Logo unavailable"));im.src="/api/brand/logo-source";
 }).catch(e=>{pending=undefined;throw e;});
 return pending;
}
export function NavyLogo({fallback}:{fallback:string|null}){
 const [src,setSrc]=useState<string|undefined>(cached),[failed,setFailed]=useState(false);
 useEffect(()=>{let mounted=true;convert().then(v=>{if(mounted)setSrc(v);}).catch(()=>{if(mounted)setFailed(true);});return()=>{mounted=false;};},[]);
 if(src)return <img className="official-logo navy-generated-logo" src={src} width={940} height={303} alt="Ziprus Creative — Print, Design, Technology, Digital Solutions"/>;
 if(failed&&fallback)return <img className="official-logo navy-generated-logo" src={fallback} width={940} height={303} alt="Ziprus Creative" onError={()=>setFailed(false)}/>;
 return <span className="brand-wordmark navy-generated-logo">ZIPRUS<small>CREATIVE</small></span>;
}
