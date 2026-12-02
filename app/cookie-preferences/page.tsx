import {CarePage} from "@/components/customer-care";
import {CookieChoicesPanel} from "@/components/cookie-choices";
export const metadata={title:"Cookie Preferences",description:"Manage optional cookie preferences for Ziprus Creative."};
export default function Cookies(){return <CarePage title="Cookie Preferences" subtitle="Choose which optional cookies you allow."><CookieChoicesPanel/></CarePage>}
