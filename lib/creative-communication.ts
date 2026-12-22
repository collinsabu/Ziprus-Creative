import "server-only";
import {cloudName} from "@/lib/brand-media";
import {getDatabase} from "@/lib/mongodb";
import {currentStaff,staffCollection,type Staff} from "@/lib/cms-auth";
export const channels=[
 {id:"instagram",name:"Instagram",priority:"Launch",purpose:"Visual product and design portfolio",url:"https://www.instagram.com/",method:"Meta publishing API after account authorisation"},
 {id:"facebook",name:"Facebook",priority:"Launch",purpose:"Local and consumer marketing",url:"https://business.facebook.com/",method:"Meta Pages API after account authorisation"},
 {id:"linkedin",name:"LinkedIn",priority:"Launch",purpose:"Corporate and technology sales",url:"https://www.linkedin.com/",method:"Company Page API subject to approved access"},
 {id:"pinterest",name:"Pinterest",priority:"Next",purpose:"Gift, wedding and print discovery",url:"https://business.pinterest.com/",method:"Pinterest API subject to access"},
 {id:"tiktok",name:"TikTok",priority:"Next",purpose:"Short-form demonstrations",url:"https://www.tiktok.com/",method:"Manual or approved scheduling provider; internal direct-post utilities are not eligible"},
 {id:"youtube",name:"YouTube",priority:"Next",purpose:"Tutorials and product showcases",url:"https://studio.youtube.com/",method:"YouTube API after authorisation"},
 {id:"google-business",name:"Google Business Profile",priority:"Manual posting",purpose:"Local discovery, updates and reviews",url:"https://business.google.com/",method:"Prepare posts here; publish in Google until Business Profile API access is approved"}
] as const;
export type Channel=typeof channels[number]["id"];
export type GooglePostAction="LEARN_MORE"|"SHOP"|"ORDER"|"BOOK"|"SIGN_UP"|"CALL"|"NONE";
export type ContentDraft={hannahProposalId?:string;pinterestTrial?:{environment?:"sandbox";attemptId:string;status:"sending"|"accepted"|"uncertain";boardId:string;boardName:string;startedAt:Date;pinId?:string;finishedAt?:Date;httpStatus?:number;providerCode?:number};pinterestBoard?:string;pinterestLink?:string;googleAction?:GooglePostAction;googleActionUrl?:string;_id:string;channel:Channel;title:string;caption:string;plannedDate:string;status:"draft"|"planned"|"published-manually"|"publishing"|"published-api"|"publication-uncertain"|"scheduled";schedule?:{at:Date;expiresAt:Date;by:string;createdAt:Date};providerPostId?:string;publicationStartedAt?:Date;publicationAttemptId?:string;publicationIssue?:string;groupId?:string;artworkUrl?:string;artworkAlt?:string;videoUrl?:string;plannedTime?:string;publishedUrl?:string;publishedAt?:Date;createdAt:Date;updatedAt:Date;updatedBy:string;revision:number};
export function canManageCommunication(s:Staff|null){return !!s&&s.active&&!s.mustChange&&["owner","manager"].includes(s.role);}
export async function communicationStaff(){const s=await currentStaff();return canManageCommunication(s)?s:null;}
export async function contentDrafts(){return (await getDatabase()).collection<ContentDraft>("creative_content_drafts");}

export function safeSocialArtwork(value:string){if(!value)return true;if(value.length>1000||!cloudName())return false;try{const u=new URL(value);return u.origin==="https://res.cloudinary.com"&&!u.username&&!u.password&&!u.port&&u.pathname.startsWith("/"+cloudName()+"/image/upload/")&&u.pathname.includes("/ziprus-creative/")&&!u.search&&!u.hash;}catch{return false;}}

/** Scheduler may act only for a currently authorised staff member who scheduled a saved draft. */
export async function scheduledCommunicationStaff(id:string){const s=await (await staffCollection()).findOne({_id:id,active:true,mustChange:false});return canManageCommunication(s)?s:null;}

/** Only immutable MP4 delivery URLs from the dedicated company social-video folder. */
export function socialVideoId(value:string){if(!value||value.length>500||!cloudName())return null;try{const u=new URL(value),prefix="/"+cloudName()+"/video/upload/";if(u.origin!=="https://res.cloudinary.com"||u.username||u.password||u.search||u.hash||!u.pathname.startsWith(prefix))return null;const path=u.pathname.slice(prefix.length),m=/^v\d+\/(ziprus-creative\/social-video\/[0-9a-f-]{36})\.mp4$/.exec(path);return m?m[1]:null;}catch{return null;}}
