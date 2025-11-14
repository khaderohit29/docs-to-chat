"use client"

import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { UploadCloud, MessageCircle, FileText, Users, ArrowRight } from "lucide-react"
import { useSession } from "@/lib/auth-client"
import AuthButton from "@/components/auth/auth-button"

const hasAdminRole = (role: string | string[] | undefined) => {
  if (!role) return false
  if (Array.isArray(role)) {
    return role.includes("admin")
  }
  return role === "admin"
}

const features = [
  {
    title: "Ingest Documents",
    description: "Upload and process your documents for intelligent analysis and retrieval.",
    icon: UploadCloud,
    href: "/ingest",
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
  },
  {
    title: "Start Chat",
    description: "Interact with your documents using natural language conversations.",
    icon: MessageCircle,
    href: "/chat",
    color: "text-green-500",
    bgColor: "bg-green-500/10",
  },
  {
    title: "Document Management",
    description: "View and manage your uploaded documents.",
    icon: FileText,
    href: "/document-management",
    color: "text-purple-500",
    bgColor: "bg-purple-500/10",
    requiresAuth: true,
  },
  {
    title: "Admin User Management",
    description: "Manage users and their permissions in the system.",
    icon: Users,
    href: "/user-management",
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
    requiresAdmin: true,
  },
]

export default function HomePage() {
  const { data: session } = useSession()
  const isAdmin = hasAdminRole(session?.user?.role as string | string[] | undefined)

  const visibleFeatures = features.filter(
    (feature) =>
      (!feature.requiresAuth || session?.user) &&
      (!feature.requiresAdmin || isAdmin)
  )

  return (
    <main className="min-h-screen flex flex-col">
      {/* Header with Auth */}
      <div className="fixed top-4 right-4 z-50">
        <AuthButton />
      </div>

      {/* Hero Section */}
      <section className="flex-1 flex items-center justify-center container mx-auto px-6 py-16 md:py-24">
        <div className="w-full max-w-5xl">
          {/* Header */}
          <header className="text-center mb-16">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-4">
              Quantum
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mx-auto">
              Quantum Knowledge Hub: Unlock the power of your knowledge, all in one place.
            </p>
          </header>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visibleFeatures.map((feature) => {
              const Icon = feature.icon
              return (
                <Link key={feature.href} href={feature.href} className="block">
                  <Card className="group relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:shadow-primary/5 hover:-translate-y-1 border-2 hover:border-primary/20 cursor-pointer h-full">
                    <CardHeader className="pb-4">
                      <div
                        className={`inline-flex h-12 w-12 items-center justify-center rounded-lg ${feature.bgColor} mb-4 transition-transform duration-300 group-hover:scale-110`}
                      >
                        <Icon className={`h-6 w-6 ${feature.color}`} />
                      </div>
                      <CardTitle className="text-xl font-semibold mb-2">
                        {feature.title}
                      </CardTitle>
                      <CardDescription className="text-sm leading-relaxed">
                        {feature.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                        <span>Get started</span>
                        <ArrowRight className="h-4 w-4 ml-2 transition-transform duration-300 group-hover:translate-x-1" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        </div>
      </section>
    </main>
  )
}
