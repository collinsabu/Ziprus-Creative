"use client";
import {useFormStatus} from "react-dom";
export function CommentReplyButton(){const {pending}=useFormStatus();return <button type="submit" className="action" disabled={pending}>{pending?"Sending reply…":"Send public reply"}</button>;}
