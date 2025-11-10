import { createAuthClient } from "better-auth/react";
import { adminClient, inferAdditionalFields } from "better-auth/client/plugins";
import type { auth } from "@/auth";
import { clearBetterAuthToken, setBetterAuthToken } from "./better-auth-token";

export const authClient = createAuthClient({
    baseURL: process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'),
    basePath: '/api/auth',
    fetchOptions: {
        credentials: "include",
        onSuccess: (ctx) => {
            const jwt = ctx.response.headers.get("set-auth-jwt");
            if (jwt) {
                setBetterAuthToken(jwt);
            }
        },
        onError: (ctx) => {
            if (ctx.response?.status === 401) {
                clearBetterAuthToken();
            }
        },
    },
    plugins: [
        adminClient(),
        inferAdditionalFields<typeof auth>(),
    ],
});

export const {
    signIn,
    signOut,
    signUp,
    useSession
} = authClient;