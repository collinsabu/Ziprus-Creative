import { offersCollection,getCategories } from "@/lib/shop-catalogue";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const ids=[...new Set(new URL(request.url).searchParams.getAll("id"))];
 const headers={"Cache-Control":"no-store"};
 if(ids.length>40||ids.some(id=>id.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)))return Response.json({error:"Invalid basket."},{status:400,headers});
 const categories=await getCategories();
 const rows=await (await offersCollection()).find({_id:{$in:ids},published:true,category:{$in:categories.map(c=>c._id)}}).toArray();
 return Response.json({items:rows.map(o=>({id:o._id,name:o.name,kind:o.kind,pricing:o.pricing,pricePence:o.pricePence,image:o.imageUrl,description:o.description,printTypes:o.printTypes||[],colours:(o.colours||[]).map(v=>v.name),min:o.minQuantity||1,step:o.quantityStep||1}))},{headers});
}
