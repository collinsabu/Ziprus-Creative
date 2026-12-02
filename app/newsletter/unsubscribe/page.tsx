import type {Metadata} from "next";
import {NewsletterConsentForm} from "@/components/newsletter-consent-form";
export const metadata:Metadata={title:"Unsubscribe from newsletter",robots:{index:false,follow:false},referrer:"no-referrer"};
export default function UnsubscribeNewsletter(){return <div className="newsletter-preference-page"><h1>Unsubscribe from marketing emails</h1><NewsletterConsentForm mode="unsubscribe"/></div>;}
