import "server-only";
import { MongoClient, type Db } from "mongodb";
const globalMongo = globalThis as typeof globalThis & { ziprusCreativeMongo?: Promise<MongoClient> };
export async function getDatabase(): Promise<Db> {
 const uri = process.env.MONGODB_URI;
 const name = process.env.MONGODB_DB;
 if (!uri || name !== "ziprus_creative") throw new Error("Database configuration missing or invalid");
 if (!globalMongo.ziprusCreativeMongo) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000, maxPoolSize: 5 });
  globalMongo.ziprusCreativeMongo = client.connect().catch(async error => { delete globalMongo.ziprusCreativeMongo; await client.close().catch(() => {}); throw error; });
 }
 return (await globalMongo.ziprusCreativeMongo).db(name);
}
