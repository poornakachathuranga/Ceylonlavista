# Ceylon la vista tourism homepage

This is the npm/Vite version of the Ceylon la vista homepage, set up for GitHub Pages with Firebase AI Logic and Firestore.

## Firebase values to add

1. Copy `.env.example` to `.env.local` for local development.
2. Fill in the Firebase web app configuration from Firebase Console → Project settings → Your apps.
3. Add the public reCAPTCHA Enterprise site key after the GitHub Pages domain exists.
4. For local AI calls, use Firebase App Check's documented debug flow. Never commit a debug token.

The web app config and reCAPTCHA site key are public client values. Do not place a Firebase service-account key or admin credential in this site.

## Local setup

```sh
npm install
npm run dev
```

The homepage and planner UI work without Firebase. The chat and Firestore submission report a setup message until their Firebase config and App Check provider are ready.

## Firestore

Create a Cloud Firestore database in the Firebase Console. Publish the rules in `firestore.rules`. The website only creates `tripRequests` records; it does not expose public read, update, or delete access. Review/enforce App Check for Firestore in the Firebase Console before collecting real inquiries.

## GitHub Pages

1. Put this folder's contents at the root of a GitHub repository.
2. In repository Settings → Pages, choose GitHub Actions as the build/deploy source.
3. Under Settings → Secrets and variables → Actions → Variables, add the `VITE_*` values listed in `.env.example`.
4. Push to `main`; `.github/workflows/deploy.yml` builds and publishes `dist`.
5. Add the resulting `github.io` domain to the reCAPTCHA Enterprise key, then register that key for this app in Firebase App Check.

## Current limits

- AI replies use Firebase AI Logic and a starter system instruction. Verify route data, prices, and availability with your local team.
- Trip requests save to Firestore only after a visitor fills in the contact form and consents.
- The project uses sample business contact/social details from the design preview; replace them before launch.

