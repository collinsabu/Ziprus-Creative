export function FeatureIcon({kind}:{kind:"printer"|"layers"|"code"|"headset"}) {
 const paths={printer:"M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v8H6z M17 11h1",layers:"m12 3 10 5-10 5L2 8z M2 12l10 5 10-5M2 16l10 5 10-5",code:"m8 5-7 7 7 7m8-14 7 7-7 7m-3-16-2 18",headset:"M3 14v-2a9 9 0 0 1 18 0v3M3 12h4v8H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 1-2zm18 0h-4v8h3a2 2 0 0 0 2-2v-4a2 2 0 0 0-1-2zM17 20c0 2-2 3-5 3"};
 return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[kind]}/></svg>;
}
