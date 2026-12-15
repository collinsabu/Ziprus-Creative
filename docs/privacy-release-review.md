# Privacy notice and operational review — 14 December 2026

**Review candidate only. Do not publish or merge until outstanding factual checks are complete.** This records the proposed privacy wording and operational decisions separately from commercial policy approval. It does not authorise customer payment activation.

## Proposed customer-facing wording

### Who we are
Ziprus Creative is operated by Collins Dirisu Abu, a sole trader, at 83 Cowbridge Road East, Cardiff, CF11 9AF, United Kingdom. We are the controller of personal information used to run our business and website. Contact info@zipruscreative.co.uk to ask about your information or exercise your rights.

### Information we collect and where it comes from
We collect information you provide when you enquire, register, request a quotation, place an order, submit artwork, approve a proof, contact us or subscribe to updates. This may include names, business names, contact details, delivery addresses, project requirements, artwork, correspondence, quotation and order histories, preferences and account security information. Account passwords are stored as hashes. We receive technical information from website requests and, if you enable optional analytics, information about website use. We may receive contact details and messages from business contacts, public business sources, referrals and social or email channels when communicating with you; the source and lawful basis must be recorded and any required separate privacy information supplied.

### How and why we use information
- Enquiries, quotations and orders: to respond, prepare agreed work, manage customer accounts, fulfil contracts, communicate about delivery, and administer payments. We rely on steps requested before entering a contract or performance of a contract with you. For representatives of business customers, we rely on our legitimate interests in managing the business relationship.
- Accounting and required records: to meet legal obligations, including tax and accounting requirements.
- Security, fraud prevention, administration, complaints and legal claims: our legitimate interests in protecting customers, operating a secure website, keeping accurate business records and resolving disputes, subject to applicable rights and balancing assessments.
- Newsletter and optional analytics or campaign attribution: consent where required, with a means to withdraw. Marketing to business contacts may rely on legitimate interests only where the applicable electronic marketing rules permit it and after a documented assessment. Operational order and account emails are separate from marketing.
- We need sufficient contact, order and delivery information to fulfil requests and contracts. Without it, we may be unable to provide the requested service. Optional marketing and analytics preferences are not conditions of ordering.

### Payment and service providers
When commercial payments are enabled, Stripe hosts card entry and processes payments. Our commercial checkout records payment references, amounts, status, receipts and relevant refund information, not full card numbers or security codes. We use service providers to host our website and database, deliver account and transactional emails, manage mailboxes and marketing communications, display website media, and provide optional analytics. Where necessary, we share only relevant information with production or delivery partners to fulfil an agreed order, and with professional advisers or authorities for legal, tax or other required purposes. Social platforms process messages and interactions in accordance with their own privacy information. Final recipient/transfer paragraph must be completed from the verified provider inventory below, including applicable safeguards and how to obtain information about them.

### How long we keep information
We keep information only as long as necessary for the purposes above. We assess retention by reference to whether a request, account, project or dispute remains active, our statutory accounting and record-keeping obligations, relevant legal claims and security needs, and whether marketing permission remains valid. Business tax records must normally be retained for at least five years after the 31 January submission deadline for the relevant tax year, and longer where required by law. Account session records are configured to expire after eight hours, or 30 days when you choose to stay signed in. We retain the minimum information needed to respect unsubscribe requests and avoid contacting you again. The internal schedule below is proposed and not yet an operational commitment; do not publish specific periods until their implementation is confirmed.

### Your rights
Depending on the circumstances, you can request access, correction, erasure, restriction or portability of your information, and object to processing. You can object to direct marketing at any time and withdraw consent without affecting earlier lawful processing. Email info@zipruscreative.co.uk. You can also complain to the Information Commissioner's Office at https://ico.org.uk/make-a-complaint/. Where legitimate interests apply, you may object on grounds relating to your circumstances.

### Cookies and preferences
We use necessary storage to operate baskets, sessions and relevant website functionality. Optional Google Analytics and campaign attribution are controlled by the cookie preferences page. We do not intentionally send enquiry form contents, customer contact details or account identifiers to Google Analytics. You may reject or withdraw optional preferences without affecting your ability to enquire or order. Withdrawal stops future consent-based collection; it does not automatically delete previously collected information. The campaign code in browser session storage expires after up to 30 minutes. Aggregate campaign redirect counts are distinct from personal analytics and hosting/security logs. Retain the existing detailed cookie explanations and links when implementing the page.

## Provider verification register

Source inspection confirms integration code, not current contractual settings, geographic processing, or actual live enablement. Record the legal entity, purpose, controller/processor status, DPA, data locations, remote support access, subprocessors, international-transfer mechanism where applicable, retention/deletion controls and evidence date for each relevant service.

