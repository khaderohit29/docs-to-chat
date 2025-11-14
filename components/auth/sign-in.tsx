"use client"

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useState, Suspense } from "react";
import { Loader2, Key } from "lucide-react";
import { signIn } from "@/lib/auth-client";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const getSafeRedirect = () => {
    const redirectParam = searchParams.get("redirect");
    if (!redirectParam || !redirectParam.startsWith("/")) {
      return "/";
    }
    return redirectParam;
  };

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle className="text-lg md:text-xl">Sign In</CardTitle>
        <CardDescription className="text-xs md:text-sm">
          Enter your email below to login to your account
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          <Button
            variant="outline"
            className="w-full gap-2"
            disabled={loading}
            onClick={async () => {
              await signIn.social(
                {
                  provider: "google",
                  callbackURL: getSafeRedirect()
                },
                {
                  onRequest: (ctx) => {
                    setLoading(true);
                  },
                  onResponse: (ctx) => {
                    setLoading(false);
                  },
                },
              );
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="0.98em" height="1em" viewBox="0 0 256 262">
              <path fill="#4285F4" d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622l38.755 30.023l2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"></path>
              <path fill="#34A853" d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055c-34.523 0-63.824-22.773-74.269-54.25l-1.531.13l-40.298 31.187l-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"></path>
              <path fill="#FBBC05" d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82c0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602z"></path>
              <path fill="#EB4335" d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0C79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"></path>
            </svg>
            Sign in with Google
          </Button>

          <Button
            type="submit"
            className="w-full"
            disabled
            onClick={async () => {
              const redirectTo = getSafeRedirect();
              await signIn.email(
                {
                  email,
                  password
                },
                {
                  onRequest: (ctx) => {
                    setLoading(true);
                  },
                  onResponse: (ctx) => {
                    setLoading(false);
                  },
                  onError: (ctx) => {
                    toast.error(ctx.error.message);
                  },
                  onSuccess: (ctx) => {
                    const status =
                      ctx.data?.user?.accountStatus ??
                      ctx.data?.session?.user?.accountStatus ??
                      "pending";
                    if (status !== "approved") {
                      toast.info("Your account is awaiting approval from an administrator.");
                      router.replace("/verification-pending");
                      return;
                    }
                    router.replace(redirectTo);
                  },
                },
              );
            }}
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <p> Login </p>
            )}
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <Separator />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">Or</span>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <div className="flex items-center gap-2">
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                required
                disabled
                onChange={(e) => {
                  setEmail(e.target.value);
                }}
                value={email}
                className="flex-1"
              />
              <Badge variant="outline">Coming soon</Badge>
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center">
              <Label htmlFor="password">Password</Label>
              <Link
                href="#"
                className="ml-auto inline-block text-sm underline"
              >
                Forgot your password?
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <Input
                id="password"
                type="password"
                placeholder="password"
                autoComplete="password"
                value={password}
                disabled
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1"
              />
              <Badge variant="outline">Coming soon</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="remember"
              disabled
              onClick={() => {
                setRememberMe(!rememberMe);
              }}
            />
            <Label htmlFor="remember">Remember me</Label>
          </div>
        </div>
      </CardContent>
      <CardFooter>
          <div className="flex flex-col items-center w-full border-t pt-4 space-y-2">
            <p className="text-center text-xs text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link
                href="/sign-up"
                className="underline text-primary hover:text-primary/80"
              >
                Sign up
              </Link>
            </p>
           
          </div>
        </CardFooter>
    </Card>
  );
}

export default function SignIn() {
  return (
    <Suspense fallback={
      <Card className="max-w-md">
        <CardHeader>
          <div className="h-6 bg-muted rounded w-24 animate-pulse" />
          <div className="h-4 bg-muted rounded w-48 mt-2 animate-pulse" />
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            <div className="h-10 bg-muted rounded animate-pulse" />
            <div className="h-10 bg-muted rounded animate-pulse" />
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <Separator />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">Or</span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="h-4 bg-muted rounded w-16 animate-pulse" />
              <div className="h-10 bg-muted rounded animate-pulse" />
            </div>
            <div className="space-y-2">
              <div className="h-4 bg-muted rounded w-20 animate-pulse" />
              <div className="h-10 bg-muted rounded animate-pulse" />
            </div>
            <div className="h-5 bg-muted rounded w-32 animate-pulse" />
          </div>
        </CardContent>
        <CardFooter>
          <div className="flex flex-col items-center w-full border-t pt-4 space-y-2">
            <div className="h-4 bg-muted rounded w-48 animate-pulse" />
          </div>
        </CardFooter>
      </Card>
    }>
      <SignInContent />
    </Suspense>
  );
}