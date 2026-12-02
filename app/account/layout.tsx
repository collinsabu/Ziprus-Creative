import type {Metadata} from "next";
export const metadata:Metadata={title:"My Account",robots:{index:false,follow:false},referrer:"no-referrer"};
export const dynamic="force-dynamic";
export default function AccountLayout({children}:{children:React.ReactNode}){return <div className="customer-area">{children}</div>;}
