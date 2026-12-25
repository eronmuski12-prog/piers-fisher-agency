# Piers Fisher Agency

Production multi-page website for **Piers Fisher Agency**, an independent US executive search and recruitment firm.

## Stack

- Vanilla TypeScript (`strict: true`), semantic HTML5, and modular CSS custom properties
- Vite true multi-page build (no SPA framework, no client-side router, no UI/animation libraries)
- Dependencies: `vite` and `typescript` (`devDependencies` only)

## Pages

- `index.html` — Hero slideshow, image-led services bento grid, parallax band, animated counters, testimonial carousel, client marquee, showcase strip, and full-width image CTA
- `about.html` — Team hero, Piers Fisher founder story, values cards, history timeline, and senior leadership team
- `services.html` — Alternating full-width service blocks and interactive 5-step process stepper
- `jobs.html` — Typed job catalog defaulting to US roles with search, filters, URL query string sync, sort, skeleton loader, load more, and application modal (international roles reachable via Location filter)
- `employers.html` — Benefits grid, engagement models, and validated hiring request form
- `candidates.html` — Career advice cards, interview tips accordion, and drag-and-drop CV upload with validation
- `gallery.html` — Masonry photography gallery with category filters and keyboard/swipe lightbox
- `blog.html` & `blog-post.html` — Category-filtered editorial insights rendered dynamically via `?slug=`
- `contact.html` — Split headquarters layout, validated inquiry form (with subject dropdown & draft auto-save), embedded Park Avenue map, and FAQ accordion
- `reviews.html` — Masonry reviews wall with aggregate rating breakdown, filters, search, pagination, and device-only reviewer photo uploads
- `privacy.html` — Data governance and candidate privacy notice linked from all public forms and footer
- `admin.html` — Hidden-trigger (`noindex, nofollow`) Partner Console for jobs, applications, messages, placements, device-uploaded images, reviews, team management (owner only), activity log, live site content, and CSV exports (owner only)

## Commands

```bash
npm run dev                                        # Start Vite dev server on port 3000
npm run build                                      # Run strict tsc --noEmit and build all pages
npm run preview                                    # Preview production build
npm run grant-admin -- email "Full Name" owner     # Grant owner/member access via service account
npm run revoke-admin -- email                      # Revoke access (sets active: false)
```

## SETUP

The public site gracefully falls back to bundled defaults until Firebase credentials are configured. Follow these steps to enable live Auth, Cloud Firestore, Firebase Storage, and Team Management Cloud Functions:

