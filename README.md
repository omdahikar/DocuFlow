# DocuFlow 📄

**The Ultimate Free Document Platform** — Read, edit, convert, and merge any document in your browser.

## 🌟 Features

| Feature | Description |
|---|---|
| 📖 PDF Reader | Full PDF viewer with zoom & page navigation |
| ✏️ DOCX Editor | Rich text editor with formatting toolbar |
| 📝 TXT Editor | Plain text editor |
| 🔄 Converter | Convert between PDF, DOCX, TXT, XLSX |
| 🔗 Merger | Merge multiple PDFs or DOCX files |
| 🔐 Auth | Google, GitHub & Email/Password login |
| 💰 AdSense | Google AdSense integration for monetization |
| 🌙 Themes | Dark / Light mode |
| 📱 Responsive | Works on mobile and desktop |

---

## 🚀 Setup Guide (Step by Step)

### Step 1 – Firebase Setup (5 minutes, FREE)

1. Go to [https://console.firebase.google.com](https://console.firebase.google.com)
2. Click **Create a project** → give it a name → continue
3. In your project, click **Web** icon (`</>`) → register app
4. Copy the config keys shown
5. Enable **Authentication**:
   - Go to Authentication → Sign-in method
   - Enable **Google** ✅
   - Enable **GitHub** ✅ (you need a GitHub OAuth app — see below)
   - Enable **Email/Password** ✅
6. Enable **Firestore Database**:
   - Go to Firestore Database → Create database → Start in test mode
7. Enable **Storage**:
   - Go to Storage → Get started → Start in test mode

#### GitHub OAuth App (for GitHub login):
1. Go to [github.com/settings/developers](https://github.com/settings/developers)
2. New OAuth App → Homepage URL: `https://your-domain.web.app`
3. Callback: `https://your-project-id.firebaseapp.com/__/auth/handler`
4. Copy Client ID & Secret → paste into Firebase Auth → GitHub provider

---

### Step 2 – Configure the Frontend

```bash
cd frontend
cp .env.example .env
```

Edit `.env` with your Firebase keys:
```
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=myproject.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=myproject
VITE_FIREBASE_STORAGE_BUCKET=myproject.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
VITE_BACKEND_URL=https://YOUR-APP.onrender.com
```

---

### Step 3 – Run Locally

```bash
# Frontend
cd frontend
npm install
npm run dev
# → Opens at http://localhost:5173

# Backend (new terminal)
cd backend
npm install
node index.js
# → Runs at http://localhost:5000
```

---

### Step 4 – Deploy Backend to Render.com (FREE)

1. Go to [render.com](https://render.com) → Sign up free
2. Click **New** → **Web Service**
3. Connect your GitHub repo (push this `backend/` folder)
4. Settings:
   - **Build Command**: `npm install`
   - **Start Command**: `node index.js`
   - **Plan**: Free
5. Add Environment Variable: `FRONTEND_URL` = your Firebase hosting URL
6. Deploy! Your backend URL will be like `https://docuflow-backend.onrender.com`
7. Update `VITE_BACKEND_URL` in your frontend `.env` with this URL

> ⚠️ Free Render apps sleep after 15 min inactivity and take ~30s to wake up on first request.

---

### Step 5 – Deploy Frontend to Firebase Hosting (FREE)

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login
firebase login

cd frontend

# Build the app
npm run build

# Initialize hosting (select your project)
firebase init hosting
# When asked:
# - Public directory: dist
# - Single-page app: YES
# - GitHub Actions: NO

# Deploy!
firebase deploy --only hosting
```

Your site will be live at `https://YOUR_PROJECT_ID.web.app` 🎉

---

### Step 6 – Google AdSense Setup (Earn Money!)

1. Go to [google.com/adsense](https://www.google.com/adsense)
2. Sign up with your Google account
3. Add your site URL (the Firebase hosting URL)
4. Wait for approval (usually 1-7 days — your site needs content and traffic)
5. Once approved:
   - In `frontend/index.html`, uncomment the AdSense script and replace `ca-pub-XXXXXXXXXXXXXXXXXX` with your Publisher ID
   - In `frontend/public/ads.txt`, replace `XXXXXXXXXXXXXXXXXX` with your Publisher ID
   - In `frontend/src/components/AdBanner.jsx`, uncomment the `<ins>` tags and add your Ad Unit IDs
   - Redeploy: `npm run build && firebase deploy --only hosting`

---

## 📁 Project Structure

```
docuflow/
├── frontend/               ← React + Vite app
│   ├── src/
│   │   ├── components/     ← Header, AdBanner
│   │   ├── contexts/       ← AuthContext, ThemeContext
│   │   ├── pages/          ← Landing, Login, Register, Dashboard, Editor, Convert, Merge
│   │   ├── firebase.js     ← Firebase config
│   │   ├── App.jsx         ← Routes
│   │   └── index.css       ← Global design system
│   ├── public/
│   │   ├── favicon.svg
│   │   └── ads.txt         ← Required by AdSense
│   ├── firebase.json       ← Firebase Hosting config
│   └── .env.example        ← Environment variables template
│
└── backend/                ← Node.js + Express API
    ├── routes/
    │   ├── convert.js      ← File conversion endpoint
    │   └── merge.js        ← File merging endpoint
    ├── middleware/
    │   └── upload.js       ← Multer file upload config
    ├── index.js            ← Express server
    └── render.yaml         ← Render.com deploy config
```

---

## 💰 How You Earn Money

| Method | How |
|---|---|
| **Google AdSense** | Ads shown on every page — earn per impression & click |
| **Ad Placement** | Sidebar, header banner, between content sections |
| **Traffic** | More users = more ad revenue |

**Estimated earnings** (rough): $1–5 per 1,000 page views (RPM) with AdSense.

---

## 🔧 Firestore Security Rules

Paste these rules in Firebase Console → Firestore → Rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /documents/{docId} {
      allow read, write, delete: if request.auth != null && request.auth.uid == resource.data.uid;
      allow create: if request.auth != null;
    }
  }
}
```

## 🔧 Firebase Storage Rules

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /documents/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

---

## 📞 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite |
| Auth | Firebase Auth |
| Database | Firebase Firestore |
| Storage | Firebase Storage |
| PDF Rendering | PDF.js (pdfjs-dist) |
| DOCX Parsing | mammoth.js |
| PDF Creation/Merge | pdf-lib |
| Backend | Node.js + Express |
| File Hosting | Firebase Hosting (free) |
| Backend Hosting | Render.com (free) |
| Monetization | Google AdSense |
