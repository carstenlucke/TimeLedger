import type { DateRange } from '../../shared/types';

/**
 * Datumslogik der Zeitraum-Auswahl. Alle Berechnungen laufen über lokale
 * Kalenderwerte, nie über toISOString(): das rechnet nach UTC um und verschiebt
 * das Datum in deutscher Zeitzone um einen Tag.
 */

export type Grain = 'quarter' | 'month' | 'week';
export type PeriodMode = 'none' | Grain | 'custom';

export interface PeriodSelection {
  mode: PeriodMode;
  grain: Grain; // zuletzt benutzte Granularität, zu der `periods` gehört
  periods: string[]; // ISO-Startdaten, aufsteigend sortiert
  custom: DateRange;
}

export interface Period {
  grain: Grain;
  key: string; // ISO-Startdatum
  start: Date;
  end: Date;
  number: number; // Quartal 1–4, Monat 1–12 oder Wochennummer 1–53
  year: number; // bei Wochen das ISO-Jahr
}

export interface PeriodRun {
  first: Period;
  last: Period;
  start: Date;
  end: Date;
  keys: string[];
}

export const EMPTY_SELECTION: PeriodSelection = {
  mode: 'none',
  grain: 'quarter',
  periods: [],
  custom: { start_date: '', end_date: '' },
};

const MS_PER_DAY = 86400000;
const THURSDAY = 4;

export const isGrain = (mode: PeriodMode): mode is Grain => mode !== 'none' && mode !== 'custom';

// --- Datum ---

function makeDate(year: number, month: number, day: number): Date {
  const date = new Date(year, month, day);
  // Der Konstruktor deutet die Jahre 0–99 als 1900–1999
  if (year >= 0 && year < 100) date.setFullYear(year, month, day);
  return date;
}

