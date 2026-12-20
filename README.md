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
- `contact.html` — Split headquarters layout, validated inquiry form, embedded Park Avenue map, and FAQ accordion
- `reviews.html` — Masonry reviews wall with aggregate rating breakdown, filters, search, and pagination
- `privacy.html` — Data governance and candidate privacy notice linked from all public forms and footer
- `admin.html` — Hidden-trigger (`noindex, nofollow`) Partner Console for jobs, applications, messages, placements, live site content, and CSV exports

## Commands

```bash
npm run dev      # Start Vite dev server on port 3000
npm run build    # Run strict tsc --noEmit and build all pages
npm run preview  # Preview production build
```

## SETUP

The public site gracefully falls back to bundled defaults until Firebase credentials are configured. Follow these steps to enable live Auth, Cloud Firestore, and Firebase Storage:

### 1. Create a Firebase Project
1. Open the [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Complete the setup wizard (Google Analytics is optional).

### 2. Enable Email/Password Authentication
1. In your project, go to **Build → Authentication → Sign-in method**.
2. Enable **Email/Password** and click **Save**.

### 3. Create the Admin User & Copy the UID
1. Go to **Build → Authentication → Users → Add user**.
2. Enter your partner admin email and a strong password.
3. Copy the newly created user's **User UID** from the table.

### 4. Create Cloud Firestore & Firebase Storage
1. Go to **Build → Firestore Database → Create database**, choose **Start in production mode**, and pick your preferred US region.
2. Go to **Build → Storage → Get started**.
   > **Note:** Firebase Storage may require upgrading the project to the **Blaze (pay-as-you-go)** plan, which still includes a generous free usage tier before any charges apply. Configure a billing budget alert in Google Cloud if desired.
3. (Optional) In Firestore, create a document at `/admins/<YOUR_ADMIN_UID>` with `{ "role": "admin" }`.

### 5. Copy Web App Config into `.env`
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
   - `VITE_FIREBASE_ADMIN_UID` *(paste your admin User UID from Step 3)*

### 6. Put Your Admin UID into Security Rules
Replace `REPLACE_WITH_ADMIN_UID` with your actual admin User UID in **both** files:
- `firestore.rules` (line 10)
- `storage.rules` (line 9)

### 7. Deploy Security Rules via Firebase CLI
```bash
npm install -g firebase-tools
firebase login
firebase init firestore storage   # select your existing project; keep existing rules files
firebase deploy --only firestore:rules,storage
```

### 8. Run the Seed Script (6 Sample Jobs)
Populate Firestore with 6 editable sample roles (including a KeyBank-style *Managing Director, Specialty Finance* listing, all flagged `sample: true`):
```bash
SEED_ADMIN_EMAIL="you@example.com" SEED_ADMIN_PASSWORD="your-password" npx tsx scripts/seed-jobs.ts
```

### 9. Access the Hidden Partner Console
- **Desktop:** Double-click the `©` symbol in the footer.
- **Mobile:** Triple-tap the `©` symbol in the footer.
- No public "Admin" link appears anywhere on the site, `admin.html` carries `<meta name="robots" content="noindex, nofollow">`, non-admin users are immediately signed out with *"Access denied"*, and sessions auto-sign out after 30 minutes of inactivity.
- If you add a `sitemap.xml` in the future, make sure to **exclude `admin.html`**.

