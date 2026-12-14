// The existing published flag remains authoritative for public visibility.
export const catalogueStates=["draft","available","unavailable","archived"] as const;
export type CatalogueState=typeof catalogueStates[number];
export type CatalogueAvailability={published:boolean;availability?:CatalogueState};
export function catalogueState(item?:CatalogueAvailability):CatalogueState{
 return item?.published===true?"available":item?.availability==="archived"?"archived":item?.availability==="unavailable"?"unavailable":"draft";
}
export function availabilityFields(state:unknown):{availability:CatalogueState;published:boolean}|null{
 if(typeof state!=="string"||!catalogueStates.some(s=>s===state))return null;
 return {availability:state as CatalogueState,published:state==="available"};
}
export const catalogueStateLabels:Record<CatalogueState,string>={draft:"Draft",available:"Available",unavailable:"Temporarily unavailable",archived:"Archived"};
export function validCatalogueSlug(value:unknown):value is string{return typeof value==="string"&&value.length>0&&value.length<=80&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);}
export function validServiceSlug(value:unknown):value is string{return validCatalogueSlug(value)&&!["enquire","packages","new-service"].includes(value);}
