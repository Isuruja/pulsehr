import { CalendarCheck2, Clock, HeartPulse, Umbrella } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  LEAVE_TYPE_META,
  type EmployeeLeaveProfile,
  type PaidLeaveType,
} from "@/lib/leave/types"

const balanceIcons: Record<PaidLeaveType, typeof Umbrella> = {
  "Annual Leave": Umbrella,
  "Casual Leave": CalendarCheck2,
  "Medical Leave": HeartPulse,
}

export function LeaveBalanceCards({
  profile,
}: {
  profile: EmployeeLeaveProfile
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {profile.balances.map((item) => {
        const remaining = Math.max(0, item.allocated - item.used - item.pending)
        const usedPct =
          item.allocated > 0
            ? Math.min(100, Math.round((item.used / item.allocated) * 100))
            : 0
        const pendingPct =
          item.allocated > 0
            ? Math.min(
                100 - usedPct,
                Math.round((item.pending / item.allocated) * 100)
              )
            : 0
        const Icon = balanceIcons[item.type]

        return (
          <Card key={item.type}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {item.type}
              </CardTitle>
              <Icon className="size-4 text-muted-foreground" aria-hidden />
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-2xl font-semibold text-navy-900">
                  {remaining}
                  <span className="ml-1 text-sm font-normal text-muted-foreground">
                    days left
                  </span>
                </p>
                <span className="text-xs text-muted-foreground">
                  of {item.allocated}
                </span>
              </div>

              <div
                className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-valuenow={item.used}
                aria-valuemin={0}
                aria-valuemax={item.allocated}
                aria-label={`${item.type} usage`}
              >
                <div
                  className="bg-emerald transition-all"
                  style={{ width: `${usedPct}%` }}
                />
                {pendingPct > 0 ? (
                  <div
                    className="bg-navy-900/40 transition-all"
                    style={{ width: `${pendingPct}%` }}
                  />
                ) : null}
              </div>

              <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground">
                <span>{item.used} used</span>
                <span>
                  {item.pending > 0 ? `${item.pending} pending` : "0 pending"}
                </span>
              </div>
            </CardContent>
          </Card>
        )
      })}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            No-Pay Leave
          </CardTitle>
          <Clock className="size-4 text-muted-foreground" aria-hidden />
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold text-navy-900">
              {profile.noPayDaysUsed}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                days used
              </span>
            </p>
            <span className="text-xs text-muted-foreground">Unpaid</span>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {LEAVE_TYPE_META["No-Pay Leave"].description}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
