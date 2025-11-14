"use client"

import { useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  UserCheck,
  Shield,
  Activity,
  Calendar,
} from "lucide-react"
import type { User, UserStatisticsResponse } from "@/lib/hooks/api"

interface UserMetricsProps {
  users: User[]
  statistics?: UserStatisticsResponse
  isLoading?: boolean
}

export function UserMetrics({ users, statistics, isLoading }: UserMetricsProps) {
  const metrics = useMemo(() => {
    const total = users.length
    const approved = users.filter((u) => u.accountStatus === "approved").length
    const pending = users.filter((u) => u.accountStatus === "pending").length
    const suspended = users.filter((u) => u.accountStatus === "suspended").length

    // Role distribution
    const admins = users.filter((u) => {
      const role = Array.isArray(u.role) ? u.role[0] : u.role
      return role === "admin"
    }).length
    const regularUsers = total - admins

    // Email verification
    const verified = users.filter((u) => u.emailVerified).length
    const unverified = total - verified

    // Recent users (last 30 days)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const recentUsers = users.filter((u) => {
      const createdAt = new Date(u.createdAt)
      return createdAt >= thirtyDaysAgo
    }).length

    return {
      total,
      approved,
      pending,
      suspended,
      admins,
      regularUsers,
      verified,
      unverified,
      recentUsers,
      activeSessions: statistics?.activeSessions || 0,
      totalSessions: statistics?.totalSessions || 0,
    }
  }, [users, statistics])

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="space-y-0 pb-2">
              <div className="h-4 w-24 bg-muted animate-pulse rounded" />
            </CardHeader>
            <CardContent>
              <div className="h-8 w-16 bg-muted animate-pulse rounded mb-2" />
              <div className="h-3 w-32 bg-muted animate-pulse rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Main Stats Row - More Compact */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {/* Total Users - More Compact */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-baseline gap-3 mb-2">
              <div className="text-2xl font-bold">{metrics.total}</div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default" className="text-xs h-5">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  {metrics.approved}
                </Badge>
                {metrics.pending > 0 && (
                  <Badge variant="secondary" className="text-xs h-5">
                    <Clock className="h-3 w-3 mr-1" />
                    {metrics.pending}
                  </Badge>
                )}
                {metrics.suspended > 0 && (
                  <Badge variant="destructive" className="text-xs h-5">
                    <AlertCircle className="h-3 w-3 mr-1" />
                    {metrics.suspended}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>{metrics.verified} verified</span>
              <span>•</span>
              <span>{metrics.recentUsers} new (30d)</span>
              {metrics.admins > 0 && (
                <>
                  <span>•</span>
                  <span>{metrics.admins} admin{metrics.admins !== 1 ? 's' : ''}</span>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Active Sessions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-xl font-bold">{metrics.activeSessions}</div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {metrics.totalSessions > 0
                ? `${((metrics.activeSessions / metrics.totalSessions) * 100).toFixed(0)}% of total`
                : "No sessions"}
            </p>
          </CardContent>
        </Card>

        {/* Role Distribution */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">Roles</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-xl font-bold">{metrics.admins}</div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Admins • {metrics.regularUsers} Users
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown - More Compact */}
      <div className="grid gap-3 md:grid-cols-3">
        {/* Status Distribution */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Approved</span>
                <Badge variant="default" className="text-xs h-5">
                  {metrics.approved}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Pending</span>
                <Badge variant="secondary" className="text-xs h-5">
                  {metrics.pending}
                </Badge>
              </div>
              {metrics.suspended > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Suspended</span>
                  <Badge variant="destructive" className="text-xs h-5">
                    {metrics.suspended}
                  </Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Email Verification */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">Verification</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Verified</span>
                <Badge variant="default" className="text-xs h-5">
                  {metrics.verified}
                </Badge>
              </div>
              {metrics.unverified > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Unverified</span>
                  <Badge variant="outline" className="text-xs h-5">
                    {metrics.unverified}
                  </Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1.5">
            <CardTitle className="text-sm font-medium">Activity</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">New (30d)</span>
                <Badge variant="secondary" className="text-xs h-5">
                  {metrics.recentUsers}
                </Badge>
              </div>
              {metrics.total > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Growth</span>
                  <Badge variant="outline" className="text-xs h-5">
                    {((metrics.recentUsers / metrics.total) * 100).toFixed(1)}%
                  </Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

