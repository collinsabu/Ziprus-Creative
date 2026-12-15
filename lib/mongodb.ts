import "server-only";
import { MongoClient, type Db } from "mongodb";
import {databaseEnvironmentError,type DatabaseEnvironmentError} from "@/lib/database-environment-plan";
export class DatabaseConfigError extends Error {
 constructor(public readonly reason:DatabaseEnvironmentError){super(reason);this.name="DatabaseConfigError";}
}
const globalMongo = globalThis as typeof globalThis & { ziprusCreativeMongo?: Promise<MongoClient> };
export async function getDatabase(): Promise<Db> {
 const uri = process.env.MONGODB_URI?.trim();
 const name = process.env.MONGODB_DB?.trim();
 const reason=databaseEnvironmentError(uri,name,process.env.VERCEL_ENV);
 if(reason)throw new DatabaseConfigError(reason);
 if(!uri||!name)throw new DatabaseConfigError("invalid-database");
 if (!globalMongo.ziprusCreativeMongo) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, maxPoolSize: 5 });
  globalMongo.ziprusCreativeMongo = client.connect().catch(async error => { delete globalMongo.ziprusCreativeMongo; await client.close().catch(() => {}); throw error; });
 }
 return (await globalMongo.ziprusCreativeMongo).db(name);
}