### 1. Create a Firebase Project
1. Open the [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Complete the setup wizard (Google Analytics is optional).

### 2. Configure Authentication (Email/Password Only)
1. Go to **Build → Authentication → Sign-in method**.
2. Enable **Email/Password** and click **Save**.
3. **Disable the Google sign-in provider** (and any other social providers). The Partner Console uses strictly email and password authentication.

### 3. Create Cloud Firestore & Firebase Storage
1. Go to **Build → Firestore Database → Create database**, choose **Start in production mode**, and pick your preferred US region.
2. Go to **Build → Storage → Get started**.
   > **Note (Blaze Plan):** Firebase Storage and callable Cloud Functions in `/functions` require upgrading the project to the **Blaze (pay-as-you-go)** plan, which still includes a generous free usage tier before any charges apply. Configure a billing budget alert in Google Cloud if desired.

### 4. Copy Web App Config into `.env`
1. Go to **Project Settings (gear icon) → General → Your apps → Web (`</>`)** and register a web app.
2. Copy `.env.example` to `.env` (`.env` is gitignored — never commit secrets):
   ```bash
   cp .env.example .env
   ```
3. Fill in all values in `.env`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`

### 5. Deploy Security Rules & Cloud Functions
Install Cloud Functions dependencies inside `/functions`, build, and deploy:
```bash
npm install -g firebase-tools
firebase login
npm --prefix functions install
npm --prefix functions run build
firebase deploy --only firestore:rules,storage,functions
```
The callable Cloud Functions (`adminCreateTeamMember`, `adminSetTeamMemberRole`, `adminSetTeamMemberActive`, `adminRemoveTeamMember`) verify the caller is an active `owner` in `/admins/{uid}`, update Auth custom claims `{ role, active }`, revoke refresh tokens on deactivation/removal, and write audit records to `/auditLog`.

### 6. Give Someone Admin Access
Use the local CLI script `scripts/grant-admin.mjs` from your computer (it is never bundled into the website):

1. Open **Firebase Console → Project settings → Service accounts**.
2. Click **Generate new private key** and download the JSON file.
3. **Save the key file outside this project folder.**
   > **Warning:** Never share, email, upload, or commit this private key to Git. It grants full administrative access to your Firebase project. (`serviceAccountKey*.json`, `.env`, and `scripts/*.key` are already listed in `.gitignore` as an extra safeguard.)
4. Install `firebase-admin` inside `/functions` if you haven't already:
   ```bash
   npm --prefix functions install
   ```
5. Point `GOOGLE_APPLICATION_CREDENTIALS` to the saved key file:
   - **macOS / Linux:**
     ```bash
     export GOOGLE_APPLICATION_CREDENTIALS="/absolute/path/outside/repo/serviceAccountKey.json"
     ```
   - **Windows (PowerShell):**
     ```powershell
     $env:GOOGLE_APPLICATION_CREDENTIALS="C:\absolute\path\outside\repo\serviceAccountKey.json"
     ```
6. Grant access (creates the Firebase Auth user with a one-time generated temporary password if they do not exist yet, sets custom claims `{ role, active: true }`, and writes `admins/{uid}` with `active: true` and `createdBy: "script"`):
   ```bash
   npm run grant-admin -- email@example.com "Full Name" owner
   npm run grant-admin -- teammate@example.com "Teammate Name" member
   ```
7. Revoke access (sets `active: false` on `admins/{uid}`, updates custom claims, and revokes refresh tokens):
   ```bash
   npm run revoke-admin -- teammate@example.com
   ```

Once the first owner is signed in, they can also add, update, deactivate, or remove team members directly from the **Team** tab inside the Partner Console (powered by the deployed Cloud Functions).

### 7. Replace Built-In Fallback Images (Optional)
Default stock fallback imagery lives in `src/data/images.ts` so the site renders even before Firebase uploads are added. To replace those built-in defaults locally without external URLs, place approved image files in `/public/images/` and update the URL entries in `src/data/images.ts` to point to `/images/<filename>`. All images uploaded through the Partner Console are stored in Firebase Storage (device uploads only — JPG, PNG, or WebP, max 5 MB, automatically resized to max 2000 px, compressed, and stripped of EXIF metadata).

### 8. Access the Hidden Partner Console
- **Desktop:** Double-click the `©` symbol in the footer.
- **Mobile:** Triple-tap the `©` symbol in the footer.
- No public "Admin" link appears anywhere on the site, `admin.html` carries `<meta name="robots" content="noindex, nofollow">`, non-admin or deactivated users are signed out and shown their email and UID with a **Copy** button, and sessions auto-sign out after 30 minutes of inactivity.
- `admin.html` is excluded from `public/sitemap.xml`.
- Public pages intentionally contain no email addresses or phone numbers; all inquiries flow through `/contact`, and applications (with optional resume attachment) flow through `/jobs` and `/candidates`.

### 9. Affiliate Recruiter Portal (`/affiliates`, `/affiliates/login`, `/affiliates/dashboard`)
- **Public landing & application page (`/affiliates`):** Indexable and listed in `public/sitemap.xml`. Applicants submit to `affiliateApplications` (public create-only rules, honeypot, rate limit, local draft autosave, optional device-only PDF/DOC/DOCX upload max 5 MB).
- **Invitation-only login (`/affiliates/login`) & dashboard (`/affiliates/dashboard`):** Marked `noindex, nofollow`, excluded from `public/sitemap.xml`, and disallowed in `public/robots.txt`. There is **no** public sign-up, registration link, or Google sign-in.
- **Role separation:** Agency admins live in `/admins/{uid}`; approved affiliates live in `/affiliates/{uid}` with custom claims `{ affiliate: true, affiliateActive: true }`. Affiliates cannot access the admin console or other affiliates' referrals, commissions, or messages.
- **Affiliate Cloud Functions:** `adminCreateAffiliate`, `adminUpdateAffiliateStatus`, `adminUpdateAffiliateTier`, and `adminRemoveAffiliate` (owner-only, in `/functions/src/index.ts`).
- **Disable public account creation (recommended):** In **Firebase Console → Authentication → Settings → User actions** (or Google Cloud Identity Platform settings), turn off **Enable create (sign-up)** so accounts can only be provisioned by owners via the Partner Console Cloud Functions.
- **Deals defaults:** Initial commission deal percentages are **EXAMPLE** values with **Show deals publicly** turned **OFF** until finalized in **Admin → Affiliates → Deals & terms**.
- **No bank/card data:** Payout arrangements happen outside the portal; bank account and card numbers are never collected or stored.
- **Complete login separation:** `/affiliates/login` strictly checks `affiliates/{uid}` (`status == "active"`) and ONLY ever opens `/affiliates/dashboard`. Any non-affiliate (including agency admins) is signed out with `"This is the affiliate login. This account is not an affiliate account."` The hidden `©` double-click login strictly checks `admins/{uid}` (`active == true`) and ONLY ever opens `/admin`; non-admins (including affiliates) are signed out with `"Access denied."`

#### Security Rules Test Matrix (`firestore.rules` & `storage.rules`)
Run static & policy assertions with:
```bash
npx tsx --test src/utils/affiliates.test.ts
```

| Resource | Signed-out | Active Affiliate | Admin Member | Owner |
| --- | --- | --- | --- | --- |
| `admins` (list) | DENY | DENY | DENY | ALLOW |
| `admins/{otherUid}` (get) | DENY | DENY | DENY | ALLOW |
| `admins/{ownUid}` (get) | DENY | Own doc does not exist (returns null; cannot read others) | ALLOW (self) | ALLOW |
| `applications` (read/list) | DENY | DENY | ALLOW | ALLOW |
| `jobsPrivate` (read/list) | DENY | DENY | ALLOW | ALLOW |
| `jobs` (draft / archived) | DENY | DENY | ALLOW | ALLOW |
| `jobs` (open / filled) | ALLOW | ALLOW | ALLOW | ALLOW |
| `messages` / `auditLog` / `reviewContacts` | DENY | DENY | ALLOW | ALLOW |
| `reviews` (pending) | DENY | DENY | ALLOW | ALLOW |
| `siteContent` (write / admin settings) | DENY | DENY | ALLOW | ALLOW |
| `affiliates` (list) | DENY | DENY | ALLOW | ALLOW |
| `affiliates/{ownUid}` (get) | DENY | ALLOW (self) | ALLOW | ALLOW |
| `affiliates/{otherUid}` (get) | DENY | DENY | ALLOW | ALLOW |
| `affiliateReferrals` (other affiliate's) | DENY | DENY | ALLOW | ALLOW |
| `affiliateReferrals` (own) | DENY | ALLOW (read/create/notes only) | ALLOW | ALLOW |
| `affiliateCommissions` (own) | DENY | ALLOW (read-only) | ALLOW | ALLOW |
| `affiliateMessages` (own) | DENY | ALLOW (read/create/readByAffiliate only) | ALLOW | ALLOW |
| `affiliateResources` / `affiliateAnnouncements` | DENY | ALLOW (read-only) | ALLOW | ALLOW |
| `affiliateDeals/main` (when `showPublicly == false`) | DENY | ALLOW (read-only) | ALLOW | ALLOW |
| Storage `affiliateReferrals/{otherUid}/**` | DENY | DENY | ALLOW (read) | ALLOW (read/delete) |