| Provider / category | Evidence | Outstanding check |
| --- | --- | --- |
| Vercel hosting | Next.js website deployment workflow | Production deployment region verified via Vercel on 14 December 2026: iad1 (Washington, D.C., USA). Consider dub1 (Dublin) to align with Atlas Ireland; no change authorised yet. Logs, support access, DPA and transfers remain unverified. |
| MongoDB Atlas | lib/mongodb.ts; customer records and artwork in lib/customer-projects.ts | Primary cluster region verified 14 December 2026 via Atlas: AWS EU_WEST_1 (Ireland), Cluster0, free tier, operational. Backups, DPA, deletion, international transfers and support arrangements remain to be checked. |
| Resend | lib/customer-auth.ts; email API | Account processing locations, DPA, email/event retention and suppression |
| Business webmail / SMTP / IMAP | .env.example; lib/creative-mailbox-config.ts | Confirm actual hosting entity, location, backups and mail retention |
| Cloudinary | lib/brand-media.ts | Public media versus personal data uploads, region and DPA |
| Stripe | lib/creative-stripe-live-* | Account-specific roles, privacy notice, transfers, retention |
| Google Analytics | components/google-analytics.tsx; current privacy page | Property retention settings, consent enforcement, data processing terms and transfers |
| Social platforms | Communication Hub integration configuration | Actual live integrations, messages, platform roles, privacy and retention |
| AI services / Hannah | lib/creative-groq-connection.ts and Hannah modules | Determine whether any actual customer or staff personal data goes to external AI; synthetic connection probe alone does not prove this. Confirm minimisation, lawful basis, provider terms and transfers before enabling personal data processing |
| Production and delivery partners | Proposed fulfilment workflow | Confirm actual recipients and access controls before sharing order data |

## Proposed retention schedule — owner/operational review

These are proposed maximum review points, not implemented deletion timers or statutory periods. Exceptions need a recorded reason, e.g. legal hold, open complaint, active account or statutory duty. Review and erase or anonymise when no longer needed.

- Unconverted enquiries: review 12 months after last substantive contact.
- Dormant accounts: review after 24 months of inactivity; assess outstanding obligations and notify before closure where appropriate.
- Completed project artwork and proofs: review 12 months after completion, keeping only what is necessary for agreed support, legal evidence or authorised reorder arrangements.
- Contract, invoice, receipt and payment evidence: retain necessary records for applicable statutory tax requirements and relevant claims; distinguish them from redundant copies, artwork and unrelated communications.
- Newsletter: review continued relevance at 24 months of inactivity where feasible; unsubscribe immediately from marketing and retain minimal suppression evidence while needed.
- Authentication sessions: existing eight-hour/30-day expiry and database TTL; confirm actual deployment.
- Logs, backups, analytics and email-provider events: determine from actual provider settings and business needs, not guessed numbers.
- Staff/customer requests for erasure or access: document request, verify identity proportionately, search relevant stores and processors, and respond within the applicable legal period. Record lawful exceptions, deletion and backups.

## Release acceptance checklist

1. Business telephone confirmed by the owner on 14 December 2026: 07862 772070. Review existing page contact settings for consistency.
2. Complete provider inventory, contracts, transfer assessments/safeguards and accessible privacy wording. Provider region alone is not proof of no international transfers.
3. Approve lawful-basis mapping and legitimate-interest assessments; document indirect marketing contact source and transparency process.
4. Approve retention schedule and implement a review/deletion process, with legal holds and backup considerations. Do not run destructive cleanup automatically without testing.
5. Verify cookie consent in browser; verify account session expiry, marketing withdrawal, access/erasure handling, and restricted proof access.
6. Assess ICO data protection fee requirement, confirm the final notice and obtain qualified review where appropriate.
7. Implement customer page from approved text, retaining accurate existing details; build and review preview before merging. Do not change checkout, Stripe flags or policy registry approval.

## Official references
- https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/what-privacy-information-should-we-provide/
- https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/storage-limitation/
- https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/direct-marketing-guidance/plan-direct-marketing/
- https://www.gov.uk/self-employed-records/how-long-to-keep-your-records

