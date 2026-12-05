# Namecheap live email pilot
Owner/manager-only Communication Hub → Customer inbox → Live email. Reuses the existing communicationStaff permission and rechecks it on every server action. Only info@zipruscreative.co.uk is allowed; the fixed verified hostname and TLS port match the supplied cPanel settings. No arbitrary host or user input. Secrets remain in Vercel Production.
 
Stage 1 intentionally reads only INBOX envelopes, flags and internal dates using EXAMINE/read-only; latest 30 headers, manual explicit refresh, no persisted content, no message bodies, attachments, auto-refresh, CRM creation, AI access or sending. SMTP settings are reserved for a future phase, not tested by this pilot. Bounded connection/idle deadlines and existing staff throttle (8 attempts per 15-minute bucket per mailbox, also per staff) protect against repeated failed connections. Errors are generic; raw provider diagnostics are never returned or logged. Close each connection before returning.

## Acceptance checks (after approved deployment)
1. Run npm install and npm run build (including TypeScript). No lockfile currently exists in repository; package version pinned.
2. Confirm anonymous and non-management staff cannot load mailbox data, including direct server action attempts. Confirm owner/manager can access the tab.
3. Verify configuration present with all required IMAP variables; missing/wrong host, port or user fails closed. Check logs do not contain mailbox secrets or private subjects.
4. Load inbox; compare count and newest subjects with cPanel. An empty inbox is a valid success. Confirm unread status unchanged in webmail.
5. Test invalid credentials, TLS failure and timeouts in a safe test environment; never deliberately lock the production mailbox. Check repeated requests are limited.
6. Confirm customer account and newsletter workflows still work.
7. Only after acceptance: scoped message-body retrieval with safe plain text and size limits; then explicit send/reply actions with recipient confirmation, idempotency and audit, then additional mailboxes and optional scheduled sync. No deployment or provider connection test has occurred in the draft.

## Stage 2/3 draft
Read individual messages by UID and UIDVALIDITY, recheck permissions, cap raw source at 2 MiB, return only plain text (24k characters) and up to 25 attachment names/sizes. HTML-only messages, large emails, and actual attachment files remain in webmail. No remote content or rendering. Separate private review draft, single literal recipient, 30-minute validity, actor-bound atomic state claim, explicit confirmation, rate limit, fixed SMTP host/TLS, audit state. SMTP disabled unless CREATIVE_SMTP_SEND_ENABLED=true. A send timeout is uncertain, never automatically retried; acceptance is not delivery. No RFC reply threading or Sent folder copy yet. Draft records contain message content until sent or manually cleaned; expiry blocks sending, not retention. Add retention cleanup before enablement. Test build and connection before enabling sending. No credentials committed or actual messages sent.
