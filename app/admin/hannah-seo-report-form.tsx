"use client";
import {useActionState} from "react";
import {generateSeoReport} from "./hannah-seo-report-actions";
import {ConnectionCheckButton} from "./connection-check-button";
export function GenerateSeoReport(){const [s,action,pending]=useActionState(generateSeoReport,{message:"",error:false});return <form action={action} className="connection-progress-form"><ConnectionCheckButton label="Generate report now"/><p role="status" aria-live="polite" style={{color:s.error?"#a12626":"#245b91"}}>{pending?"Collecting search and website evidence…":s.message}</p></form>;}
