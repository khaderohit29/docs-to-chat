# Detailed Authentication Flow - Step by Step

## Your Understanding vs. Actual Flow

### ❌ Common Misconceptions

1. **"JWT token stored in cookies"** - ❌ **INCORRECT**
   - Session is stored in cookies (for Better Auth)
   - JWT token is stored in **memory** (JavaScript variable)

2. **"Backend calls Next.js APIs"** - ❌ **INCORRECT**
   - Backend calls Better Auth's JWKS endpoint directly
   - Backend does NOT call `/get-session` or `/token`

3. **"Backend calls /get-session, /token, /jwks"** - ❌ **INCORRECT**
   - Only `/jwks` is called by backend
   - `/get-session` and `/token` are called by **frontend only**

---

## ✅ Correct Flow

### Step 1: User Signs In

```
User → Next.js Frontend → Better Auth
```

**What happens:**
1. User submits credentials (email/password or OAuth)
2. Better Auth validates credentials
3. Better Auth creates a **session** (stored in HTTP-only cookie)
4. Better Auth can optionally return JWT in `set-auth-jwt` header

**Storage:**
- ✅ **Session cookie**: Stored in browser (HTTP-only, secure)
- ❌ **JWT token**: NOT stored in cookies yet

**Code location:** `auth.ts` - Better Auth configuration

---

### Step 2: Frontend Gets JWT Token

```
Frontend → /api/auth/token → Better Auth
```

**What happens:**
1. Frontend calls `/api/auth/token` endpoint
2. Better Auth checks the session cookie
3. If valid session exists, Better Auth generates a JWT token
4. Returns: `{ "token": "eyJhbGciOiJSUzI1NiIs..." }`

**Purpose of `/api/auth/token`:**
- ✅ Convert session cookie → JWT token
- ✅ Frontend needs this to call external APIs (FastAPI backend)
- ✅ Called by frontend, NOT backend

**Storage:**
- ✅ **JWT token**: Stored in **memory** (`cachedToken` variable)
- ✅ **Expiry**: Calculated from JWT `exp` claim
- ❌ **NOT in cookies**: Only session is in cookies

**Code location:** `lib/better-auth-token.ts` - `fetchNewToken()`

---

### Step 3: Frontend Makes API Request

```
Frontend → authorizedFetch → FastAPI Backend
```

**What happens:**
1. Frontend calls `authorizedFetch()` (wrapper around `fetch`)
2. `authorizedFetch` calls `getBetterAuthToken()` to get token
3. If token expired/missing, fetches new token from `/api/auth/token`
4. Adds header: `Authorization: Bearer <jwt-token>`
5. Sends request to FastAPI backend

**Purpose of `authorizedFetch`:**
- ✅ Automatically attach JWT token to requests
- ✅ Handle token refresh automatically
- ✅ Used by all API hooks (extract-metadata, submit-document, etc.)

**Code location:** `lib/authorized-fetch.ts`

---

### Step 4: Backend Verifies Token

```
FastAPI Backend → /api/auth/jwks → Better Auth
```

**What happens:**
1. FastAPI middleware receives request with `Authorization: Bearer <token>`
2. Extracts JWT token from header
3. Decodes JWT header to get `kid` (key ID)
4. **Calls Better Auth's `/api/auth/jwks` endpoint** to get public keys
5. Verifies JWT signature using public key
6. Validates expiration, issuer, audience
7. If valid, stores claims in `request.state.user`

**Purpose of `/api/auth/jwks`:**
- ✅ Returns public keys (JWKS) for JWT verification
- ✅ Called by **backend only** (FastAPI)
- ✅ Cached for 600 seconds to reduce calls
- ✅ Used to verify JWT signature without calling Better Auth for each request

**What backend does NOT call:**
- ❌ `/api/auth/get-session` - Frontend only
- ❌ `/api/auth/token` - Frontend only
- ✅ `/api/auth/jwks` - Backend only