## Provider documentation review — 14 December 2026
- Vercel: default function region change to dub1 submitted and accepted by connector; saved field not exposed for read-back. Production still reports iad1; verify following next authorised deployment. Hobby supports one function region, but commercial use is not permitted; do not open commercial checkout on an ineligible plan. Public DPA: https://vercel.com/legal/dpa.
- MongoDB: public DPA and UK transfer addendum: https://www.mongodb.com/legal/data-processing-agreement ; https://www.mongodb.com/legal/privacy. Verify applicability to actual free Atlas account and backup/support arrangements.
- Stripe: both controller and processor roles depending on activity; public UK DPA, transfer addendum and end-customer notice: https://stripe.com/gb/legal/dpa ; https://stripe.com/gb/legal/dta ; https://stripe.com/gb/privacy. Actual agreement and settings still require account-level review.
- Resend: public GDPR documentation states customer data stored in US; emails and logs retained for 30 days on Free, Pro and Scale while active. Standard DPA applies to all plans, including Free. Do not confuse email log retention with suppression lists or business records. https://resend.com/security/gdpr ; https://resend.com/security ; https://resend.com/legal/dpa. Check applicable transfer safeguards and account agreement.
- Cloudinary: public DPA https://cloudinary.com/gdpr/dpa ; verify actual scope and account terms.
- ICO: UK international transfer guidance https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/international-transfers/a-brief-guide-to-international-transfers/. Public provider agreements do not establish all account-specific compliance.
- ICO fee: sole traders may need to pay unless exempt. Assess actual purposes including customer accounts, communication and marketing. Tier 1 is £52 annually or £47 with direct debit if applicable; no registration or payment authorised. https://ico.org.uk/for-organisations/data-protection-fee/data-protection-fee-self-assessment/.
- Owner constraint: prioritise free tiers where commercial use is permitted; no paid upgrades or new subscription commitments without explicit approval; batch changes to avoid unnecessary deployments. No claim that all legal obligations or payment processing are cost-free.

## Dublin preview verification and commercial workflow review — 14 December 2026
- Vercel preview deployment dpl_QNzHxqbTknWPCDoEKT6zXooxDULx (commit d6d1ef40bc97a387854daa1469ce048c6f655e53) is READY and reports regions ["dub1"]. This verifies deployment placement, not actual database/mail/Stripe runtime operation. Production remains in iad1 until an authorised deployment. No plan upgrade requested.
- ICO registration/exemption status remains unknown; no registration/payment authorised. Keep the draft notice noindex and separate from production.
- Correct sequence: owner-reviewed quotation, exact accepted agreement, durable confirmation, contract-bound job/Finance approval, advance deposit request (if agreed), verified payment, artwork/production, balance request per agreed schedule, verified payment, dispatch/fulfilment, completed-supply invoice and any later credit note as appropriate. An invoice may be issued earlier in a future separately designed workflow; the existing code only issues against completed supply and actual supply date, and currently excludes Stripe-linked issuance.
- Source review: lib/stripe-live-customer-plan.ts computes balance availability immediately once the deposit is paid (or where deposit is zero). lib/creative-stripe-live-reservation.ts and lib/creative-stripe-live-session.ts validate amount and agreement but have no structured due-stage release check. The accepted paymentTerms is free text. Do not equate arithmetic outstanding with an amount presently due or parse arbitrary contract text as authorization. Early voluntary payment policy is not yet settled.
- Recommended next implementation: explicit owner-authorised instalment release bound to contract digest, customer identity, quote revision, finance revision, stage, amount, timing and reason. Default fail closed, preserve exact agreed dates, support zero-deposit/full-payment contracts explicitly, use a shared eligibility check across display, reservation, and provider creation, and handle already-created sessions by verified provider closure/reconciliation rather than pretending they can be revoked locally. Keep existing webhook settlement and receipts independent of new-checkout release. Test races, retries, changed revisions, partial refunds, premature balance, zero/full deposit, hold/cancelled jobs, unauthorised requests, and legacy sandbox compatibility before enabling.
- Existing hard holds: lib/commercial-contract.ts durableConfirmationReady=false; lib/commercial-invoice.ts workflowVerified=false. Do not remove. A cron 200 or provider acceptance is not proof of inbox delivery; validate exact accepted contract email in a controlled test. Current invoice issuance excludes Stripe-linked and refund histories and requires completed job; add separately tested card-linked issuance and manual credit note procedures before representing those as operational.
- Free tier: batch future implementation and test commits; no additional paid product or commercial use of an ineligible Vercel Hobby plan. No real customer payment or production mutation in this review.

## Owner operational approval — 15 December 2026, 12:33 UK time
Owner explicitly approved retaining the previously approved commercial arrangements, adopting the proposed retention review periods and handling customer data requests through info@zipruscreative.co.uk. These are operational decisions, not approval of exact final legal wording, provider safeguards, publication, or payment activation. Do not ask again unless circumstances change.

Review unconverted enquiries after 12 months, dormant accounts after 24 months, completed project artwork/proofs after 12 months and newsletter relevance after 24 months of inactivity where feasible. Honour marketing withdrawals promptly, retain required legal records, and record justified exceptions. Review points are not automatic deletion dates. Route customer data requests to the official mailbox, verify identity proportionately, track requests and applicable deadlines. No deletion automation, provider settings or live flags changed. ICO fee assessment and provider safeguards remain pending.