export function addDays(date: Date, days: number): Date {
  return makeDate(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function toIsoDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return makeDate(year, month - 1, day);
}

export const isIsoDate = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Ein tagesgenauer Zeitraum ist vollständig, wenn beide Datumsfelder gefüllt sind. */
export const isRangeComplete = (range: DateRange): boolean =>
  isIsoDate(range.start_date) && isIsoDate(range.end_date);

const isRangeValid = (range: DateRange): boolean =>
  isRangeComplete(range) && range.start_date <= range.end_date;

// --- Kalenderwochen nach ISO 8601 ---

const mondayOf = (date: Date): Date => addDays(date, -((date.getDay() + 6) % 7));
const thursdayOf = (date: Date): Date => addDays(mondayOf(date), 3);

/** Erster Donnerstag ab dem angegebenen Datum (einschließlich). */
const nextThursday = (date: Date): Date => addDays(date, (THURSDAY - date.getDay() + 7) % 7);

/** Wochennummer und ISO-Jahr; maßgeblich ist der Donnerstag der Woche. */
export function isoWeek(date: Date): { week: number; year: number } {
  const thursday = thursdayOf(date);
  const year = thursday.getFullYear();
  // Date.UTC, damit die Zeitumstellung die Differenz in Tagen nicht verfälscht
  const dayOfYear =
    (Date.UTC(year, thursday.getMonth(), thursday.getDate()) - Date.UTC(year, 0, 1)) / MS_PER_DAY;
  return { week: Math.floor(dayOfYear / 7) + 1, year };
}

/** Wochen, deren Donnerstag in den Monat fällt (month: 0–11). */
export function weeksOfMonth(year: number, month: number): Period[] {
  return periodsInRange('week', makeDate(year, month, 1), makeDate(year, month + 1, 0));
}

// --- Perioden ---

/** Periode, die ein Datum enthält. */
export function periodOf(grain: Grain, date: Date): Period {
  const year = date.getFullYear();
  const month = date.getMonth();
  let start: Date;
  let end: Date;
  let number: number;
  let periodYear = year;

  if (grain === 'quarter') {
    const quarter = Math.floor(month / 3);
    start = makeDate(year, quarter * 3, 1);
    end = makeDate(year, quarter * 3 + 3, 0);
    number = quarter + 1;
  } else if (grain === 'month') {
    start = makeDate(year, month, 1);
    end = makeDate(year, month + 1, 0);
    number = month + 1;
  } else {
    start = mondayOf(date);
    end = addDays(start, 6);
    const iso = isoWeek(date);
    number = iso.week;
    periodYear = iso.year;
  }

  return { grain, key: toIsoDate(start), start, end, number, year: periodYear };
}

export const periodFromKey = (grain: Grain, key: string): Period => periodOf(grain, parseIsoDate(key));

export const nextPeriod = (period: Period): Period => periodOf(period.grain, addDays(period.end, 1));
export const previousPeriod = (period: Period): Period =>
  periodOf(period.grain, addDays(period.start, -1));

/** Alle Perioden eines Jahres in Rasterreihenfolge. */
export function periodsOfYear(grain: Grain, year: number): Period[] {
  return periodsInRange(grain, makeDate(year, 0, 1), makeDate(year, 11, 31));
}

/** Alle Perioden zwischen zwei Perioden, beide eingeschlossen, in beliebiger Reihenfolge. */
export function periodsBetween(a: Period, b: Period): Period[] {
  const [low, high] = a.start <= b.start ? [a, b] : [b, a];
  const result: Period[] = [];
  for (let p = low; p.start <= high.start; p = nextPeriod(p)) result.push(p);
  return result;
}

/** Aufsteigend sortierte Schlüssel ohne Dubletten. */
export const uniqueKeys = (keys: string[]): string[] => [...new Set(keys)].sort();

/**
 * Perioden zu einem Datumsbereich: alle berührten, bei Wochen alle, deren
 * Donnerstag im Bereich liegt. Gibt es keinen, die Woche des Startdatums.
 */
function periodsInRange(grain: Grain, start: Date, end: Date): Period[] {
  const result: Period[] = [];
  if (grain === 'week') {
    for (let t = nextThursday(start); t <= end; t = addDays(t, 7)) result.push(periodOf('week', t));
    return result.length > 0 ? result : [periodOf('week', start)];
  }
  for (let p = periodOf(grain, start); p.start <= end; p = nextPeriod(p)) result.push(p);
  return result;
}

/** Aufeinanderfolgende Perioden zu Blöcken zusammenfassen. */
export function mergeRuns(periods: Period[]): PeriodRun[] {
  const runs: PeriodRun[] = [];
  const sorted = [...periods].sort((a, b) => a.start.getTime() - b.start.getTime());
  for (const period of sorted) {
    const run = runs[runs.length - 1];
    if (run && toIsoDate(addDays(run.end, 1)) === period.key) {
      run.last = period;
      run.end = period.end;
      run.keys.push(period.key);
    } else {
      runs.push({
        first: period,
        last: period,
        start: period.start,
        end: period.end,
        keys: [period.key],
      });
    }
  }
  return runs;
}

// --- Auswahl ---

export const selectedPeriods = (selection: PeriodSelection): Period[] =>
  selection.periods.map((key) => periodFromKey(selection.grain, key));

/**
 * Auswahl in eine andere Granularität übertragen: feiner = alle enthaltenen,
 * gröber = die umgebenden Perioden. Von und zu Wochen entscheidet der Donnerstag.
 */
export function convertSelection(from: Grain, to: Grain, periods: string[]): string[] {
  return uniqueKeys(
    periods
      .map((key) => periodFromKey(from, key))
      .flatMap((p) =>
        from === 'week' ? [periodOf(to, addDays(p.start, 3))] : periodsInRange(to, p.start, p.end)
      )
      .map((p) => p.key)
  );
}

/** Moduswechsel einschließlich Mitnahme der bisherigen Auswahl. */
export function changeMode(
  selection: PeriodSelection,
  mode: PeriodMode,
  today: Date
): PeriodSelection {
  if (mode === selection.mode) return selection;
  if (mode === 'none') return { ...selection, mode };

  if (mode === 'custom') {
    const runs = mergeRuns(selectedPeriods(selection));
    if (runs.length > 0) {
      const custom = {
        start_date: toIsoDate(runs[0].start),
        end_date: toIsoDate(runs[runs.length - 1].end),
      };
      return { ...selection, mode, custom };
    }
    const { start_date, end_date } = selection.custom;
    if (start_date || end_date) return { ...selection, mode };
    const custom = {
      start_date: toIsoDate(periodOf('month', today).start),
      end_date: toIsoDate(today),
    };
    return { ...selection, mode, custom };
  }

  // Quelle ist die Periodenauswahl, sonst der tagesgenaue Zeitraum. Er wird danach
  // geleert, damit er nach dem Abwählen aller Perioden nicht wieder auftaucht.
  let periods: string[];
  if (selection.periods.length > 0) {
    periods = convertSelection(selection.grain, mode, selection.periods);
  } else if (isRangeValid(selection.custom)) {
    const { start_date, end_date } = selection.custom;
    periods = periodsInRange(mode, parseIsoDate(start_date), parseIsoDate(end_date)).map((p) => p.key);
  } else {
    periods = [periodOf(mode, today).key];
  }
  return { ...selection, mode, grain: mode, periods, custom: EMPTY_SELECTION.custom };
}

/** Ergebnis für `ReportFilter.date_ranges`. */
export function toDateRanges(selection: PeriodSelection): DateRange[] | undefined {
  if (selection.mode === 'none') return undefined;
  if (selection.mode === 'custom') {
    return isRangeValid(selection.custom) ? [{ ...selection.custom }] : [];
  }
  return mergeRuns(selectedPeriods(selection)).map((run) => ({
    start_date: toIsoDate(run.start),
    end_date: toIsoDate(run.end),
  }));
}

export function isSelectionValid(selection: PeriodSelection): boolean {
  if (selection.mode === 'none') return true;
  if (selection.mode === 'custom') return isRangeValid(selection.custom);
  return selection.periods.length > 0;
}
