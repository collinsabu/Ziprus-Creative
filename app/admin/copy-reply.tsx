"use client";
import {useState} from "react";
export function CopyReply({text}:{text:string}){const [status,setStatus]=useState("");return <div className="email-copy-reply"><button type="button" className="action secondary" disabled={!text} onClick={async()=>{try{await navigator.clipboard.writeText(text);setStatus("Saved reply copied.");}catch{setStatus("Copy the saved reply text manually.");}}}>Copy saved reply</button><small role="status">{status}</small></div>;}
