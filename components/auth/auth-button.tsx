"use client"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { LogOut, LogIn, FileText, Users } from "lucide-react"
import { signOut, useSession } from "@/lib/auth-client"
import { clearBetterAuthToken } from "@/lib/better-auth-token"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ThemeToggle } from "../theme/theme-toggle"

const hasAdminRole = (role: string | string[] | undefined) => {
  if (!role) return false
  if (Array.isArray(role)) {
    return role.includes("admin")
  }
  return role === "admin"
}

export default function AuthButton() {
    const { data: session } = useSession()
    const router = useRouter()
    const isAdmin = hasAdminRole(session?.user?.role as string | string[] | undefined)

  const handleSignOut = async () => {
    await signOut({
      fetchOptions: {
        onSuccess: () => {
          clearBetterAuthToken()
          router.push("/")
        },
      },
    })
  }

  if (!session) {
    return <div className="flex items-center gap-2"><ThemeToggle /> <Button asChild variant="outline" size="sm">
      
      <Link href="/sign-in">
        <LogIn className="size-4 mr-2" />
        Sign In
      </Link>
    </Button>
    </div>
  }



  return (
    <div className="flex items-center gap-2">
        <ThemeToggle />
    <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" className="relative h-10 w-10 rounded-full">
        <Avatar className="h-10 w-10">
          <AvatarImage src={session.user.image || undefined} alt={session.user.name || "User"} />
          <AvatarFallback>
            {session.user.name
              ?.split(" ")
              .map((n) => n[0])
              .join("")
              .toUpperCase() || "U"}
          </AvatarFallback>
        </Avatar>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent className="w-56" align="end" forceMount>
      <DropdownMenuLabel className="font-normal">
        <div className="flex flex-col space-y-1">
          <p className="text-sm font-medium leading-none">{session.user.name || "User"}</p>
          <p className="text-xs leading-none text-muted-foreground">{session.user.email}</p>
        </div>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link href="/document-management" className="cursor-pointer">
          <FileText className="mr-2 h-4 w-4" />
          <span>Document Management</span>
        </Link>
      </DropdownMenuItem>
      {isAdmin && (
        <DropdownMenuItem asChild>
          <Link href="/user-management" className="cursor-pointer">
            <Users className="mr-2 h-4 w-4" />
            <span>User Management</span>
          </Link>
        </DropdownMenuItem>
      )}
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer">
        <LogOut className="mr-2 h-4 w-4" />
        <span>Log out</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
  </div>
  )
}