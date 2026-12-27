# Firebase setup for local development and sign-in

The web client already has a Firebase project configuration in `firebase-applet-config.json`. That file contains public web-app identifiers; it does **not** configure the Firebase Admin SDK used by the server.

## 1. Enable Google sign-in

In Firebase Console, open project `magnificent-era-14flp`:

1. Open **Authentication → Sign-in method** (or **Sign-in providers**) and enable **Google**.
2. Open **Authentication → Settings → Authorized domains**.
3. Add the hostnames you actually use, at minimum `localhost` for local development. Add `127.0.0.1` if you open the app using that host, and add the exact production hostname when deployed.
4. Save the changes.

The application now uses the redirect-based Google sign-in flow rather than a popup. This avoids popup blockers. It cannot bypass a disabled Google provider or an unauthorised domain; the UI reports those specific Firebase errors.

## 2. Enable local server-side Firebase Admin access

The server intentionally fails closed until it has trusted Admin credentials. Do not remove the checks or put a service-account private key in source control.

Recommended local setup uses Google Application Default Credentials (ADC):

1. Install the Google Cloud CLI if it is not already installed.
2. Sign in for local application credentials:
   `gcloud auth application-default login`
3. Ensure the signed-in Google identity has the minimum required Firestore data access in IAM (for example, **Cloud Datastore User** on this project). Use an appropriately authorised project administrator to grant it.
4. Create a local `.env` file in the repository root (it is git-ignored) with:

```dotenv
FIREBASE_PROJECT_ID=magnificent-era-14flp
FIREBASE_DATABASE_ID=ai-studio-0654762e-f3d3-4ff7-bdda-2bf2d67d0e48
FIREBASE_USE_ADC=true
BOOTSTRAP_ADMIN_EMAIL=gksomani@gmail.com
```

5. Restart `bun run dev`.

The server checks that the ADC project matches the web client project and uses the named Firestore database. Check `http://localhost:3000/api/health`; `capabilities.firebaseAdmin.configured` should be `true` and mode should be `application_default`.

If ADC is not suitable, use a dedicated service account key stored outside the repository and configure `GOOGLE_APPLICATION_CREDENTIALS` to its full local path with `FIREBASE_USE_ADC=false`. Never paste the key into chat, commit it, or put it in a client-side `VITE_*` variable.

## 3. Production

For Cloud Run, attach a dedicated runtime service account to the service, grant it the required Firestore IAM role, set `FIREBASE_PROJECT_ID`, `FIREBASE_DATABASE_ID`, and `FIREBASE_USE_ADC=true`, then deploy. Cloud Run supplies ADC to the Admin SDK. Do not ship a downloaded service-account key with the app.

## 4. Verify

- Google sign-in should redirect to Google and return to the app.
- `GET /api/health` should report Firebase Admin configured.
- `GET /api/auth/whoami` should succeed after sign-in.
- Reviewer/Admin routes remain protected by verified identity and server-side role checks.

A repository change cannot enable the Google provider, add authorised domains, grant IAM permissions, or create Cloud Run secrets. Those are Firebase/Google Cloud project settings and must be applied in the project console by an authorised project administrator.
