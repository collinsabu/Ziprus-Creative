"use client";
import {useEffect} from "react";
import {usePathname} from "next/navigation";
import {captureCampaignAttribution} from "@/lib/campaign-attribution-client";
export function CampaignAttributionCapture(){const path=usePathname();useEffect(()=>{captureCampaignAttribution();const change=()=>captureCampaignAttribution();window.addEventListener("zc-cookie-choices-changed",change);return()=>window.removeEventListener("zc-cookie-choices-changed",change);},[path]);return null;}
