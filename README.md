# NextBomma 🎬

> **Stop wasting your weekends scrolling through disappointing releases—find feel-good, worthwhile Movies, Anime & Web Series matched to your exact taste.**

---

## 🎯 Why NextBomma Exists (The Problem It Solves)

Today, hundreds of new movies, anime, and web series release every week—yet **most fail to meet even basic audience expectations**. When you sit down to enjoy a weekend or holiday, finding a genuinely feel-good movie or a show that matches the exact vibe of titles you already loved has become exhausting:
- **Endless Skipping & Dissatisfaction:** Viewers waste hours hopping from one random release to the next, abandoning titles halfway through because paid hype and inflated star ratings don't match real viewer satisfaction.
- **Hard to Discover "Same-Taste" Gems:** Generic streaming algorithms push trending promotions rather than helping you find feel-good stories, cult favorites, or specific mood/genre matches loved by people who share your taste.
- **Scattered Lists & Duplicate Clutter:** Watchlists are split across OTT apps, notes, and bookmarks, while community trackers suffer from duplicate entries for the same title.

**NextBomma solves this right at the source:**
1. **Curate & Discover by Real Taste & Mood:** Filter across **Movies, Anime, and Web Series** by **Languages**, **Categories/Genres**, **Mood/Vibe Tags** (like *Feel-Good*, *Mind-Bending*, *Weekend Binge*), **Release Year**, **Country**, and **Worth vs. Worst** community verdicts—or match the feed directly to your saved taste profile.
2. **Follow People With Your Taste:** Browse public watchlists (`@username`) of viewers who love the same movies and shows you do, so your next weekend pick comes from trusted taste—not random guesswork.
3. **Canonical, Duplicate-Free Watchlists:** Every title exists once in a clean, community-rated catalog where you can track `Plan to Watch`, `Watching`, `Completed`, or `Dropped` (publicly or privately) and see where it's legally streaming.

---

## ✨ Core Features & Architecture Highlights

### 1. Taste-First Discovery & Smart Filtering
- **Multi-Dimensional Filtering:** Filter across **All**, **Movies**, **Anime**, and **Web Series** by **Languages**, **Categories/Genres**, **Personal Tags**, **Release Year**, **Country of Origin**, and **Sort Order** (`Top Rated`, `Most Recent`, `Most Reviewed`).
- **One-Click Taste Matching:** Configure your favorite languages, genres, and mood tags in **Profile Settings** and filter the discovery feed to match your exact taste profile in one click.
- **Public User Taste Profiles:** Search for any community member (`@username`) to explore their public watchlist, ratings, and feel-good recommendations.

### 2. Canonical, Duplicate-Safe Media Catalog
- **Live Catalog Autocomplete:** Typing a title in the **Add Media** modal queries the NextBomma database in real time and displays matching existing entries with thumbnails, release years, and ratings—clicking a match auto-fills all metadata and links your entry directly to the canonical title instead of creating duplicates.
- **Zero-Effort Cover Art via YouTube:** For brand-new titles, pasting an official YouTube trailer, teaser, or movie URL automatically extracts the video ID and fetches high-resolution cover art in the background.
- **Legal Platform & Link Safety:** Tag any streaming platform (`Netflix`, `Prime Video`, `Crunchyroll`, `JioHotstar`, etc.) by name, while clickable external links are strictly validated and restricted to official YouTube URLs.

### 3. Split-Pane Media Detail & Community Review Experience
- **Desktop & Tablet Two-Column Layout:**
  - **Left Pane:** Sticky poster banner displaying title, media type, release year, country, average community rating, legal streaming badges, and a compact **Rate & Save to List** control (`Plan to Watch`, `Watching`, `Completed`, `Dropped` + `Public` or `Private` visibility).
  - **Right Pane:** Dedicated community reviews feed with **Latest**, **Oldest**, **Worth (Highest Rated)**, and **Worst (Lowest Rated)** sorting pills so you immediately see whether a title is worth your weekend.
- **Mobile-First Tabbed Layout:** Sticky poster header paired with an **Info & Rate / Reviews** tab switcher so mobile users browse and review effortlessly without cramped columns.
- **Inline Author Review Pinning & Editing:** Once you rate or review a title, the composer automatically hides to prevent duplicate submissions, and your review card is pinned at the very top with an **Edit** button visible exclusively to you.

### 4. Flexible, Secure Authentication
- **Three Sign-In Flows:**
  1. **Google OAuth 2.0** (one-click sign-in with automatic Google profile photo import and review avatar backfill).
  2. **3-Step Passwordless Email OTP** (hashed 6-digit verification codes via Nodemailer).
  3. **Standard Email & Password** with real-time username availability checks.
