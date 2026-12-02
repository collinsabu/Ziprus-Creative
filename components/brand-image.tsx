import { mediaUrl } from "@/lib/brand-media";
import { BrandImageClient } from "./brand-image-client";
export function BrandImage({kind,header=false}:{kind:"logo"|"shop"|"solutions";header?:boolean}) {
 return <BrandImageClient kind={kind} cloudUrl={mediaUrl(kind)} darkCloudUrl={kind==="logo"&&header?mediaUrl("logoDark"):null}/>;
}
