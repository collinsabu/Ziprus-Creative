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

## OAuth test foundation
The callback is now implemented at `https://zipruscreative.co.uk/api/auth/linkedin/callback`. Add it to the app Auth settings. Set the variables in `.env.example` in Vercel Production; generate a unique 32-byte random key (64 hex characters) locally. Use the numeric ID of the intended Ziprus Creative page, not the application client ID. Verify `r_organization_admin` is granted in Auth and a supported `LinkedIN-Version` (YYYYMM); the example uses 202606. Keep `LINKEDIN_OAUTH_ENABLED=false` until Development Tier approval and scope confirmation. Then redeploy and perform an owner-only connection test. The role finder must confirm APPROVED ADMINISTRATOR access to the exact configured organisation. Tokens are encrypted locally, expire at the provider expiry, and are never returned to the browser. Refresh tokens are not stored; reconnect when expired. Disconnect removes local credentials; revoke the app grant separately in LinkedIn. No LinkedIn publishing, scheduled jobs, analytics retrieval, or AI processing of LinkedIn data has been enabled. Smoke test: disabled gate, unauthorised staff, invalid/expired/replayed state, declined consent, wrong organisation, successful connection, verify, disconnect, expired credential; confirm no automatic publishing.
