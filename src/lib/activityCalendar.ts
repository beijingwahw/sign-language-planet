const DAY_LABELS = ['一', '二', '三', '四', '五', '六', '日']

export function localDay(date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isCalendarDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  if (year < 1 || month < 1 || month > 12 || day < 1) return false
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const limits = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day <= limits[month - 1]
}

function dayOffset(today: Date, offset: number): string {
  const date = new Date(today)
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return localDay(date)
}

// All week visuals, aggregate counts and streaks use one local calendar snapshot.
// A legitimate future date can result from travel or clock changes; preserve it
// in storage but do not credit it before the corresponding local calendar day.
export function summarizeActivityCalendar(activityDates: readonly string[], today: Date) {
  const todayKey = localDay(today)
  const todayIndex = Number.isFinite(today.getTime()) ? (today.getDay() + 6) % 7 : -1
  if (todayIndex < 0) return { days: [], todayIndex, weekCount: 0, streak: 0, futureCount: 0 }
  const counts = new Map<string, number>()
  let futureCount = 0
  for (const day of activityDates) {
    if (!isCalendarDay(day)) continue
    if (day > todayKey) { futureCount++; continue }
    counts.set(day, (counts.get(day) ?? 0) + 1)
  }
  const days = DAY_LABELS.map((label, index) => {
    const key = dayOffset(today, index - todayIndex)
    return { label, key, count: counts.get(key) ?? 0 }
  })
  let streak = 0
  const start = counts.has(todayKey) ? 0 : -1
  while (counts.has(dayOffset(today, start - streak))) streak++
  return { days, todayIndex, weekCount: days.reduce((total, day) => total + day.count, 0), streak, futureCount }
}
