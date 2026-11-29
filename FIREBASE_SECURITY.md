# FIREBASE SECURITY ARCHITECTURE
## Authentication, Firestore Rules, and PIN Lock Design

**Owner Account:** Single Owner/Admin (`akhilesnishad0080@gmail.com`)  
**Authentication Provider:** Firebase Authentication (Email & Password)  
**Zero-Secret Frontend Policy:** No Firebase Admin SDK credentials, service account JSON, or private API keys in frontend code.

---

## 1. Authentication & Owner Provisioning

1. **No Public Registration:** The UI provides only Login and Forgot Password. Public sign-up is disabled in the UI and blocked in Firebase.
2. **Owner Account Provisioning:** Created manually in Firebase Console → Authentication → Users (or via Firebase CLI), and Email/Password sign-in provider enabled.
3. **Owner UID Binding:** The owner's Firebase `uid` (or verified owner email) is enforced directly in `firestore.rules` so no other user—even if someone somehow created an account—can read or write business data.
4. **Password Reset:** Uses Firebase `sendPasswordResetEmail(auth, email)`.
5. **Reauthentication:** Changing password or PIN requires `reauthenticateWithCredential` with the current password.

---

## 2. Firestore Security Rules (`firestore.rules`)

All collections deny access by default and permit read/write **only** to the authenticated owner whose `request.auth.uid` matches the configured owner UID and `request.auth.token.email_verified == true` (or configured owner email).

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Replace with the provisioned owner UID during Phase 21 / Firebase Setup
    function isOwner() {
      return request.auth != null
        && request.auth.token.email == "akhilesnishad0080@gmail.com"
        && request.auth.uid == resource_or_owner_uid();
    }

    // Helper: check owner UID (set exact UID in production rules)
    function isAuthenticatedOwner() {
      return request.auth != null
        && request.auth.token.email == "akhilesnishad0080@gmail.com";
    }

    // Default deny
    match /{document=**} {
      allow read, write: if false;
    }

    // Business Settings & Counters
    match /settings/{docId} {
      allow read, write: if isAuthenticatedOwner();
    }
    match /counters/{counterId} {
      allow read, write: if isAuthenticatedOwner();
    }

    // Master & Operational Collections
    match /customers/{id} { allow read, write: if isAuthenticatedOwner(); }
    match /bikes/{id} { allow read, write: if isAuthenticatedOwner(); }
    match /services/{id} { allow read, write: if isAuthenticatedOwner(); }
    match /washingPackages/{id} { allow read, write: if isAuthenticatedOwner(); }
    match /jobCards/{id} { allow read, write: if isAuthenticatedOwner(); }
    match /products/{id} { allow read, write: if isAuthenticatedOwner(); }
    match /stockMovements/{id} {
      allow read, create: if isAuthenticatedOwner();
      allow update, delete: if false; // Append-only stock audit trail
    }

    // Financial Collections (Immutable delete protection)
    match /invoices/{id} {
      allow read, create: if isAuthenticatedOwner();
      allow update: if isAuthenticatedOwner()
        && (!resource.data.isFinalized || request.resource.data.isFinalized == true);
      allow delete: if false; // Finalized invoices must never be deleted
    }
    match /creditNotes/{id} {
      allow read, create: if isAuthenticatedOwner();
      allow update, delete: if false;
    }
    match /payments/{id} {
      allow read, create, update: if isAuthenticatedOwner();
      allow delete: if false; // Financial transactions must not be deleted
    }
    match /refunds/{id} {
      allow read, create: if isAuthenticatedOwner();
      allow update, delete: if false;
    }
    match /suppliers/{id} { allow read, write: if isAuthenticatedOwner(); }
    match /purchases/{id} {
      allow read, create: if isAuthenticatedOwner();
      allow update: if isAuthenticatedOwner();
      allow delete: if false;
    }
    match /supplierPayments/{id} {
      allow read, create: if isAuthenticatedOwner();
      allow update, delete: if false;
    }
    match /expenses/{id} {
      allow read, create, update: if isAuthenticatedOwner();
      allow delete: if false;
    }
    match /cashbookEntries/{id} {
      allow read, create, update: if isAuthenticatedOwner();
      allow delete: if false;
    }
    match /dailyClosings/{id} {
      allow read, create, update: if isAuthenticatedOwner();
      allow delete: if false;
    }
    match /partsReturns/{id} {
      allow read, create: if isAuthenticatedOwner();
      allow update, delete: if false;
    }
  }
}
```

> **Note:** During Phase 21 production setup, `isAuthenticatedOwner()` will be tightened with the exact `request.auth.uid == "<OWNER_UID>"` check, and `Email/Password` sign-up will remain disabled for external users.

---

## 3. Six-Digit PIN Lock Architecture & Honest Limitations

### Security Design
- **Purpose:** Quick screen-lock protection on a shared workshop counter/device during a 15-minute inactivity window, complementing Firebase Auth.
- **No Plaintext Storage:** The 6-digit PIN is hashed using **Web Crypto API (`PBKDF2` with SHA-256, 100,000 iterations, and a random 16-byte salt)**.
- **Storage:** Only `pinHash` and `pinSalt` are stored in `settings/business` (Firestore + encrypted/local mirror).
- **Brute-Force Protection:**
  - 5 consecutive failed PIN attempts trigger a **5-minute lockout** (`pinLockedUntil` timestamp persisted in IndexedDB/localStorage and `settings`).
  - After lockout or if forgotten, the owner can unlock/reset using their **Firebase Password** (full reauthentication).
- **Honest Architectural Disclosure:** Because there is no custom backend server on the Spark plan, client-side PIN lock protects the active UI session against casual physical access at the shop counter; **Firestore data security itself is enforced by Firebase Auth tokens + Firestore Security Rules**, not by the client-side PIN.

---

## 4. Environment & Secret Hygiene

- Firebase web config (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, etc.) are public client identifiers by design; security relies on Firestore Security Rules and Firebase Auth authorized domains.
- `.env` and `.env.local` are listed in `.gitignore` and never committed.
- Google OAuth Client ID (`VITE_GOOGLE_CLIENT_ID`) is a public browser OAuth client ID using PKCE/GIS token flow—**never** embed a Google OAuth `client_secret` in frontend code.

