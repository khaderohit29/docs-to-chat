import { betterAuth } from 'better-auth';
import { admin, jwt } from 'better-auth/plugins';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db } from '@/lib/db';
import * as schema from '@/lib/db/schema';

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: 'pg',
        schema: {
            user: schema.user,
            session: schema.session,
            account: schema.account,
            verification: schema.verification,
            jwks: schema.jwks,
        },
    }),
    basePath: '/api/auth',
    baseURL: process.env.NEXT_PUBLIC_APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'),
    user: {
        additionalFields: {
            accountStatus: {
                type: 'string',
                input: false,
                required: false,
                defaultValue: 'pending',
            },
        },
    },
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
    plugins: [
        admin(),
        jwt({
            jwks: {
                keyPairConfig: {
                    alg: "RS256",
                },
            },
        }),
    ],
});