import SignIn from "@/components/(auth)/sign-in"
import { ThemeToggle } from "@/components/theme/theme-toggle"

export default function SignInPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="fixed top-4 right-4 z-50">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <SignIn />
      </div>
    </main>
  )
}



