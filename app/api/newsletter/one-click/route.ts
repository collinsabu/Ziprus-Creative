import {unsubscribeNewsletter} from "@/lib/newsletter-consent";
import {handleOneClick,oneClickGet} from "@/lib/marketing-one-click-handler";
export const runtime="nodejs";
export async function POST(req:Request){return handleOneClick(req,unsubscribeNewsletter);}
export function GET(){return oneClickGet();}
