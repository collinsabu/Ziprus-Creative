import { mediaUrl, type MediaSlot } from "@/lib/brand-media";
import { BrandImageClient } from "./brand-image-client";
export function BrandImage({kind,header=false}:{kind:Exclude<MediaSlot,"idea"|"logoDark"|"confirmation"|"contact"|"footerLogo">;header?:boolean}) {
 return <BrandImageClient kind={kind} cloudUrl={mediaUrl(kind)} darkCloudUrl={kind==="logo"&&header?mediaUrl("logoDark"):null}/>;
}
