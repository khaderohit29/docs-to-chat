"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useSession } from "@/lib/auth-client"
import { Plus, Users, Loader2, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import AuthButton from "@/components/auth/auth-button"
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  useUpdateUserRole,
  useUpdateUserStatus,
  useDeleteUser,
  useUpdateUserPassword,
  useUserStatistics,
  type User,
} from "@/lib/hooks/api"
import { UserMetrics } from "../../components/dashboard/user-metrics"
import { UserTable } from "../../components/dashboard/user-table"

const STATUS_OPTIONS = ["pending", "approved", "suspended"] as const

interface UserFormData {
  name: string
  email: string
  password: string
  role: string
  accountStatus: string
}

const normalizeRole = (role: User["role"]) => {
  if (Array.isArray(role)) {
    return role[0] || "user"
  }
  return role || "user"
}

const normalizeStatus = (status?: string | null) => status || "pending"

const getStatusBadgeVariant = (status?: string | null) => {
  switch (status) {
    case "approved":
      return "default" as const
    case "suspended":
      return "destructive" as const
    case "pending":
    default:
      return "outline" as const
  }
}

const formatStatusLabel = (status?: string | null) => {
  if (!status) return "Pending"
  return status.charAt(0).toUpperCase() + status.slice(1)
}

const hasAdminRole = (role: User["role"] | undefined) => {
  if (!role) return false
  if (Array.isArray(role)) {
    return role.includes("admin")
  }
  return role === "admin"
}

