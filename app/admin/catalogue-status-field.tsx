import {catalogueState,catalogueStateLabels,catalogueStates,type CatalogueAvailability} from "@/lib/catalogue-lifecycle";
export function CatalogueStatusField({item,label="Availability"}:{item?:CatalogueAvailability;label?:string}){
 return <label>{label}<select name="availability" defaultValue={catalogueState(item)}>{catalogueStates.map(s=><option value={s} key={s}>{catalogueStateLabels[s]}</option>)}</select></label>;
}
export function CatalogueQuickStatus({id,item,action}:{id:string;item:CatalogueAvailability;action:(f:FormData)=>Promise<void>}){
 return <form action={action} className="catalogue-row-actions"><input type="hidden" name="id" value={id}/><select aria-label="Change availability" name="availability" defaultValue={catalogueState(item)}>{catalogueStates.map(s=><option value={s} key={s}>{catalogueStateLabels[s]}</option>)}</select><button type="submit" className="action secondary">Update</button></form>;
}
