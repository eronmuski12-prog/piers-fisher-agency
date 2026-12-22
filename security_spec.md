# Piers Fisher Agency — Security Specification

## 1. Core Data Invariants
1. **Admin Authority**: Administrative access is granted only to a signed-in user whose UID has an active document at `/admins/{request.auth.uid}` (`active == true`). Owners (`role == "owner"`) manage the team, permanent deletes, and CSV exports; members (`role == "member"`) manage records without permanent deletes or team management. Never grant privileges to "any signed-in user" or to a hardcoded email.
2. **PII Isolation**: `/applications/{applicationId}`, `/messages/{messageId}`, and `/resumeUploads/{uploadId}` store emails, phone numbers, compliance answers, and notes. Public users may only `create` valid submissions with `status == 'New'` (applications) and `read == false`. `get`, `list`, `update`, and `delete` are strictly active-admin-only (with permanent deletes restricted to owners).
3. **Public Catalog Read Integrity**: `/jobs/{jobId}`, `/placements/{placementId}`, `/reviews/{reviewId}`, `/siteImages/{imageId}`, and `/siteContent/{docId}` are readable by the public, and writable only by active admins using strict schema validators.
4. **Temporal Integrity & Immutability**: Server timestamps (`request.time`) are mandatory for `createdAt` on creation and `updatedAt` on mutation. `createdAt` cannot be modified after creation.
5. **Path Hardening & Key Strictness**: Single-document operations validate `isValidId(id)`. Every `create` enforces `hasAll` + `hasOnly`. Every `update` wraps `isValid[Entity](incoming())` and checks `diff(existing()).affectedKeys().hasOnly(...)`.
6. **Honeypot Protection**: Public `applications`, `messages`, and `resumeUploads` creates reject any non-empty `website` field.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Inactive or Removed Team Member**: Signed-in user whose `/admins/{uid}` document is missing or has `active: false` attempting `GET /applications/abc`.
2. **Unauthenticated PII Read**: Unauthenticated client attempting `LIST /applications` or `GET /messages/msg1`.
3. **Self-Assigned Admin Doc**: Signed-in non-admin attempting `CREATE /admins/{uid}` with `{ role: "admin" }`.
4. **Application Status Skip**: Public applicant creating `/applications/app1` with `status: "Placed"` or `read: true`.
5. **Shadow Field Injection**: Public applicant creating `/applications/app2` with extra field `isVerified: true` or `adminNotes: "hire immediately"`.
6. **Honeypot Bot Submission**: Public message create on `/messages/m1` with `website: "https://spam.example"`.
7. **Client Timestamp Forgery**: Public application create with `createdAt: 1700000000000` instead of `request.time`.
8. **Invalid Document ID Poisoning**: Creating `/jobs/invalid$id!with*spaces` or a 200-char ID.
9. **Oversized Payload DoS**: Creating `/messages/m2` with a 10,000-character `body` string.
10. **Non-Admin Job Tampering**: Verified non-admin user attempting `UPDATE /jobs/pf-101` with `{ salaryMax: 9999999 }`.
11. **Value Poisoning on Update**: Admin or attacker setting `jobs/pf-101` field `status: 12345` or `salaryLabel` to a boolean.
12. **Immortal Field Mutation**: Attempting to alter `createdAt` on an existing `/jobs/pf-101` or `/applications/app1` document during update.