export default function AdminPage() {
  const { data: session } = useSession()
  const isAdmin = hasAdminRole(session?.user?.role as string | string[] | undefined)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [formData, setFormData] = useState<UserFormData>({
    name: "",
    email: "",
    password: "",
    role: "user",
    accountStatus: "pending",
  })

  // TanStack Query hooks
  const { data: usersResponse, isLoading: loading, error: usersError, refetch: refetchUsers } = useUsers()
  const { data: statisticsResponse, refetch: refetchStatistics } = useUserStatistics()
  const createUserMutation = useCreateUser()
  const updateUserMutation = useUpdateUser()
  const updateUserRoleMutation = useUpdateUserRole()
  const updateUserStatusMutation = useUpdateUserStatus()
  const deleteUserMutation = useDeleteUser()
  const updateUserPasswordMutation = useUpdateUserPassword()

  // Normalize users data
  const rawUsers: User[] = usersResponse?.data?.users || usersResponse?.users || []
  const users: User[] = rawUsers.map((user) => ({
    ...user,
    role: normalizeRole(user.role),
    accountStatus: normalizeStatus(user.accountStatus ?? null),
  }))

  // Handle errors
  useEffect(() => {
    if (usersError) {
      console.error("Error fetching users:", usersError)
      toast.error("Failed to load users")
    }
  }, [usersError])

  const handleCreateUser = async () => {
    if (!formData.email || !formData.password || !formData.name) {
      toast.error("Please fill in all required fields")
      return
    }

    if (!STATUS_OPTIONS.includes(formData.accountStatus as (typeof STATUS_OPTIONS)[number])) {
      toast.error("Select a valid account status")
      return
    }

    const roleValue: "user" | "admin" | ("user" | "admin")[] = formData.role === "admin" ? "admin" : "user"
    
    createUserMutation.mutate(
      {
        email: formData.email,
        password: formData.password,
        name: formData.name,
        role: roleValue,
        data: {
          accountStatus: formData.accountStatus,
        },
      },
      {
        onSuccess: () => {
          toast.success("User created successfully")
          setIsCreateDialogOpen(false)
          setFormData({ name: "", email: "", password: "", role: "user", accountStatus: "pending" })
        },
        onError: (error) => {
          console.error("Error creating user:", error)
          toast.error(error?.message || "Failed to create user")
        },
      }
    )
  }

  const handleEditUser = async () => {
    if (!selectedUser || !formData.email || !formData.name) {
      toast.error("Please fill in all required fields")
      return
    }

    try {
      // Update password if provided
      if (formData.password) {
        await updateUserPasswordMutation.mutateAsync({
          userId: selectedUser.id,
          newPassword: formData.password,
        })
      }

      // Update role if changed
      if (formData.role !== normalizeRole(selectedUser.role)) {
        await updateUserRoleMutation.mutateAsync({
          userId: selectedUser.id,
          role: formData.role,
        })
      }

      // Update basic user info
      await updateUserMutation.mutateAsync({
        userId: selectedUser.id,
        name: formData.name,
        email: formData.email,
        accountStatus: formData.accountStatus,
      })

      toast.success("User updated successfully")
      setIsEditDialogOpen(false)
      setSelectedUser(null)
      setFormData({ name: "", email: "", password: "", role: "user", accountStatus: "pending" })
    } catch (error: unknown) {
      console.error("Error updating user:", error)
      const errorMessage = error instanceof Error ? error.message : "Failed to update user";
      toast.error(errorMessage)
    }
  }

  const handleDeleteUser = () => {
    if (!selectedUser) return

    deleteUserMutation.mutate(selectedUser.id, {
      onSuccess: () => {
        toast.success("User deleted successfully")
        setIsDeleteDialogOpen(false)
        setSelectedUser(null)
      },
      onError: (error) => {
        console.error("Error deleting user:", error)
        toast.error(error?.message || "Failed to delete user")
      },
    })
  }

  const openEditDialog = (user: User) => {
    setSelectedUser(user)
    setFormData({
      name: user.name || "",
      email: user.email,
      password: "",
      role: normalizeRole(user.role),
      accountStatus: normalizeStatus(user.accountStatus),
    })
    setIsEditDialogOpen(true)
  }

  const openDeleteDialog = (user: User) => {
    setSelectedUser(user)
    setIsDeleteDialogOpen(true)
  }

  const handleRoleChange = async (userId: string, newRole: string) => {
    updateUserRoleMutation.mutate(
      { userId, role: newRole },
      {
        onSuccess: () => {
          toast.success("Role updated successfully")
        },
        onError: (error) => {
          console.error("Error updating role:", error)
          toast.error("Failed to update role")
        },
      }
    )
  }

  const handleStatusChange = async (userId: string, newStatus: string) => {
    updateUserStatusMutation.mutate(
      { userId, status: newStatus },
      {
        onSuccess: () => {
          toast.success("Status updated successfully")
        },
        onError: (error) => {
          console.error("Error updating status:", error)
          toast.error("Failed to update status")
        },
      }
    )
  }

  if (!session?.user) {
    return (
      <div className="container mx-auto px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>You need to be logged in to access this page.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="container mx-auto px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Insufficient Permissions</CardTitle>
            <CardDescription>This area is restricted to administrators.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-medium tracking-tight flex items-center gap-2">
              <Users className="h-8 w-8" />
              User Management
            </h1>
            <p className="text-muted-foreground mt-2">
              Comprehensive overview and management of all users in the system
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                refetchUsers()
                refetchStatistics()
                toast.success("Refreshing users...")
              }}
              disabled={loading}
              title="Refresh users"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add User
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Create New User</DialogTitle>
                <DialogDescription>
                  Add a new user to the system. All fields are required.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="create-name">Name</Label>
                  <Input
                    id="create-name"
                    placeholder="John Doe"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="create-email">Email</Label>
                  <Input
                    id="create-email"
                    type="email"
                    placeholder="user@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="create-password">Password</Label>
                  <Input
                    id="create-password"
                    type="password"
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                </div>
                <div className="flex items-center gap-2">
                <div className="grid gap-2">
                  <Label htmlFor="create-role">Role</Label>
                  <Select
                    value={formData.role}
                    onValueChange={(value) => setFormData({ ...formData, role: value })}
                  >
                    <SelectTrigger id="create-role">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="create-status">Account Status</Label>
                  <Select
                    value={formData.accountStatus}
                    onValueChange={(value) => setFormData({ ...formData, accountStatus: value })}
                  >
                    <SelectTrigger id="create-status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((status) => (
                        <SelectItem key={status} value={status}>
                          {formatStatusLabel(status)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setIsCreateDialogOpen(false)}
                  disabled={createUserMutation.isPending}
                >
                  Cancel
                </Button>
                <Button onClick={handleCreateUser} disabled={createUserMutation.isPending}>
                  {createUserMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    "Create User"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <AuthButton />
          </div>
        </div>

        {/* User Metrics */}
        <UserMetrics
          users={users}
          statistics={statisticsResponse}
          isLoading={loading}
        />

        {/* User Table */}
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Users</CardTitle>
            <CardDescription>
              Search and manage all users in the system
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UserTable
              users={users}
              isLoading={loading}
              onEdit={openEditDialog}
              onDelete={openDeleteDialog}
              onRoleChange={handleRoleChange}
              onStatusChange={handleStatusChange}
            />
          </CardContent>
        </Card>
      </div>

      {/* Edit User Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user information. Leave password empty to keep it unchanged.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                placeholder="John Doe"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                placeholder="user@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-password">New Password (optional)</Label>
              <Input
                id="edit-password"
                type="password"
                placeholder="Leave empty to keep current password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-role">Role</Label>
              <Select
                value={formData.role}
                onValueChange={(value) => setFormData({ ...formData, role: value })}
              >
                <SelectTrigger id="edit-role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-status">Account Status</Label>
              <Select
                value={formData.accountStatus}
                onValueChange={(value) => setFormData({ ...formData, accountStatus: value })}
              >
                <SelectTrigger id="edit-status">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {formatStatusLabel(status)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsEditDialogOpen(false)}
              disabled={
                updateUserMutation.isPending ||
                updateUserRoleMutation.isPending ||
                updateUserPasswordMutation.isPending
              }
            >
              Cancel
            </Button>
            <Button
              onClick={handleEditUser}
              disabled={
                updateUserMutation.isPending ||
                updateUserRoleMutation.isPending ||
                updateUserPasswordMutation.isPending
              }
            >
              {updateUserMutation.isPending ||
              updateUserRoleMutation.isPending ||
              updateUserPasswordMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update User"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete User Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this user? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="py-4">
              <div className="rounded-lg border p-4 bg-muted/50">
                <div className="font-medium">{selectedUser.name || "No name"}</div>
                <div className="text-sm text-muted-foreground">{selectedUser.email}</div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
              disabled={deleteUserMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteUser}
              disabled={deleteUserMutation.isPending}
            >
              {deleteUserMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete User"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

