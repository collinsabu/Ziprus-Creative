import { getDatabase, DatabaseConfigError } from "@/lib/mongodb";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 const headers={"Cache-Control":"no-store"};
 try{await (await getDatabase()).command({ping:1});return Response.json({status:"ok"},{headers});}
 catch(error){
 const e=error as {name?:string;code?:number|string;cause?:{code?:number|string}};
 const names=["MongoServerError","MongoServerSelectionError","MongoParseError","MongoNetworkError","MongoNetworkTimeoutError","MongoInvalidArgumentError","MongoAPIError","MongoCompatibilityError","MongoRuntimeError","MongoAuthenticationError","DatabaseConfigError"];
 const codes=["ENOTFOUND","ECONNREFUSED","ETIMEOUT","ETIMEDOUT","ECONNRESET","EAI_AGAIN","ENODATA","SERVFAIL"];
 const safeCode=(code:unknown)=>typeof code==="number"||typeof code==="string"&&codes.includes(code)?code:undefined;
 console.error("Database health failure",{name:names.includes(e?.name||"")?e.name:"UnknownError",code:safeCode(e?.code),causeCode:safeCode(e?.cause?.code),configuration:error instanceof DatabaseConfigError?error.reason:undefined,uriConfigured:Boolean(process.env.MONGODB_URI),databaseNameMatches:process.env.MONGODB_DB?.trim()==="ziprus_creative"});
 return Response.json({status:"unavailable"},{status:503,headers});
 }
}
