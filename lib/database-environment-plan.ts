// The live database is never selected by preview or local development.
export type DatabaseEnvironmentError="missing-uri"|"invalid-database"|"invalid-uri-scheme"|"placeholder-password"|"non-production-credential";
export function databaseEnvironmentError(uri:string|undefined,name:string|undefined,environment:string|undefined):DatabaseEnvironmentError|null{
 if(!uri)return "missing-uri";
 const production=environment==="production";
 if(name!==(production?"ziprus_creative":"ziprus_creative_preview"))return "invalid-database";
 if(!/^mongodb(?:\+srv)?:\/\//.test(uri))return "invalid-uri-scheme";
 if(/<(?:db_password|password|username)>/i.test(uri))return "placeholder-password";
 if(!production){
  // Atlas enforces the actual database permission; this catches accidentally reused
  // live credentials before connecting. No password or URI is logged.
  try{
   const parsed=new URL(uri);
   const local=parsed.protocol==="mongodb:"&&["localhost","127.0.0.1","[::1]"].includes(parsed.hostname)&&!parsed.username&&!parsed.password;
   const scoped=parsed.protocol==="mongodb+srv:"&&parsed.username==="ziprus_creative_preview"&&!!parsed.password&&parsed.hostname.endsWith(".mongodb.net");
   if(!local&&!scoped)return "non-production-credential";
  }catch{return "non-production-credential";}
 }
 return null;
}
