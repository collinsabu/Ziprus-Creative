# LinkedIn company-page integration

## Status (11 December 2026)
Company association and business email verified; Community Management Development Tier access form submitted. API approval and business vetting remain pending. The composer is manual-only; save a draft or planned date, copy text, publish on LinkedIn as the company, and record the published URL. Shared media uploads currently support a single image or a short vertical MP4. No LinkedIn credential is needed for manual planning.

## Next phase after approval
- Check approved scopes in the app Auth tab; use three-legged OAuth with an exact production HTTPS callback, staff authorization, one-time state tied to the session, server-only secret, encrypted token storage and expiry/revocation handling. Do not configure a callback until the actual route is implemented.
- Verify organisation admin rights, request only approved organisation scopes, implement versioned Posts API and separately verified media uploads. Keep feature flags off by default. Distinguish development tests from standard-tier production access.
- Preserve the existing scheduler's claim, expiry and uncertain-publication safeguards; do not reuse Meta-only credentials or feature flags for LinkedIn.
- Use Hannah only for independently supplied marketing drafts and published catalogue information; do not feed API-retrieved LinkedIn data into the AI system without a separate policy review, consent and required agreements. Keep human review before publishing.

Official documentation: https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review and https://learn.microsoft.com/en-us/linkedin/marketing/developer-ai-policy

## Manual smoke test
Open Communication Hub > Social media > LinkedIn. Check approval notice, copy post text, save text/image draft, reject >3,000 characters, save a UK planned date, open saved draft and record a manually published URL. Confirm no automatic LinkedIn publish/schedule action and existing Meta/YouTube flows remain unchanged.
