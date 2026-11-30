import { mediaUrl, type MediaSlot } from "@/lib/brand-media";
import { BrandImageClient } from "./brand-image-client";
export function BrandImage({kind}:{kind:MediaSlot}) {
 return <BrandImageClient kind={kind} cloudUrl={mediaUrl(kind)}/>;
}
