"use client";
import {useState} from "react";
export function PasswordField({name="password",label="Password",newPassword=false}:{name?:string;label?:string;newPassword?:boolean}){const [show,setShow]=useState(false);return <label>{label}<span className="customer-password"><input type={show?"text":"password"} name={name} autoComplete={newPassword?"new-password":"current-password"} required minLength={12} maxLength={128}/><button type="button" onClick={()=>setShow(v=>!v)} aria-label={show?"Hide password":"Show password"}>{show?"Hide":"Show"}</button></span></label>;}
