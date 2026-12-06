"use client";
import {useToast} from "@/app/admin/admin-toasts";
import {useState} from "react";
export function CopyReply({text}:{text:string}){const toast=useToast();const [status,setStatus]=useState("");return <div className="email-copy-reply"><button type="button" className="action secondary" disabled={!text} onClick={async()=>{try{await navigator.clipboard.writeText(text);setStatus("Saved reply copied.");toast({kind:"success",title:"Reply copied"});}catch{setStatus("Copy the saved reply text manually.");toast({kind:"warning",title:"Copy unavailable"});}}}>Copy saved reply</button><small role="status">{status}</small></div>;}
