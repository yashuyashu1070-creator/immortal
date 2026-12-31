// Date parsing & transparent pricing engine.
// Parses YYYY-MM-DD in local time to prevent UTC-to-local off-by-one date shifts.

export function parseLocalDate(yyyyMmDd) {
  if (!yyyyMmDd || typeof yyyyMmDd !== 'string') return null;
  const parts = yyyyMmDd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function toLocalDateInputValue(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateStr(yyyyMmDd, days) {
  const dt = parseLocalDate(yyyyMmDd) || new Date();
  dt.setDate(dt.getDate() + days);
  return toLocalDateInputValue(dt);
}

export function formatDisplayDate(yyyyMmDd) {
  const dt = parseLocalDate(yyyyMmDd);
  if (!dt) return 'Select date';
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export function isWeekdayMonThu(yyyyMmDd) {
  const dt = parseLocalDate(yyyyMmDd);
  if (!dt) return false;
  const day = dt.getDay(); // 0 = Sun, 1 = Mon .. 4 = Thu
  return day >= 1 && day <= 4;
}

export function parseTimeHours(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h + m / 60;
}

export function calculateQuote({ space, hall, dateStr, fromTime, toTime, referenceDate = new Date() }) {
  const startH = parseTimeHours(fromTime);
  const endH = parseTimeHours(toTime);
  const rawHours = Math.max(0, endH - startH);
  const hours = Math.round(rawHours * 10) / 10;

  const baseTotal = Math.round(hours * space.ratePerHour);
  const discountsApplied = [];

  if (dateStr && isWeekdayMonThu(dateStr) && hall.discounts.weekdayPct > 0) {
    discountsApplied.push({
      key: 'weekday',
      label: `Weekday (Mon–Thu) · ${hall.discounts.weekdayPct}%`,
      pct: hall.discounts.weekdayPct
    });
  }

  if (hours >= 6 && hall.discounts.longSessionPct > 0) {
    discountsApplied.push({
      key: 'long',
      label: `Long session (6h+) · ${hall.discounts.longSessionPct}%`,
      pct: hall.discounts.longSessionPct
    });
  }

  const selectedDate = parseLocalDate(dateStr);
  if (selectedDate) {
    const refMidnight = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    const diffDays = Math.round((selectedDate - refMidnight) / (1000 * 60 * 60 * 24));
    if (diffDays >= 14 && hall.discounts.bookAheadPct > 0) {
      discountsApplied.push({
        key: 'ahead',
        label: `Book ahead (14+ days) · ${hall.discounts.bookAheadPct}%`,
        pct: hall.discounts.bookAheadPct
      });
    }
  }

  const rawPct = discountsApplied.reduce((sum, d) => sum + d.pct, 0);
  const totalDiscountPct = Math.min(30, rawPct);
  const discountAmount = Math.round((baseTotal * totalDiscountPct) / 100);
  const finalTotal = Math.max(0, baseTotal - discountAmount);
  const advanceAmount = Math.round(finalTotal * 0.3);

  return {
    hours,
    baseTotal,
    discountsApplied,
    rawPct,
    totalDiscountPct,
    discountAmount,
    finalTotal,
    advanceAmount
  };
}

export function computeWorkedExample(hall, referenceDate = new Date()) {
  const space = hall.spaces.find((s) => s.id === hall.workedExampleSpaceId) || hall.spaces[0];
  // Pick a weekday (Mon–Thu) at least 15 days ahead so weekday + long session + book-ahead all apply consistently
  const target = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate() + 15);
  while (target.getDay() === 0 || target.getDay() === 5 || target.getDay() === 6) {
    target.setDate(target.getDate() + 1);
  }
  const dateStr = toLocalDateInputValue(target);
  const quote = calculateQuote({
    space,
    hall,
    dateStr,
    fromTime: '10:00',
    toTime: '16:00',
    referenceDate
  });
  return { space, dateStr, quote };
}

export function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}
