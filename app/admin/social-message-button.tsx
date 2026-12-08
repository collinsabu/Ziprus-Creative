"use client";
import {useFormStatus} from "react-dom";
export function SocialMessageButton(){const {pending}=useFormStatus();return <button type="submit" className="action" disabled={pending}>{pending?"Sending…":"Send message"}</button>;}
