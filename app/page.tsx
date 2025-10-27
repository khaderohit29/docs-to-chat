import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { UploadCloud, MessageCircle } from "lucide-react"
import { ThemeToggle } from "@/components/theme/theme-toggle"

export default function HomePage() {
  return (
    <main className="min-h-screen">
      {/* Theme Toggle */}
      <div className="fixed top-4 right-4 z-50">
        <ThemeToggle />
      </div>

      <section className="container mx-auto px-6 py-16 md:py-24">
        {/* Header */}
        <header className="text-center max-w-3xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-balance">Quantum</h1>
          <p className="mt-4 text-base md:text-lg text-muted-foreground text-pretty">
            Your intelligent document processing and chat assistant
          </p>

          {/* Actions */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button asChild className="w-full sm:w-auto">
              <Link href="/ingest">
                <UploadCloud className="size-4 mr-2" aria-hidden="true" />
                Ingest Documents
              </Link>
            </Button>
            <Button asChild variant="secondary" className="w-full sm:w-auto">
              <Link href="/chat">
                <MessageCircle className="size-4 mr-2" aria-hidden="true" />
                Start Chat
              </Link>
            </Button>
          </div>
        </header>

        {/* Features */}
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card className="transition-colors hover:border-primary/30">
            <CardHeader className="space-y-1">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-secondary">
                <UploadCloud className="size-5 text-primary" aria-hidden="true" />
              </div>
              <CardTitle className="text-xl">Ingest Documents</CardTitle>
              <CardDescription>
                Upload and process your documents for intelligent analysis and retrieval.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline">
                <Link href="/ingest">Get started</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="transition-colors hover:border-primary/30">
            <CardHeader className="space-y-1">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-secondary">
                <MessageCircle className="size-5 text-primary" aria-hidden="true" />
              </div>
              <CardTitle className="text-xl">Start Chat</CardTitle>
              <CardDescription>Interact with your documents using natural language conversations.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline">
                <Link href="/chat">Open chat</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  )
}
