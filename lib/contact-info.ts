import "server-only";
const suppliedPhone="07862772070";
const configuredPhone=process.env.ZIPRUS_CONTACT_PHONE?.trim()||"";
export const contactPhone=/^\+?[0-9 ()-]{7,24}$/.test(configuredPhone)?configuredPhone:suppliedPhone;
const digits=contactPhone.replace(/[ ()-]/g,"");
export const contactTel=digits.startsWith("0")?"+44"+digits.slice(1):digits;
const configuredEmail=process.env.ZIPRUS_CONTACT_EMAIL?.trim()||"";
export const contactEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)?configuredEmail:"";
