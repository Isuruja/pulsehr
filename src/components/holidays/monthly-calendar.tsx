"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { holidayCategoryMeta, type Holiday } from "@/lib/mock-holidays"

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

interface MonthlyCalendarProps {
  year: number
  month: number // 0-indexed (0 = Jan, 11 = Dec)
  todayIso: string
  selectedDate: string | null
  holidays: Holiday[]
  onSelectDate: (isoDate: string) => void
  onSelectHoliday: (holiday: Holiday) => void
  onPrevMonth: () => void
  onNextMonth: () => void
  onJumpToday: () => void
}

function toIsoDate(year: number, monthZeroIndexed: number, day: number) {
  const mm = String(monthZeroIndexed + 1).padStart(2, "0")
  const dd = String(day).padStart(2, "0")
  return `${year}-${mm}-${dd}`
}

export function MonthlyCalendar({
  year,
  month,
  todayIso,
  selectedDate,
  holidays,
  onSelectDate,
  onSelectHoliday,
  onPrevMonth,
  onNextMonth,
  onJumpToday,
}: MonthlyCalendarProps) {
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  // Convert JS getDay() (0=Sun..6=Sat) to Monday-first index (0=Mon..6=Sun)
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7
  const totalCells = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7

  const holidaysByDate = new Map<string, Holiday[]>()
  for (const holiday of holidays) {
    const existing = holidaysByDate.get(holiday.date) ?? []
    existing.push(holiday)
    holidaysByDate.set(holiday.date, existing)
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold text-navy-900">
            {MONTH_NAMES[month]} {year}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Click any date to view or add holidays
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onJumpToday}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onPrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onNextMonth}
            aria-label="Next month"
          >
            <ChevronRight />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-3 sm:p-4">
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day, idx) => (
            <div
              key={day}
              className={cn(
                "py-1.5 text-xs font-medium",
                idx >= 5 ? "text-muted-foreground" : "text-navy-900"
              )}
            >
              {day}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: totalCells }, (_, index) => {
            const dayNumber = index - firstDayOffset + 1
            const inMonth = dayNumber >= 1 && dayNumber <= daysInMonth
            if (!inMonth) {
              return (
                <div
                  key={`empty-${index}`}
                  className="min-h-14 rounded-lg bg-canvas/40 sm:min-h-24"
                  aria-hidden
                />
              )
            }

            const isoDate = toIsoDate(year, month, dayNumber)
            const dayHolidays = holidaysByDate.get(isoDate) ?? []
            const isToday = isoDate === todayIso
            const isSelected = isoDate === selectedDate
            const isWeekend = index % 7 >= 5

            return (
              <div
                key={isoDate}
                role="button"
                tabIndex={0}
                onClick={() => onSelectDate(isoDate)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    onSelectDate(isoDate)
                  }
                }}
                aria-label={`${MONTH_NAMES[month]} ${dayNumber}, ${year}${
                  dayHolidays.length > 0
                    ? `, ${dayHolidays.length} holiday${dayHolidays.length > 1 ? "s" : ""}`
                    : ""
                }`}
                className={cn(
                  "group flex min-h-14 cursor-pointer flex-col justify-between rounded-lg border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald sm:min-h-24 sm:p-2",
                  isSelected
                    ? "border-emerald bg-accent/60"
                    : isWeekend
                      ? "border-line/80 bg-canvas/55 hover:border-navy-900/25 hover:bg-canvas"
                      : "border-line bg-surface hover:border-navy-900/25 hover:bg-canvas/50"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      "inline-flex size-6 items-center justify-center rounded-full text-xs font-medium",
                      isToday
                        ? "bg-emerald text-white"
                        : isSelected
                          ? "font-semibold text-navy-900"
                          : "text-navy-900"
                    )}
                  >
                    {dayNumber}
                  </span>
                </div>

                {/* Mobile: compact category dots */}
                {dayHolidays.length > 0 ? (
                  <div className="mt-1 flex flex-wrap items-center gap-1 sm:hidden">
                    {dayHolidays.slice(0, 3).map((holiday) => (
                      <span
                        key={holiday.id}
                        className={cn(
                          "size-1.5 rounded-full",
                          holiday.status === "Inactive"
                            ? "bg-muted-ink/40"
                            : holidayCategoryMeta[holiday.category].dotClass
                        )}
                      />
                    ))}
                  </div>
                ) : null}

                {/* Tablet & Desktop: holiday pills */}
                <div className="mt-1 hidden flex-col gap-1 sm:flex">
                  {dayHolidays.slice(0, 2).map((holiday) => {
                    const meta = holidayCategoryMeta[holiday.category]
                    return (
                      <button
                        key={holiday.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onSelectHoliday(holiday)
                        }}
                        title={holiday.name}
                        className={cn(
                          "flex w-full items-center gap-1 truncate rounded border px-1.5 py-0.5 text-left text-[11px] font-medium transition-opacity hover:opacity-85",
                          holiday.status === "Inactive"
                            ? "border-line bg-muted/60 text-muted-foreground line-through"
                            : meta.pillClass
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 shrink-0 rounded-full",
                            holiday.status === "Inactive"
                              ? "bg-muted-ink"
                              : meta.dotClass
                          )}
                          aria-hidden
                        />
                        <span className="truncate">{holiday.name}</span>
                      </button>
                    )
                  })}
                  {dayHolidays.length > 2 ? (
                    <span className="px-1 text-[10px] font-medium text-muted-foreground">
                      +{dayHolidays.length - 2} more
                    </span>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        {/* Category legend */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-xs text-muted-foreground">
          {Object.entries(holidayCategoryMeta).map(([category, meta]) => (
            <span key={category} className="inline-flex items-center gap-1.5">
              <span
                className={cn("size-2 rounded-full", meta.dotClass)}
                aria-hidden
              />
              {meta.label}
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