- **Guest-Friendly Onboarding:** Visitors can freely explore the entire catalog, filter titles, and read community reviews—with a non-intrusive delayed welcome sign-in prompt that can be dismissed anytime.

### 5. Admin Catalog Curation & Cloudinary Media Pipeline
- **Cloudinary Integration:** Custom user profile avatars (with automatic old-image cleanup and backfill across past reviews) and admin catalog banners are processed in-memory via `multer` and hosted on Cloudinary.
- **Admin Master Editor:** Admins can feature titles as **★ Admin Picks**, edit canonical metadata, upload custom banners, or remove entries directly from the detail modal.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, `@react-oauth/google`, `lucide-react`, `qrcode.react` |
| **Backend** | Node.js, Express.js, MongoDB, Mongoose |
| **Auth & Security** | JSON Web Tokens (JWT), `bcryptjs`, Google Auth Library, Nodemailer (SMTP OTP) |
| **Media & Storage** | Multer (Memory Storage), Cloudinary SDK |
| **Deployment** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Cloud Database) |

---

## 📁 Project Structure

```text
media-watchlist/
├── backend/
│   ├── config/
│   │   └── cloudinary.js        # Multer upload & Cloudinary helper functions
│   ├── middleware/
│   │   └── auth.js              # JWT verification & admin role guards
│   ├── models/
│   │   ├── Media.js             # Canonical media catalog & embedded reviews schema
│   │   ├── Otp.js               # Expiring hashed OTP verification schema
│   │   └── User.js              # User profile, preferences, publicList & privateList
│   ├── routes/
│   │   ├── mediaRoutes.js       # Discovery feed, filtering, detail & admin CRUD
│   │   └── userRoutes.js        # Auth (Google/OTP/Password), watchlist CRUD & public profiles
│   ├── utils/
│   │   ├── sendEmail.js         # Nodemailer transactional OTP mailer
│   │   └── syncMediaEntry.js    # Canonical media upsert & rating recalculation engine
│   └── server.js                # Express server & MongoDB connection entry point
└── frontend/
    ├── public/
    │   └── branding/            # NextBomma logo & creator profile assets
    └── src/
        ├── app/
        │   ├── globals.css      # Adaptive Dark & Light CSS variables & theme rules
        │   ├── icon.png         # NextBomma browser tab favicon
        │   ├── layout.tsx       # Root layout, GoogleOAuthProvider & SEO/OpenGraph metadata
        │   └── page.tsx         # Main discovery, personal lists & public profile view
        ├── components/
        │   ├── AboutModal.tsx           # Creator card, feature request links & UPI Coffee QR
        │   ├── AddMediaModal.tsx        # Duplicate-safe title creator with live catalog search
        │   ├── AuthModal.tsx            # Google OAuth, Email OTP & Password modal
        │   ├── ChipAutocomplete.tsx     # Multi-select taxonomy chip input
        │   ├── MediaDetailModal.tsx     # Split-pane detail, inline review editor & sort modal
        │   └── ProfileSettingsModal.tsx # Taste preferences, avatar upload & password reset
        └── data/
            └── presets.ts       # Shared TypeScript interfaces, languages, genres & tags
```

---

## 🚀 Local Setup & Environment Variables

### 1. Clone the Repository
```bash
git clone [https://github.com/your-username/media-watchlist.git](https://github.com/your-username/media-watchlist.git)
cd media-watchlist
```

### 2. Configure & Start the Backend
```bash
cd backend
npm install
```
Create `backend/.env`:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GOOGLE_CLIENT_ID=your_google_oauth_client_id
EMAIL_USER=your_smtp_email
EMAIL_PASS=your_smtp_app_password
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
FRONTEND_URL=http://localhost:3000
```
Start the backend development server:
```bash
npm run dev
```

### 3. Configure & Start the Frontend
```bash
cd ../frontend
npm install
```
Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_oauth_client_id
```
Start the Next.js frontend:
```bash
npm run dev
```
Visit `http://localhost:3000` in your browser.

---

## 👨‍💻 Credits

Designed and developed by **Gonaboyina Anand Kumar** — Full Stack Developer.

- **Portfolio:** [gonaboyina-anand-kumar-portfolio.vercel.app](https://gonaboyina-anand-kumar-portfolio.vercel.app/)
- **LinkedIn:** [Anand Kumar Gonaboyina](https://www.linkedin.com/in/anand-kumar-gonaboyina-b63946378)
- **Telegram:** [@gAnandKumar](https://t.me/gAnandKumar)