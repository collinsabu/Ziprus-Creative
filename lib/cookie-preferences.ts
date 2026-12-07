export type CookieChoices={analytics:boolean;marketing:boolean;preferences:boolean};
export const defaultChoices:CookieChoices={analytics:false,marketing:false,preferences:false};
const key="zc-cookie-choices-v1";
const campaignConsentVersion=1;
const analyticsConsentVersion=1;
export function hasAnalyticsChoice(){try{const saved=JSON.parse(localStorage.getItem(key)||"null");return !!saved&&saved.analyticsConsentVersion===analyticsConsentVersion&&typeof saved.choices?.analytics==="boolean"&&typeof saved.expiresAt==="number"&&saved.expiresAt>Date.now();}catch{return false;}}
export function readCookieChoices():CookieChoices|null{try{const saved=JSON.parse(localStorage.getItem(key)||"null");if(!saved||typeof saved.expiresAt!=="number"||saved.expiresAt<=Date.now())return null;const c=saved.choices;if(!c||["analytics","marketing","preferences"].some(k=>typeof c[k]!=="boolean"))return null;return {analytics:c.analytics&&saved.analyticsConsentVersion===analyticsConsentVersion,marketing:c.marketing&&saved.campaignConsentVersion===campaignConsentVersion,preferences:c.preferences};}catch{return null;}}
export function saveCookieChoices(choices:CookieChoices){localStorage.setItem(key,JSON.stringify({choices,campaignConsentVersion,analyticsConsentVersion,savedAt:Date.now(),expiresAt:Date.now()+180*86400000}));window.dispatchEvent(new CustomEvent("zc-cookie-choices-changed",{detail:choices}));}
