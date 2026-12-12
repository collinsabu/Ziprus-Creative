export const memoryKinds=["objective","decision","priority","policy","brand","strategy","reference"] as const;
export type MemoryKind=typeof memoryKinds[number];
export const memoryLabels:Record<MemoryKind,string>={objective:"Business objective",decision:"Management decision",priority:"Current priority",policy:"Operating policy",brand:"Brand guidance",strategy:"Marketing strategy",reference:"Business reference"};
export type MemoryPreview={id:string;revision:number;title:string;body:string;kind:MemoryKind;updated:string};
export const memoryId=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
export const memoryKind=(v:unknown):v is MemoryKind=>memoryKinds.some(k=>k===v);
export const memorySensitive=(s:string)=>/\b[^\s@]+@[^\s@]+\.[^\s@]+\b|(?:\+?\d[\d ().-]{8,}\d)|\b(?:api[_ -]?key|password|bearer token|secret key|access token)\s*[:=]/i.test(s);
