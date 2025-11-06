import { betterAuth } from 'better-auth';
import { Pool } from 'pg';

// Create database connection pool
const pool = process.env.DATABASE_URL
    ? new Pool({
          connectionString: process.env.DATABASE_URL,
          ssl: process.env.DATABASE_URL.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined,
      })
    : undefined;

export const auth = betterAuth({
    database: pool,
    basePath: '/api/auth',
    baseURL: process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'),
    emailAndPassword: {
        enabled: true,
        async sendResetPassword({ user, url, token }, request) {
            // Send an email to the user with a link to reset their password
            // TODO: Implement email sending service
            console.log('Password reset requested for:', user.email);
            console.log('Reset URL:', url);
        },
    },
    socialProviders: {
        ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && {
            google: {
                clientId: process.env.GOOGLE_CLIENT_ID,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET
            }
        }),
        ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && {
            github: {
                clientId: process.env.GITHUB_CLIENT_ID,
                clientSecret: process.env.GITHUB_CLIENT_SECRET
            }
        })
    },
});