# Better Auth Tables Explained

## Overview

Better Auth uses multiple tables to handle different aspects of authentication and authorization. Each table has a specific purpose in the authentication flow.

---

## Table: `user`

**Purpose:** Stores core user account information

**What it contains:**
- User identity (id, name, email)
- Account status (emailVerified, accountStatus, banned)
- Profile information (image, role)
- Timestamps (createdAt, updatedAt)

**When it's used:**
- User registration
- User login
- Profile management
- Account status checks

**Example:**
```typescript
{
  id: "user_123",
  name: "John Doe",
  email: "john@example.com",
  emailVerified: true,
  role: "user",
  accountStatus: "approved"
}
```

---

## Table: `session`

**Purpose:** Manages user login sessions

**What it contains:**
- Session token (unique identifier)
- User association (userId)
- Expiration time (expiresAt)
- Security info (ipAddress, userAgent)
- Timestamps

**When it's used:**
- User logs in → creates a session
- User makes requests → session is validated
- User logs out → session is deleted
- Session expires → automatically cleaned up

**Why separate from user?**
- One user can have multiple active sessions (different devices)
- Sessions can expire independently
- Better security (can revoke individual sessions)

**Example:**
```typescript
{
  id: "session_abc123",
  token: "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  userId: "user_123",
  expiresAt: "2024-12-12T10:00:00Z",
  ipAddress: "192.168.1.1",
  userAgent: "Mozilla/5.0..."
}
```

---

## Table: `account`

**Purpose:** Links users to authentication providers (OAuth, email/password, etc.)

**What it contains:**
- Provider information (providerId, accountId)
- OAuth tokens (accessToken, refreshToken, idToken)
- Token expiration times
- Password hash (for email/password)
- User association (userId)

**When it's used:**
- User signs up with Google → creates account record
- User signs up with email/password → creates account record
- User connects multiple providers → multiple account records
- OAuth token refresh → updates account record

**Why separate from user?**
- One user can have multiple authentication methods
- OAuth tokens need separate storage
- Different providers = different account records

**Example:**
```typescript
{
  id: "acc_123",
  userId: "user_123",
  providerId: "google",
  accountId: "google_user_id_456",
  accessToken: "ya29.a0AfH6SMC...",
  refreshToken: "1//0gX..."
}
```

---

## Table: `verification`

**Purpose:** Stores temporary verification tokens for email verification, password reset, etc.

**What it contains:**
- Identifier (email address or user ID)
- Verification token/value
- Expiration time
- Timestamps

**When it's used:**
- Email verification → creates token, sends email
- Password reset → creates token, sends email
- Magic link login → creates token
- Token is used → record is deleted

**Why separate table?**
- Tokens are temporary (expire quickly)
- Security (one-time use, time-limited)
- Clean separation from user data

**Example:**
```typescript
{
  id: "verify_123",
  identifier: "user@example.com",
  value: "abc123xyz789",  // Token sent in email
  expiresAt: "2024-11-12T10:30:00Z"  // Expires in 1 hour
}
```

**Flow:**
1. User requests password reset
2. System creates verification record with token
3. Email sent with link containing token
4. User clicks link → token validated
5. Verification record deleted after use

---

## Table: `jwks`

**Purpose:** Stores JSON Web Key Set (JWKS) for JWT token signing and verification

**What it contains:**
- Key ID (id)
- Public key (publicKey) - for token verification
- Private key (privateKey) - for token signing
- Timestamps

**When it's used:**
- JWT plugin enabled → creates key pair
- Token signing → uses privateKey
- Token verification → uses publicKey
- Key rotation → creates new key pair

**Why separate table?**
- Security (keys separate from user data)
- Key rotation support
- Multiple keys can exist (for rotation)

**Example:**
```typescript
{
  id: "key_123",
  publicKey: "{\"kty\":\"RSA\",\"n\":\"...\",\"e\":\"AQAB\"}",
  privateKey: "-----BEGIN PRIVATE KEY-----\n...",
  createdAt: "2024-11-12T09:00:00Z"
}
```

**How it works:**
- Better Auth generates RSA key pair
- Private key signs JWTs
- Public key verifies JWTs
- Keys can be rotated for security

---

## How They Work Together

### Sign Up Flow
```
1. User submits signup form
   → Creates `user` record
   → Creates `account` record (email/password)
   → Creates `verification` record (email verification)
   → Sends verification email

2. User clicks email link
   → Validates `verification` token
   → Updates `user.emailVerified = true`
   → Deletes `verification` record
```

### Sign In Flow
```
1. User submits credentials
   → Validates against `account` table
   → Creates `session` record
   → Generates JWT using `jwks` private key
   → Returns session token

2. User makes authenticated request
   → Validates JWT using `jwks` public key
   → Checks `session` table
   → Loads `user` data
```

### OAuth Flow (Google/GitHub)
```
1. User clicks "Sign in with Google"
   → Redirects to Google
   → Google redirects back with code
   → Exchanges code for tokens
   → Creates/updates `user` record
   → Creates/updates `account` record (OAuth)
   → Creates `session` record
```

### Password Reset Flow
```
1. User requests password reset
   → Creates `verification` record
   → Sends email with reset link

2. User clicks reset link
   → Validates `verification` token
   → Updates `account.password`
   → Deletes `verification` record
```

---

## Summary Table

| Table | Purpose | Key Data | Lifecycle |
|-------|---------|----------|-----------|
| `user` | User identity | Name, email, role, status | Permanent (until deleted) |
| `session` | Active logins | Token, expiration, device info | Temporary (expires or deleted on logout) |
| `account` | Auth methods | Provider, tokens, password hash | Permanent (linked to user) |
| `verification` | Email/password tokens | Token, expiration | Very temporary (minutes to hours) |
| `jwks` | JWT signing keys | Public/private key pair | Long-lived (rotated periodically) |

---

## Why This Design?

### Security Benefits
- ✅ **Separation of concerns** - Each table handles one responsibility
- ✅ **Token isolation** - Verification tokens separate from user data
- ✅ **Session management** - Can revoke individual sessions
- ✅ **Key management** - Cryptographic keys isolated

### Scalability Benefits
- ✅ **Multiple auth methods** - One user, multiple accounts
- ✅ **Multiple sessions** - User logged in on multiple devices
- ✅ **Token cleanup** - Easy to expire/delete temporary tokens
- ✅ **Key rotation** - Can rotate keys without affecting users

### Flexibility Benefits
- ✅ **OAuth support** - Easy to add new providers
- ✅ **Session control** - Admin can see/manage all sessions
- ✅ **Audit trail** - Timestamps on everything
- ✅ **Account linking** - Users can link multiple auth methods

---

## In Your Application

Your app uses:
- **`user`** - For user management, roles, account status
- **`session`** - For maintaining login state
- **`account`** - For email/password and OAuth (Google, GitHub)
- **`verification`** - For email verification and password resets
- **`jwks`** - For JWT token signing (with JWT plugin)

All these tables work together to provide a complete authentication and authorization system! 🔐

