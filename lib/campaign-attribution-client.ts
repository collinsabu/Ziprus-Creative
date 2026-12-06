"use client";
import {readCookieChoices} from "@/lib/cookie-preferences";
const key="zc-campaign-attribution-v1";
const valid=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_-]{22}$/.test(v);
export function clearCampaignAttribution(){try{sessionStorage.removeItem(key);}catch{}}
export function captureCampaignAttribution(){try{if(!readCookieChoices()?.marketing){clearCampaignAttribution();return;}const code=new URLSearchParams(window.location.search).get("zc_campaign");if(valid(code))sessionStorage.setItem(key,JSON.stringify({code,expiresAt:Date.now()+30*60*1000}));}catch{}}
export function currentCampaignAttribution(){try{if(!readCookieChoices()?.marketing){clearCampaignAttribution();return undefined;}const row=JSON.parse(sessionStorage.getItem(key)||"null");if(valid(row?.code)&&typeof row.expiresAt==="number"&&row.expiresAt>Date.now())return row.code;clearCampaignAttribution();}catch{}return undefined;}
