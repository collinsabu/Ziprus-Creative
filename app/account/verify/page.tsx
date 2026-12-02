import Link from "next/link";
import {AuthCard} from "@/components/customer-auth-card";
import {PasswordField} from "@/components/password-field";
import {validToken} from "@/lib/customer-auth";
import {verifyAccount} from "../actions";
export default async function Verify({searchParams}:{searchParams:Promise<{token?:string}>}){const t=(await searchParams).token;return <AuthCard title="Verify Your Email" description="Enter the password you chose when registering to confirm your account." message={typeof t==="string"&&validToken(t)?undefined:"invalid-link"}>{typeof t==="string"&&validToken(t)?<form action={verifyAccount} className="customer-form"><input name="token" type="hidden" value={t}/><PasswordField/><button className="customer-primary">Verify Account</button></form>:<Link className="customer-outline" href="/account/register">Register again</Link>}</AuthCard>;}
