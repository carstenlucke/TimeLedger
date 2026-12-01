import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { LocalizedDateInput } from './LocalizedDateInput';
import {
  Grain,
  Period,
  PeriodMode,
  PeriodRun,
  PeriodSelection,
  changeMode,
  isGrain,
  isRangeComplete,
  isSelectionValid,
  mergeRuns,
  parseIsoDate,
  periodFromKey,
  periodOf,
  periodsBetween,
  periodsOfYear,
  previousPeriod,
  selectedPeriods,
  uniqueKeys,
  weeksOfMonth,
} from '../utils/periods';

interface PeriodSelectorProps {
  value: PeriodSelection;
  onChange: (value: PeriodSelection) => void;
}

const MODES: PeriodMode[] = ['none', 'quarter', 'month', 'week', 'custom'];
const QUARTERS = [0, 1, 2, 3];

export const PeriodSelector: React.FC<PeriodSelectorProps> = ({ value, onChange }) => {
  const { t, locale } = useI18n();
  const today = new Date();
  const grain: Grain | null = isGrain(value.mode) ? value.mode : null;
  const periods = selectedPeriods(value);
  const selected = new Set(value.periods);
  const runs = mergeRuns(periods);

  const [year, setYear] = useState(() => (periods.length > 0 ? periods[0].year : today.getFullYear()));
  const [anchor, setAnchor] = useState<string | null>(null); // für Umschalt + Klick
  const [focusKey, setFocusKey] = useState<string | null>(null); // Tab-Stopp im Raster

  // Nach dem nächsten Rendern zu fokussierendes Element, falls das bisherige verschwindet
  const rootRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    rootRef.current?.querySelector<HTMLElement>(pendingFocus.current)?.focus();
    pendingFocus.current = null;
  });

  // --- Beschriftungen ---

  const { monthNames, formatLong, formatDayMonth, formatDay } = useMemo(() => {
    const tag = locale === 'de' ? 'de-DE' : 'en-GB';
    const month = new Intl.DateTimeFormat(tag, { month: 'long' });
    const long = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long', year: 'numeric' });
    const dayMonth = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long' });
    return {
      monthNames: Array.from({ length: 12 }, (_, m) => month.format(new Date(2000, m, 1))),
      formatLong: (d: Date) => long.format(d),
      formatDayMonth: (d: Date) => dayMonth.format(d),
      // Tag in der Schreibweise des langen Datums, im Deutschen also mit Punkt
      formatDay: (d: Date) => {
        const parts = dayMonth.formatToParts(d);
        const monthIndex = parts.findIndex((p) => p.type === 'month');
        return parts.slice(0, monthIndex).map((p) => p.value).join('').trim();
      },
    };
  }, [locale]);

  const shortMonth = (month: number): string => monthNames[month].slice(0, 3);

  const modeLabels: Record<PeriodMode, string> = {
    none: t.reports.noRestriction,
    quarter: t.reports.modeQuarter,
    month: t.reports.modeMonth,
    week: t.reports.modeWeek,
    custom: t.reports.modeCustom,
  };
  const quickLabels: Record<Grain, { last: string; current: string }> = {
    quarter: { last: t.reports.lastQuarter, current: t.reports.thisQuarter },
    month: { last: t.reports.lastMonth, current: t.reports.thisMonth },
    week: { last: t.reports.lastWeek, current: t.reports.thisWeek },
  };
  const emptyHints: Record<Grain, string> = {
    quarter: t.reports.selectQuarter,
    month: t.reports.selectMonth,
    week: t.reports.selectWeek,
  };

  const periodName = (p: Period): string => {
    if (p.grain === 'quarter') return `Q${p.number}`;
    if (p.grain === 'month') return monthNames[p.number - 1];
    return `${t.dashboard.week} ${p.number}`;
  };

  const formatSpan = (start: Date, end: Date): string => {
    const to = t.reports.rangeTo;
    if (start.getTime() === end.getTime()) return formatLong(start);
    if (start.getFullYear() !== end.getFullYear()) return `${formatLong(start)} ${to} ${formatLong(end)}`;
    if (start.getMonth() !== end.getMonth()) return `${formatDayMonth(start)} ${to} ${formatLong(end)}`;
    return `${formatDay(start)} ${to} ${formatLong(end)}`;
  };

  const runLabel = ({ first, last }: PeriodRun): string => {
    const to = t.reports.rangeTo;
    if (first.key === last.key) return `${periodName(first)} ${first.year}`;
    if (first.year !== last.year) {
      return `${periodName(first)} ${first.year} ${to} ${periodName(last)} ${last.year}`;
    }
    const lastName = last.grain === 'week' ? String(last.number) : periodName(last);
    return `${periodName(first)} ${to} ${lastName} ${last.year}`;
  };

  // --- Aktionen ---

  const setPeriods = (keys: string[], nextAnchor: string | null) => {
    onChange({ ...value, periods: uniqueKeys(keys) });
    setAnchor(nextAnchor);
  };

  const handleMode = (mode: PeriodMode) => {
    if (mode === value.mode) return;
    const next = changeMode(value, mode, today);
    onChange(next);
    if (isGrain(mode)) {
      setYear(selectedPeriods(next)[0].year);
      setAnchor(null);
      setFocusKey(null);
    }
  };

  const handleModeKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!direction) return;
    // Nur den Fokus verschieben, Leertaste oder Enter wählt
    e.preventDefault();
    const buttons = Array.from(
      e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('button')
    );
    const index = buttons.indexOf(e.currentTarget);
    buttons[(index + direction + buttons.length) % buttons.length].focus();
  };

  const handleCell = (period: Period, shiftKey: boolean) => {
    let keys: string[];
    if (shiftKey && anchor) {
      const between = periodsBetween(periodFromKey(period.grain, anchor), period);
      keys = [...value.periods, ...between.map((p) => p.key)];
    } else if (selected.has(period.key)) {
      keys = value.periods.filter((key) => key !== period.key);
    } else {
      keys = [...value.periods, period.key];
    }
    setPeriods(keys, period.key);
  };

  const handleCellKeyDown = (e: React.KeyboardEvent, period: Period) => {
    const direction = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!direction) return;
    e.preventDefault();
    const index = cells.findIndex((p) => p.key === period.key) + direction;
    let target: Period | undefined = cells[index];
    if (!target) {
      const neighbours = periodsOfYear(period.grain, year + direction);
      target = direction > 0 ? neighbours[0] : neighbours[neighbours.length - 1];
      setYear(year + direction);
    }
    setFocusKey(target.key);
    pendingFocus.current = `[data-period="${target.key}"]`;
  };

  const handleHead = (group: Period[]) => {
    const groupKeys = group.map((p) => p.key);
    const keys = groupKeys.every((key) => selected.has(key))
      ? value.periods.filter((key) => !groupKeys.includes(key))
      : [...value.periods, ...groupKeys];
    setPeriods(keys, null);
  };

  const handleQuick = (period: Period) => {
    setPeriods([period.key], period.key);
    setYear(period.year);
  };

  const handleRemoveRun = (index: number) => {
    const remaining = runs.length - 1;
    pendingFocus.current =
      remaining > 0
        ? `[data-run="${Math.min(index, remaining - 1)}"]`
        : '.period-cell[tabindex="0"]';
    setPeriods(
      value.periods.filter((key) => !runs[index].keys.includes(key)),
      null
    );
  };

  const handleClear = () => {
    pendingFocus.current = '.period-cell[tabindex="0"]';
    setPeriods([], null);
  };

  // Geänderte Datumsfelder lösen die vorherige Periodenauswahl ab
  const handleCustom = (field: 'start_date' | 'end_date', date: string) => {
    onChange({ ...value, periods: [], custom: { ...value.custom, [field]: date } });
  };

  // --- Raster ---

  const cells = grain ? periodsOfYear(grain, year) : [];
  const tabStop = (
    cells.find((p) => p.key === focusKey) ||
    cells.find((p) => selected.has(p.key)) ||
    cells[0]
  )?.key;

  const renderCell = (period: Period, className: string, content: React.ReactNode) => {
    const span = formatSpan(period.start, period.end);
    const isCurrent = periodOf(period.grain, today).key === period.key;
    const isFuture = period.start > today;
    return (
      <button
        key={period.key}
        type="button"
        className={[
          'period-cell',
          className,
          isCurrent ? 'period-cell-now' : '',
          isFuture ? 'period-cell-future' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        data-period={period.key}
        aria-pressed={selected.has(period.key)}
        aria-label={`${periodName(period)} ${period.year}, ${span}`}
        title={span}
        tabIndex={period.key === tabStop ? 0 : -1}
        onClick={(e) => handleCell(period, e.shiftKey)}
        onKeyDown={(e) => handleCellKeyDown(e, period)}
        onFocus={() => setFocusKey(period.key)}
      >
        {content}
      </button>
    );
  };

  // Titel über Spalten und vor Zeilen wählen alles darunter bzw. daneben
  const renderHead = (text: string, name: string, group: Period[]) => (
    <button
      type="button"
      className="period-head"
      title={`${name} ${t.reports.selectWhole}`}
      aria-label={`${name} ${t.reports.selectWhole}`}
      onClick={() => handleHead(group)}
    >
      {text}
    </button>
  );

  const renderQuarter = (quarter: number) => {
    const months = [0, 1, 2].map((i) => quarter * 3 + i);
    const name = `Q${quarter + 1}`;

    if (grain === 'quarter') {
      return renderCell(
        cells[quarter],
        'period-cell-quarter',
        <>
          <span className="period-cell-title">{name}</span>
          <span className="period-cell-months">
            {shortMonth(months[0])} {t.reports.rangeTo} {shortMonth(months[2])}
          </span>
        </>
      );
    }

    if (grain === 'month') {
      return (
        <>
          {renderHead(name, name, months.map((m) => cells[m]))}
          {months.map((m) => renderCell(cells[m], 'period-cell-month', monthNames[m]))}
        </>
      );
    }

    const weeks = months.map((m) => weeksOfMonth(year, m));
    return (
      <>
        {renderHead(name, name, weeks.flat())}
        {months.map((m, i) => (
          <div key={m} className="period-weeks">
            {renderHead(shortMonth(m), monthNames[m], weeks[i])}
            {weeks[i].map((p) => renderCell(p, '', p.number))}
          </div>
        ))}
      </>
    );
  };

  const renderGrain = (current: Grain) => {
    const currentPeriod = periodOf(current, today);
    return (
      <>
        <div className="period-yearbar">
          <div className="period-year">
            <button
              type="button"
              className="period-icon-btn"
              aria-label={t.reports.previousYear}
              title={t.reports.previousYear}
              onClick={() => setYear(year - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <output>{year}</output>
            <button
              type="button"
              className="period-icon-btn"
              aria-label={t.reports.nextYear}
              title={t.reports.nextYear}
              onClick={() => setYear(year + 1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <span className="period-hint">{t.reports.multiSelectHint}</span>
          <div className="period-quick">
            <button type="button" onClick={() => handleQuick(previousPeriod(currentPeriod))}>
              {quickLabels[current].last}
            </button>
            <button type="button" onClick={() => handleQuick(currentPeriod)}>
              {quickLabels[current].current}
            </button>
          </div>
        </div>
        <div
          className={`period-grid${current === 'week' ? ' period-grid-weeks' : ''}`}
          role="group"
          aria-label={`${modeLabels[current]} ${year}`}
        >
          {QUARTERS.map((quarter) => (
            <div key={quarter} className="period-quarter">
              {renderQuarter(quarter)}
            </div>
          ))}
        </div>
      </>
    );
  };

  // --- Ergebniszeile ---

  const renderResult = () => {
    if (value.mode === 'none') return t.reports.allEntriesIncluded;
    if (value.mode === 'custom') {
      if (!isRangeComplete(value.custom)) return t.reports.selectBothDates;
      if (!isSelectionValid(value)) return t.reports.endBeforeStart;
      return formatSpan(parseIsoDate(value.custom.start_date), parseIsoDate(value.custom.end_date));
    }
    if (runs.length === 0) return emptyHints[value.mode];
    return (
      <div className="period-runs">
        {runs.map((run, index) => {
          const label = runLabel(run);
          const removeLabel = `${label} ${t.reports.removePeriod}`;
          return (
            <span key={run.first.key} className="period-run">
              <b>{label}</b>
              {formatSpan(run.start, run.end)}
              <button
                type="button"
                className="period-icon-btn"
                data-run={index}
                aria-label={removeLabel}
                title={removeLabel}
                onClick={() => handleRemoveRun(index)}
              >
                <X size={15} />
              </button>
            </span>
          );
        })}
        {runs.length > 1 && (
          <button type="button" className="period-link" onClick={handleClear}>
            {t.reports.clearSelection}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="period-selector" ref={rootRef}>
      <div className="period-modes" role="radiogroup" aria-label={t.reports.dateRange}>
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={mode === value.mode}
            tabIndex={mode === value.mode ? 0 : -1}
            onClick={() => handleMode(mode)}
            onKeyDown={handleModeKeyDown}
          >
            {modeLabels[mode]}
          </button>
        ))}
      </div>

      {grain && renderGrain(grain)}

      {value.mode === 'custom' && (
        <div className="period-dates">
          <div className="form-group">
            <label htmlFor="start_date">{t.reports.startDate}</label>
            <LocalizedDateInput
              id="start_date"
              value={value.custom.start_date}
              onChange={(date) => handleCustom('start_date', date)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="end_date">{t.reports.endDate}</label>
            <LocalizedDateInput
              id="end_date"
              value={value.custom.end_date}
              onChange={(date) => handleCustom('end_date', date)}
            />
          </div>
        </div>
      )}

      <div className="period-resolved" aria-live="polite">
        {renderResult()}
      </div>
    </div>
  );
};
