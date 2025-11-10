import { auth } from "@/auth"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme/theme-toggle"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import AuthButton from "@/components/auth/auth-button"

export default async function VerificationPendingPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session?.user) {
    redirect("/sign-in")
  }

  if (session.user.accountStatus === "approved") {
    redirect("/")
  }

  return (
    <main className="min-h-screen flex flex-col bg-background">
      <div className="fixed top-4 right-4 z-50">

        <AuthButton />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="max-w-lg space-y-6">
          <h1 className="text-3xl font-semibold tracking-tight">Account Pending Verification</h1>
        
          <div className="rounded-lg border bg-muted/40 p-4 text-sm leading-6">
            <p className="font-medium">Need it sooner?</p>
            <p>
              Reach out to{" "}
              <a href="mailto:quantum@gmail.com" className="underline hover:text-primary">
                quantum@gmail.com
              </a>{" "}
              and include the email address you registered with.
            </p>
          </div>
          <div className="flex flex-col items-center gap-3">
            <Button variant="outline" asChild>
              <a href="/sign-in">Return to Sign In</a>
            </Button>
          </div>
        </div>
      </div>
    </main>
  )
}

