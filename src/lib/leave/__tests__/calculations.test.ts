import assert from "node:assert/strict"
import test from "node:test"
import type { Holiday } from "../../mock-holidays"
import {
  calculateScheduleAwareLeaveDays,
  doDateRangesOverlap,
} from "../calculations"

const holidays: Holiday[] = [
  {
    id: "hol-poya",
    name: "Unduvap Full Moon Poya Day",
    date: "2026-12-23",
    category: "Poya Day",
    scope: "All Staff",
    excludeFromAbsence: true,
    status: "Active",
  },
  {
    id: "hol-colombo",
    name: "Colombo HQ Day",
    date: "2026-12-16",
    category: "Company Holiday",
    scope: "Colombo HQ",
    excludeFromAbsence: true,
    status: "Active",
  },
]

test("calculateScheduleAwareLeaveDays excludes weekends and applicable Sri Lankan holidays", () => {
  // Dec 21 (Mon) to Dec 25 (Fri) = 5 weekdays, minus Dec 23 (Unduvap Poya) = 4 working days
  const res = calculateScheduleAwareLeaveDays({
    startDate: "2026-12-21",
    endDate: "2026-12-25",
    holidays,
    location: "Colombo HQ",
    workDays: [1, 2, 3, 4, 5],
  })

  assert.equal(res.totalCalendarDays, 5)
  assert.equal(res.weekendDays, 0)
  assert.equal(res.daysCount, 4)
  assert.deepEqual(res.excludedHolidays, ["Unduvap Full Moon Poya Day"])
})

test("calculateScheduleAwareLeaveDays respects location-scoped holidays and custom work days", () => {
  // Dec 16 is Colombo HQ holiday only
  const colombo = calculateScheduleAwareLeaveDays({
    startDate: "2026-12-16",
    endDate: "2026-12-17",
    holidays,
    location: "Colombo HQ",
    workDays: [1, 2, 3, 4, 5],
  })
  assert.equal(colombo.daysCount, 1)
  assert.deepEqual(colombo.excludedHolidays, ["Colombo HQ Day"])

  const kandy = calculateScheduleAwareLeaveDays({
    startDate: "2026-12-16",
    endDate: "2026-12-17",
    holidays,
    location: "Kandy Branch",
    workDays: [1, 2, 3, 4, 5],
  })
  assert.equal(kandy.daysCount, 2)
  assert.deepEqual(kandy.excludedHolidays, [])
})

test("doDateRangesOverlap detects inclusive overlaps", () => {
  assert.equal(
    doDateRangesOverlap("2026-12-10", "2026-12-12", "2026-12-12", "2026-12-14"),
    true
  )
  assert.equal(
    doDateRangesOverlap("2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14"),
    false
  )
})
