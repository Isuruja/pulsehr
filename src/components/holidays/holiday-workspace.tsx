"use client"

import { useMemo, useState, useTransition } from "react"
import {
  AlertCircle,
  Building2,
  CalendarDays,
  Moon,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react"
import { cn } from "cn"
import {
  createHolidayAction,
  syncSriLankanHolidaysAction,
  toggleHolidayStatusAction,
  updateHolidayAction,
} from "@/app/actions/holiday-management"
import { PageHeader, SectionLabel } from "@/components/shell/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Status } from "@/components/ui/status"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  HolidayFormDialog,
  type HolidayFormValues,
} from "@/components/holidays/holiday-form-dialog"
import { MonthlyCalendar } from "@/components/holidays/monthly-calendar"
import {
  availableYears,
  holidayCategories,
  holidayCategoryMeta,
  type Holiday,
  type HolidayCategory,
} from "@/lib/mock-holidays"

function formatShortDate(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number)
  const date = new Date(y, m - 1, d)
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function formatDayBadge(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number)
  const date = new Date(y, m - 1, d)
  return {
    month: date.toLocaleDateString("en-US", { month: "short" }),
    day: String(d).padStart(2, "0"),
    weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
  }
}

export function HolidayWorkspace({
  initialHolidays,
  todayIso,
  canManageHolidays,
  initialError,
}: {
  initialHolidays: Holiday[]
  todayIso: string
  canManageHolidays: boolean
  initialError?: string | null
}) {
  const [defaultYear, defaultMonth] = useMemo(() => {
    const [y, m] = todayIso.split("-").map(Number)
    return [y || 2026, (m ? m - 1 : 11)]
  }, [todayIso])

  const [holidays, setHolidays] = useState<Holiday[]>(initialHolidays)
  const [selectedYear, setSelectedYear] = useState<number>(defaultYear)
  const [selectedMonth, setSelectedMonth] = useState<number>(defaultMonth)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState<HolidayCategory | "All">(
    "All"
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [showInactive, setShowInactive] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null)
  const [feedback, setFeedback] = useState<{
    type: "error" | "success"
    message: string
  } | null>(initialError ? { type: "error", message: initialError } : null)
  const [isPending, startTransition] = useTransition()

  const yearOptions = useMemo(() => {
    const years = new Set<number>(availableYears)
    for (const h of holidays) {
      const y = Number(h.date.slice(0, 4))
      if (!Number.isNaN(y)) years.add(y)
    }
    return Array.from(years).sort((a, b) => a - b)
  }, [holidays])

  const yearHolidays = useMemo(() => {
    const prefix = `${selectedYear}-`
    return holidays
      .filter((h) => h.date.startsWith(prefix))
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [holidays, selectedYear])

  const filteredYearHolidays = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return yearHolidays.filter((h) => {
      if (!showInactive && h.status === "Inactive") return false
      if (categoryFilter !== "All" && h.category !== categoryFilter) return false
      if (
        query &&
        !h.name.toLowerCase().includes(query) &&
        !(h.description ?? "").toLowerCase().includes(query) &&
        !h.category.toLowerCase().includes(query)
      ) {
        return false
      }
      return true
    })
  }, [yearHolidays, showInactive, categoryFilter, searchQuery])

  const activeYearStats = useMemo(() => {
    const active = yearHolidays.filter((h) => h.status === "Active")
    return {
      total: active.length,
      publicHolidays: active.filter((h) => h.category === "Public Holiday")
        .length,
      poyaDays: active.filter((h) => h.category === "Poya Day").length,
      companyAndFestivals: active.filter(
        (h) => h.category === "Company Holiday" || h.category === "Festival"
      ).length,
    }
  }, [yearHolidays])

  const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-`

  const sidePanelHolidays = useMemo(() => {
    if (selectedDate) {
      return filteredYearHolidays.filter((h) => h.date === selectedDate)
    }
    return filteredYearHolidays.filter((h) => h.date.startsWith(monthPrefix))
  }, [filteredYearHolidays, selectedDate, monthPrefix])

  function handleYearChange(newYear: number) {
    setSelectedYear(newYear)
    setSelectedDate(null)
  }

  function handlePrevMonth() {
    setSelectedDate(null)
    if (selectedMonth === 0) {
      setSelectedMonth(11)
      setSelectedYear((y) => y - 1)
    } else {
      setSelectedMonth((m) => m - 1)
    }
  }

  function handleNextMonth() {
    setSelectedDate(null)
    if (selectedMonth === 11) {
      setSelectedMonth(0)
      setSelectedYear((y) => y + 1)
    } else {
      setSelectedMonth((m) => m + 1)
    }
  }

  function handleJumpToday() {
    setSelectedYear(defaultYear)
    setSelectedMonth(defaultMonth)
    setSelectedDate(todayIso)
  }

  function openAddModal(dateOverride?: string) {
    if (!canManageHolidays) return
    setEditingHoliday(null)
    if (dateOverride) {
      setSelectedDate(dateOverride)
    }
    setFormOpen(true)
  }

  function openEditModal(holiday: Holiday) {
    if (!canManageHolidays) return
    setEditingHoliday(holiday)
    setFormOpen(true)
  }

  function handleFormSubmit(values: HolidayFormValues) {
    setFeedback(null)
    startTransition(async () => {
      if (editingHoliday) {
        const res = await updateHolidayAction({
          id: editingHoliday.id,
          name: values.name,
          date: values.date,
          category: values.category,
          scope: values.scope,
          excludeFromAbsence: values.excludeFromAbsence,
          description: values.description,
        })
        if (!res.ok) {
          setFeedback({ type: "error", message: res.error })
          return
        }
        setHolidays((prev) =>
          prev.map((item) => (item.id === res.data.id ? res.data : item))
        )
        setFeedback({
          type: "success",
          message: `Updated "${res.data.name}".`,
        })
      } else {
        const res = await createHolidayAction({
          name: values.name,
          date: values.date,
          category: values.category,
          scope: values.scope,
          excludeFromAbsence: values.excludeFromAbsence,
          description: values.description,
        })
        if (!res.ok) {
          setFeedback({ type: "error", message: res.error })
          return
        }
        setHolidays((prev) => [...prev, res.data])
        const [y, m] = values.date.split("-").map(Number)
        if (!Number.isNaN(y) && !Number.isNaN(m)) {
          setSelectedYear(y)
          setSelectedMonth(m - 1)
          setSelectedDate(values.date)
        }
        setFeedback({
          type: "success",
          message: `Added "${res.data.name}" to the holiday calendar.`,
        })
      }
      setFormOpen(false)
      setEditingHoliday(null)
    })
  }

  function handleToggleStatus(holiday: Holiday) {
    if (!canManageHolidays) return
    setFeedback(null)
    const nextStatus = holiday.status === "Active" ? "Inactive" : "Active"
    startTransition(async () => {
      const res = await toggleHolidayStatusAction({
        id: holiday.id,
        nextStatus,
      })
      if (!res.ok) {
        setFeedback({ type: "error", message: res.error })
        return
      }
      setHolidays((prev) =>
        prev.map((item) => (item.id === res.data.id ? res.data : item))
      )
      setFeedback({
        type: "success",
        message: `"${res.data.name}" marked ${res.data.status}.`,
      })
    })
  }

  function handleSyncSriLankanCalendar() {
    if (!canManageHolidays) return
    setFeedback(null)
    startTransition(async () => {
      const res = await syncSriLankanHolidaysAction(selectedYear)
      if (!res.ok) {
        setFeedback({ type: "error", message: res.error })
        return
      }
      setHolidays(res.data.holidays)
      setFeedback({
        type: "success",
        message:
          res.data.insertedCount > 0
            ? `Synced ${res.data.insertedCount} Sri Lankan statutory/Poya holiday(s) for ${selectedYear}.`
            : `All standard Sri Lankan holidays for ${selectedYear} are already configured.`,
      })
    })
  }

  const defaultModalDate =
    selectedDate ??
    `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-15`

  const currentMonthLabel = new Date(
    selectedYear,
    selectedMonth,
    1
  ).toLocaleDateString("en-US", { month: "long", year: "numeric" })

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        title="Holiday Calendar"
        description="Sri Lankan public holidays, Poya days, festivals, and company closures excluded from absence calculations."
        action={
          canManageHolidays ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleSyncSriLankanCalendar}
                disabled={isPending}
              >
                <RefreshCw className={cn("size-4", isPending && "animate-spin")} />
                Sync Sri Lankan Holidays
              </Button>
              <Button
                type="button"
                onClick={() => openAddModal()}
                disabled={isPending}
              >
                <Plus />
                Add holiday
              </Button>
            </div>
          ) : undefined
        }
      />

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm",
            feedback.type === "error"
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "border-emerald/30 bg-emerald/10 text-emerald-hover"
          )}
        >
          <span className="flex items-center gap-2">
            {feedback.type === "error" ? (
              <AlertCircle className="size-4 shrink-0" />
            ) : null}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Year summary KPI strip */}
      <section aria-label={`${selectedYear} holiday summary`}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active in {selectedYear}
              </CardTitle>
              <CalendarDays className="size-4 text-emerald" aria-hidden />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-navy-900">
                {activeYearStats.total}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Scheduled holidays
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Public Holidays
              </CardTitle>
              <Sparkles className="size-4 text-navy-900" aria-hidden />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-navy-900">
                {activeYearStats.publicHolidays}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Statutory &amp; bank
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Poya Days
              </CardTitle>
              <Moon className="size-4 text-amber-600" aria-hidden />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-navy-900">
                {activeYearStats.poyaDays}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Full moon observances
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Company &amp; Festivals
              </CardTitle>
              <Building2 className="size-4 text-emerald" aria-hidden />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-navy-900">
                {activeYearStats.companyAndFestivals}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Cultural &amp; HQ closures
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Filters bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="w-full sm:w-32">
              <label htmlFor="holiday-year-select" className="sr-only">
                Select year
              </label>
              <NativeSelect
                id="holiday-year-select"
                value={selectedYear}
                onChange={(e) => handleYearChange(Number(e.target.value))}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="w-full sm:w-48">
              <label htmlFor="holiday-category-select" className="sr-only">
                Filter by category
              </label>
              <NativeSelect
                id="holiday-category-select"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(
                    e.target.value as HolidayCategory | "All"
                  )
                }
              >
                <option value="All">All categories</option>
                {holidayCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search holidays..."
                className="pl-8"
                aria-label="Search holidays"
              />
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="size-4 rounded border-input accent-emerald"
            />
            <span>Show inactive</span>
          </label>
        </CardContent>
      </Card>

      {/* Main Calendar + Month/Day Details */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 xl:col-span-8">
          <MonthlyCalendar
            year={selectedYear}
            month={selectedMonth}
            todayIso={todayIso}
            selectedDate={selectedDate}
            holidays={filteredYearHolidays}
            onSelectDate={(iso) =>
              setSelectedDate((prev) => (prev === iso ? null : iso))
            }
            onSelectHoliday={(holiday) => openEditModal(holiday)}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onJumpToday={handleJumpToday}
          />
        </div>

        <div className="lg:col-span-5 xl:col-span-4">
          <Card className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-line pb-4">
              <div className="min-w-0">
                <CardTitle className="text-base font-semibold text-navy-900">
                  {selectedDate
                    ? formatShortDate(selectedDate)
                    : currentMonthLabel}
                </CardTitle>
                <CardDescription>
                  {selectedDate
                    ? "Holidays scheduled on selected date"
                    : `${sidePanelHolidays.length} holiday${
                        sidePanelHolidays.length === 1 ? "" : "s"
                      } this month`}
                </CardDescription>
              </div>
              {selectedDate ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedDate(null)}
                >
                  <X />
                  Full month
                </Button>
              ) : null}
            </CardHeader>

            <CardContent className="flex flex-col gap-3 p-4">
              {selectedDate && canManageHolidays ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-center"
                  onClick={() => openAddModal(selectedDate)}
                >
                  <Plus />
                  Add holiday on {formatShortDate(selectedDate)}
                </Button>
              ) : null}

              {sidePanelHolidays.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line bg-canvas/50 px-4 py-8 text-center">
                  <p className="text-sm font-medium text-navy-900">
                    No holidays found
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedDate
                      ? "No holidays match your filters on this date."
                      : "Try clearing your category filter or add a holiday for this month."}
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-3">
                  {sidePanelHolidays.map((holiday) => {
                    const badge = formatDayBadge(holiday.date)
                    const meta = holidayCategoryMeta[holiday.category]
                    return (
                      <li
                        key={holiday.id}
                        className={cn(
                          "rounded-lg border border-line bg-surface p-3 transition-colors",
                          holiday.status === "Inactive" && "opacity-70"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex w-12 shrink-0 flex-col items-center rounded-md border border-line bg-canvas py-1.5 text-center">
                            <span className="text-[10px] font-medium uppercase text-muted-foreground">
                              {badge.month}
                            </span>
                            <span className="text-base font-semibold leading-tight text-navy-900">
                              {badge.day}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {badge.weekday}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-semibold text-navy-900">
                                {holiday.name}
                              </h3>
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className={meta.badgeClass}
                              >
                                {meta.label}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {holiday.scope}
                              </span>
                            </div>

                            {holiday.description ? (
                              <p className="mt-1.5 text-xs text-muted-foreground">
                                {holiday.description}
                              </p>
                            ) : null}

                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                              <Status
                                tone={
                                  holiday.status === "Active"
                                    ? "positive"
                                    : "neutral"
                                }
                                className="text-xs"
                              >
                                {holiday.status}
                                {holiday.excludeFromAbsence
                                  ? " · Excludes absence"
                                  : ""}
                              </Status>

                              {canManageHolidays ? (
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    disabled={isPending}
                                    onClick={() => openEditModal(holiday)}
                                  >
                                    <Pencil />
                                    Edit
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    disabled={isPending}
                                    onClick={() => handleToggleStatus(holiday)}
                                  >
                                    <Power />
                                    {holiday.status === "Active"
                                      ? "Deactivate"
                                      : "Activate"}
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Full Year Holiday Directory Table */}
      <Card>
        <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SectionLabel>{selectedYear} Holiday Directory</SectionLabel>
            <CardDescription>
              {filteredYearHolidays.length} holiday
              {filteredYearHolidays.length === 1 ? "" : "s"} matching current
              filters
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Date</TableHead>
                  <TableHead>Holiday</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Applies To</TableHead>
                  <TableHead>Absence Rule</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredYearHolidays.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No holidays match the selected year or filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredYearHolidays.map((holiday) => {
                    const meta = holidayCategoryMeta[holiday.category]
                    return (
                      <TableRow key={holiday.id}>
                        <TableCell className="pl-5 font-medium whitespace-nowrap text-navy-900">
                          {formatShortDate(holiday.date)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-navy-900">
                            {holiday.name}
                          </div>
                          {holiday.description ? (
                            <div className="max-w-xs truncate text-xs text-muted-foreground">
                              {holiday.description}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={meta.badgeClass}>
                            {meta.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {holiday.scope}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {holiday.excludeFromAbsence
                            ? "Excluded from absence"
                            : "Standard day"}
                        </TableCell>
                        <TableCell>
                          <Status
                            tone={
                              holiday.status === "Active"
                                ? "positive"
                                : "neutral"
                            }
                          >
                            {holiday.status}
                          </Status>
                        </TableCell>
                        <TableCell className="pr-5 text-right">
                          {canManageHolidays ? (
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isPending}
                                onClick={() => openEditModal(holiday)}
                              >
                                <Pencil />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isPending}
                                onClick={() => handleToggleStatus(holiday)}
                              >
                                {holiday.status === "Active"
                                  ? "Deactivate"
                                  : "Activate"}
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              View only
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <HolidayFormDialog
        open={formOpen}
        holiday={editingHoliday}
        defaultDate={defaultModalDate}
        onClose={() => {
          setFormOpen(false)
          setEditingHoliday(null)
        }}
        onSubmit={handleFormSubmit}
      />
    </div>
  )
}
