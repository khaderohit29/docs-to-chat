# Authentication Flow Documentation

## Overview

This application uses **Better Auth** for authentication, with JWT tokens for securing API communication between the Next.js frontend and the FastAPI backend. The architecture follows a **stateless JWT-based authentication** pattern.

## Complete Authentication Flow

### 1. User Sign-In (Frontend)

```
User → Next.js App → Better Auth → Database
```

1. User signs in via `/sign-in` page (email/password or OAuth)
2. Better Auth validates credentials and creates a session
3. Better Auth generates an **RS256 JWT token** (configured in `auth.ts`)
4. Token is returned via:
   - `/api/auth/token` endpoint (explicit fetch)
   - `set-auth-jwt` header in response (automatic capture)

### 2. Token Storage (Frontend)

```
Better Auth → Token → Client-Side Cache
```

1. **`lib/better-auth-token.ts`** manages token lifecycle:
   - Fetches token from `/api/auth/token` when needed
   - Decodes JWT payload to extract expiration (`exp` claim)
   - Caches token in memory with 10-second refresh skew
   - Automatically refreshes when token is near expiry
   - Clears cache on 401 errors or explicit sign-out

2. **`lib/auth-client.ts`** intercepts Better Auth responses:
   - Captures `set-auth-jwt` header from sign-in/session responses
   - Stores token automatically
   - Clears token on authentication errors

### 3. API Request (Frontend → Backend)

```
Frontend → authorizedFetch → FastAPI Backend
```

1. **`lib/authorized-fetch.ts`** wraps all API calls:
   - Retrieves fresh token via `getBetterAuthToken()`
   - Adds `Authorization: Bearer <token>` header
   - Forwards request to FastAPI backend

2. All ingest operations use `authorizedFetch`:
   - `useExtractMetadata()` - Document metadata extraction
   - `useGenerateDescription()` - Document description generation
   - `useAnonymize()` - Content anonymization
   - `useSubmitDocument()` - Document submission
   - Metadata options fetching

### 4. Token Verification (Backend)

```
FastAPI → Middleware → JWKS Verification → Route Handler
```

1. **`api/index.py` - `better_auth_middleware`**:
   - Intercepts all requests (except public paths)
   - Extracts `Authorization: Bearer <token>` header
   - Calls `authenticate_bearer_token()` for validation

2. **`api/utils/auth.py` - Token Verification**:
   - Extracts bearer token from header
   - Decodes JWT header to get `kid` (key ID)
   - Fetches JWKS (JSON Web Key Set) from Better Auth:
     - URL: `{BETTER_AUTH_BASE_URL}/api/auth/jwks`
     - Cached for 600 seconds (configurable)
     - Automatically refreshes if `kid` not found
   - Verifies JWT signature using RS256 algorithm
   - Validates:
     - Signature (using public key from JWKS)
     - Expiration (`exp` claim)
     - Issuer (`iss` claim)
     - Audience (`aud` claim, if configured)
   - Decodes and returns JWT claims

3. **User Claims Available**:
   - Stored in `request.state.user` (accessible to all route handlers)
   - Available via `get_current_user()` dependency (optional)
   - Contains user ID, email, role, and other Better Auth fields

### 5. Protected Route Execution

```
Route Handler → request.state.user → Business Logic
```

- All routes (except `/health`, `/docs`, `/redoc`, `/openapi.json`) require authentication
- User claims are automatically available via `request.state.user`
- Routes can optionally use `get_current_user()` dependency for type safety

## Architecture Diagram

```
┌─────────────────┐
│   Next.js App   │
│  (Frontend)     │
└────────┬────────┘
         │
         │ 1. Sign In
         ▼
┌─────────────────┐
│  Better Auth    │
│  (Auth Server)  │
└────────┬────────┘
         │
         │ 2. Generate RS256 JWT
         │ 3. Return Token
         ▼
┌─────────────────┐
│  Token Cache    │
│  (In-Memory)    │
└────────┬────────┘
         │
         │ 4. Include in API Requests
         │    Authorization: Bearer <token>
         ▼
┌─────────────────┐
│  FastAPI        │
│  (Backend API)  │
└────────┬────────┘
         │
         │ 5. Verify Token
         │    - Fetch JWKS
         │    - Verify Signature
         │    - Validate Claims
         ▼
┌─────────────────┐
│  Route Handler  │
│  (Business Logic)│
└─────────────────┘
```

## Configuration

### Frontend (Next.js)

**`auth.ts`**:
- Better Auth configuration with JWT plugin
- RS256 algorithm for JWT signing
- Base URL and path configuration

**Environment Variables**:
- `NEXT_PUBLIC_APP_URL` - Base URL for Better Auth
- `NEXT_PUBLIC_API_BASE_URL` - FastAPI backend URL

### Backend (FastAPI)