**Code location:** `api/utils/auth.py` - `JWKSCache._refresh()`

---

## Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    USER SIGNS IN                             │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Better Auth creates SESSION (stored in cookie)             │
│  Cookie: better-auth.session_token                          │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Frontend calls: GET /api/auth/token                        │
│  (Sends session cookie automatically)                       │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Better Auth returns: { "token": "eyJ..." }                │
│  Frontend stores in MEMORY (cachedToken variable)           │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Frontend makes API request:                                │
│  authorizedFetch("http://localhost:8000/extract-metadata")  │
│  Header: Authorization: Bearer eyJ...                       │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  FastAPI Backend receives request                           │
│  Middleware extracts token from header                     │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  FastAPI calls: GET /api/auth/jwks                         │
│  (First time or cache expired)                              │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Better Auth returns JWKS (public keys)                     │
│  FastAPI caches for 600 seconds                             │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  FastAPI verifies JWT signature using public key            │
│  Validates: exp, iss, aud                                   │
│  Stores claims in request.state.user                        │
└───────────────────────┬─────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│  Route handler executes with authenticated user             │
└─────────────────────────────────────────────────────────────┘
```

---

## Endpoint Purposes

### `/api/auth/get-session`
- **Called by:** Frontend only
- **Purpose:** Get current user session information
- **Used in:** Next.js middleware, React components
- **Returns:** User object, session info
- **Backend calls it?** ❌ NO

### `/api/auth/token`
- **Called by:** Frontend only
- **Purpose:** Convert session cookie → JWT token
- **Used in:** `better-auth-token.ts` - `fetchNewToken()`
- **Returns:** `{ "token": "eyJ..." }`
- **Backend calls it?** ❌ NO

### `/api/auth/jwks`
- **Called by:** Backend only (FastAPI)
- **Purpose:** Get public keys for JWT verification
- **Used in:** `api/utils/auth.py` - `JWKSCache._refresh()`
- **Returns:** JSON Web Key Set (public keys)
- **Backend calls it?** ✅ YES (cached for 600s)

---

## Storage Locations

### Session Cookie
- **Location:** Browser cookie (HTTP-only, secure)
- **Name:** `better-auth.session_token` (or similar)
- **Purpose:** Maintain user session
- **Used by:** Better Auth for session management

### JWT Token
- **Location:** JavaScript memory (`cachedToken` variable)
- **Purpose:** Authenticate API requests to FastAPI
- **Lifetime:** Until page refresh or expiration
- **NOT in cookies:** Only in memory

---

## Why This Architecture?

### Why JWT in Memory (Not Cookies)?
- ✅ Can be sent to different origin (FastAPI on different port)
- ✅ Stateless - no server-side session needed
- ✅ Works with CORS
- ❌ Lost on page refresh (but session cookie persists, so token can be re-fetched)

### Why Backend Calls JWKS (Not Session)?
- ✅ Stateless verification - no database lookup needed
- ✅ Fast - just cryptographic verification
- ✅ Scalable - multiple backends can verify independently
- ✅ Secure - public key verification is cryptographically strong

### Why Frontend Calls /token?
- ✅ Converts session → JWT for external API calls
- ✅ Session cookie can't be sent cross-origin easily
- ✅ JWT can be sent in Authorization header to any API

---

## Summary

| Component | Calls | Purpose |
|-----------|-------|---------|
| **Frontend** | `/api/auth/token` | Get JWT token from session |
| **Frontend** | `/api/auth/get-session` | Get user session info |
| **Backend** | `/api/auth/jwks` | Get public keys to verify JWT |
| **Storage** | Session in cookies, JWT in memory | Different purposes |

**Key Points:**
1. ✅ Session stored in cookies (Better Auth)
2. ✅ JWT token stored in memory (frontend)
3. ✅ Backend only calls `/jwks` (not `/token` or `/get-session`)
4. ✅ Frontend calls `/token` to get JWT for API requests
5. ✅ Backend verifies JWT using public keys from `/jwks`




