import "server-only";
import { MongoClient, type Db } from "mongodb";
export class DatabaseConfigError extends Error {
 constructor(public readonly reason:"missing-uri"|"invalid-database"|"invalid-uri-scheme"|"placeholder-password"){super(reason);this.name="DatabaseConfigError";}
}
const globalMongo = globalThis as typeof globalThis & { ziprusCreativeMongo?: Promise<MongoClient> };
export async function getDatabase(): Promise<Db> {
 const uri = process.env.MONGODB_URI?.trim();
 const name = process.env.MONGODB_DB?.trim();
 if (!uri) throw new DatabaseConfigError("missing-uri");
 if (name !== "ziprus_creative") throw new DatabaseConfigError("invalid-database");
 if (!/^mongodb(?:\+srv)?:\/\//.test(uri)) throw new DatabaseConfigError("invalid-uri-scheme");
 if (/<(?:db_password|password|username)>/i.test(uri)) throw new DatabaseConfigError("placeholder-password");
 if (!globalMongo.ziprusCreativeMongo) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, maxPoolSize: 5 });
  globalMongo.ziprusCreativeMongo = client.connect().catch(async error => { delete globalMongo.ziprusCreativeMongo; await client.close().catch(() => {}); throw error; });
 }
 return (await globalMongo.ziprusCreativeMongo).db(name);
}