**`api/config.py`**:
- `BETTER_AUTH_BASE_URL` - Better Auth deployment URL
- `BETTER_AUTH_JWKS_URL` - JWKS endpoint (defaults to `/api/auth/jwks`)
- `BETTER_AUTH_AUDIENCE` - Expected JWT audience
- `BETTER_AUTH_ISSUER` - Expected JWT issuer
- `BETTER_AUTH_ALLOWED_ALGORITHMS` - Accepted algorithms (default: RS256)
- `BETTER_AUTH_JWKS_CACHE_SECONDS` - JWKS cache duration (default: 600s)

## Security Features

### ✅ Implemented

1. **JWT Signature Verification**: RS256 with public key from JWKS
2. **Token Expiration**: Automatic validation of `exp` claim
3. **Issuer/Audience Validation**: Prevents token reuse across services
4. **JWKS Caching**: Reduces load on Better Auth server
5. **Automatic Token Refresh**: Frontend refreshes tokens before expiry
6. **CORS Protection**: Only allowed origins can make requests
7. **Secure Token Storage**: In-memory cache (not localStorage)

### ⚠️ Considerations

1. **Token Storage**: Currently in-memory, lost on page refresh (acceptable for SPA)
2. **No Token Revocation**: JWTs are stateless; revocation requires short expiry
3. **JWKS Cache**: 10-minute cache means key rotation takes up to 10 minutes to propagate
4. **Single Algorithm**: Only RS256 supported (by design for simplicity)

## Drawbacks & Limitations

### 1. **Stateless Nature**
- **Issue**: Cannot revoke tokens before expiration
- **Mitigation**: Use short token expiry (default: 15 minutes)
- **Alternative**: Implement token blacklist or use refresh tokens

### 2. **JWKS Cache Latency**
- **Issue**: Key rotation takes up to cache TTL to propagate
- **Mitigation**: Reduce `BETTER_AUTH_JWKS_CACHE_SECONDS` for faster updates
- **Trade-off**: More requests to Better Auth server

### 3. **No Token Refresh Endpoint**
- **Issue**: Frontend must fetch new token from `/api/auth/token` on expiry
- **Current**: Automatic refresh handled by `better-auth-token.ts`
- **Alternative**: Implement refresh token rotation

### 4. **In-Memory Token Cache**
- **Issue**: Token lost on page refresh (user must re-authenticate)
- **Mitigation**: Better Auth session cookie persists; token re-fetched automatically
- **Alternative**: Use `localStorage` (less secure) or session storage

### 5. **Single Backend Dependency**
- **Issue**: FastAPI depends on Better Auth being available
- **Mitigation**: JWKS caching reduces dependency frequency
- **Alternative**: Deploy Better Auth JWKS to CDN or use multiple backends

## Alternatives Considered

### 1. **OAuth 2.0 / OIDC**
- **Pros**: Industry standard, better for microservices
- **Cons**: More complex, requires additional infrastructure
- **Use Case**: Multiple services, third-party integrations

### 2. **API Keys**
- **Pros**: Simple, no token expiration
- **Cons**: Less secure, harder to revoke, no user context
- **Use Case**: Service-to-service communication

### 3. **Session Cookies**
- **Pros**: Automatic handling, secure by default
- **Cons**: Requires same-origin, CORS complexity
- **Use Case**: Same-domain frontend/backend

### 4. **Bearer Plugin (Better Auth)**
- **Pros**: Built-in Better Auth support
- **Cons**: Requires Better Auth on every request
- **Use Case**: When backend can call Better Auth directly

### 5. **Custom JWT with Shared Secret**
- **Pros**: No external dependency
- **Cons**: Key rotation complexity, less secure
- **Use Case**: Single-tenant applications

## Why This Approach?

1. **Separation of Concerns**: Frontend and backend are independent services
2. **Scalability**: Stateless JWTs allow horizontal scaling
3. **Security**: RS256 with JWKS provides strong cryptographic guarantees
4. **Simplicity**: Single authentication provider (Better Auth)
5. **Performance**: JWKS caching minimizes external calls
6. **Standards Compliance**: JWT is widely supported and understood

## Troubleshooting

### Token Expired
- **Symptom**: 401 Unauthorized errors
- **Fix**: Frontend automatically refreshes; check `better-auth-token.ts` logic

### JWKS Fetch Failed
- **Symptom**: 500 Internal Server Error on authentication
- **Fix**: Verify `BETTER_AUTH_BASE_URL` and network connectivity

### Invalid Algorithm
- **Symptom**: `JWKError: Unable to find an algorithm for key`
- **Fix**: Ensure Better Auth uses RS256 and backend config matches

### CORS Errors
- **Symptom**: Browser blocks requests
- **Fix**: Add frontend origin to `CORS_ORIGINS` in backend config

## Future Improvements

1. **Refresh Tokens**: Implement long-lived refresh tokens for better UX
2. **Token Blacklist**: Add Redis-based blacklist for immediate revocation
3. **Multi-Algorithm Support**: Support ES256 for smaller tokens
4. **Rate Limiting**: Add rate limiting per user/IP
5. **Token Rotation**: Implement automatic token rotation
6. **Monitoring**: Add metrics for token validation failures

