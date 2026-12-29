/* Independent calendar and analytical views; never writes user data. */
(function (root) {
  "use strict";
  const DAY = 86400000;
  const MONTHS = ["sausis","vasaris","kovas","balandis","gegužė","birželis","liepa","rugpjūtis","rugsėjis","spalis","lapkritis","gruodis"];
  const WEEKDAYS = ["Pr","An","Tr","Kt","Pn","Št","Sk"];
  let calendarMonth = null;
  let calendarSelected = null;

  function localToday() {
    const d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function fromIso(iso) { return new Date(iso + "T00:00:00Z"); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function validIso(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = fromIso(s);
    return Number.isFinite(d.getTime()) && iso(d) === s;
  }
  function shiftDay(s, amount) { return iso(new Date(fromIso(s).getTime() + amount * DAY)); }
  function monthStart(s) { return s.slice(0, 7) + "-01"; }
  function shiftMonth(s, count) {
    const d = fromIso(monthStart(s));
    d.setUTCMonth(d.getUTCMonth() + count);
    return iso(d);
  }
  function monthEnd(s) { return shiftDay(shiftMonth(s, 1), -1); }
  function weekday(s) { return (fromIso(s).getUTCDay() + 6) % 7; }
  function span(start, end) {
    return Math.max(0, Math.round((fromIso(end) - fromIso(start)) / DAY) + 1);
  }
  function pretty(s) { return s.slice(5, 7) + "-" + s.slice(8); }
  function number(n) { return (Number(n) || 0).toLocaleString("lt-LT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function total(entries, start, end) {
    return entries.reduce((acc, e) => {
      if (!e || !validIso(e.date) || e.date < start || e.date > end) return acc;
      const units = Number(e.units);
      return acc + (Number.isFinite(units) && units > 0 ? units : 0);
    }, 0);
  }
  function dayMap(entries) {
    const map = new Map();
    for (const e of entries) {
      if (!e || !validIso(e.date)) continue;
      const units = Number(e.units);
      const safe = Number.isFinite(units) && units > 0 ? units : 0;
      const day = map.get(e.date) || { units: 0, count: 0 };
      map.set(e.date, { units: day.units + safe, count: day.count + 1 });
    }
    return map;
  }
  function dayState(isoDate, map, dryDays) {
    const day = map.get(isoDate);
    if (day && day.units > 0) return { state: "recorded", units: day.units, count: day.count };
    if (dryDays.has(isoDate)) return { state: "dry", units: 0, count: day ? day.count : 0 };
    if (day && day.count > 0) return { state: "zero", units: 0, count: day.count };
    return { state: "unknown", units: 0, count: 0 };
  }
  function priorRange(type, range, today) {
    const start = range.startIso;
    const end = range.endIso;
    let prevStart, prevEnd;
    if (type === "week") {
      prevStart = shiftDay(start, -7);
      prevEnd = shiftDay(end, -7);
    } else if (type === "month") {
      prevStart = shiftMonth(start, -1);
      prevEnd = monthEnd(prevStart);
    } else {
      prevStart = String(Number(start.slice(0, 4)) - 1).padStart(4, "0") + "-01-01";
      prevEnd = prevStart.slice(0, 4) + "-12-31";
    }
    const partial = today >= start && today < end;
    const currentEnd = partial ? today : end;
    if (partial) {
      const proposed = shiftDay(prevStart, span(start, currentEnd) - 1);
      prevEnd = proposed < prevEnd ? proposed : prevEnd;
    }
    return { startIso: prevStart, endIso: prevEnd, currentEnd, partial };
  }
  function chartBuckets(type, range) {
    const start = range.startIso, end = range.endIso;
    const buckets = [];
    let cursor = start;
    while (cursor <= end && buckets.length < 366) {
      let last = cursor, label = pretty(cursor);
      if (type === "month") {
        last = shiftDay(cursor, 6 - weekday(cursor));
        if (last > end) last = end;
        label = cursor.slice(8) + "–" + last.slice(8);
      } else if (type === "year") {
        last = monthEnd(cursor);
        if (last > end) last = end;
        label = MONTHS[Number(cursor.slice(5, 7)) - 1];
      }
      buckets.push({ startIso: cursor, endIso: last, label });
      cursor = shiftDay(last, 1);
    }
    return buckets;
  }
  function analytics({ entries, dryDays, statsPeriodType, statsRange, today = localToday() }) {
    const map = dayMap(entries);
    const dry = new Set(dryDays || []);
    const prior = priorRange(statsPeriodType, statsRange, today);
    const currentUnits = total(entries, statsRange.startIso, prior.currentEnd);
    const priorUnits = total(entries, prior.startIso, prior.endIso);
    let knownDry = 0, loggedDays = 0;
    for (const d of dry) {
      if (validIso(d) && d >= statsRange.startIso && d <= prior.currentEnd && dayState(d, map, dry).state === "dry") knownDry++;
    }
    for (const date of map.keys()) {
      if (date >= statsRange.startIso && date <= prior.currentEnd && map.get(date).units > 0) loggedDays++;
    }
    return {
      prior, currentUnits, priorUnits, difference: currentUnits - priorUnits,
      rolling: total(entries, shiftDay(today, -29), today) / 30,
      knownDry, loggedDays,
      buckets: chartBuckets(statsPeriodType, statsRange).map(b => ({ ...b, units: total(entries, b.startIso, b.endIso) }))
    };
  }
  function create(tag, className, value) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined) el.textContent = value;
    return el;
  }
  function addMetric(grid, title, value, detail) {
    const card = create("div", "as-metric");
    card.append(create("span", "", title), create("strong", "", value));
    if (detail) card.append(create("small", "", detail));
    grid.append(card);
  }
  function renderStats(target, options) {
    if (!target || !options.statsRange || !validIso(options.statsRange.startIso) || !validIso(options.statsRange.endIso)) return;
    const a = analytics(options);
    target.replaceChildren();
    const section = create("section", "as-panel");
    section.append(create("h3", "", "Vartojimo dinamika"));
    const grid = create("div", "as-metric-grid");
    const delta = Math.abs(a.difference) < 0.00005 ? "0,0" : (a.difference > 0 ? "+" : "−") + number(Math.abs(a.difference));
    addMetric(grid, "Palyginti su ankstesniu laikotarpiu", delta + " vnt.", number(a.priorUnits) + " vnt. ankstesniu laikotarpiu");
    addMetric(grid, "Paskutinių 30 dienų vidurkis", number(a.rolling), "užregistruoti vnt. per kalendorinę dieną");
    addMetric(grid, "Patvirtinta be alkoholio", String(a.knownDry), "dienų pasirinktame laikotarpyje");
    addMetric(grid, "Dienos su alkoholio įrašais", String(a.loggedDays), "dienų pasirinktame laikotarpyje");
    section.append(grid);
    section.append(create("p", "as-note", a.prior.partial ? "Palyginimas iki šiandien su atitinkama ankstesnio laikotarpio dalimi." : "Palyginami du pilni laikotarpiai."));
    const chart = create("div", "as-chart");
    chart.setAttribute("role", "list");
    chart.setAttribute("aria-label", "Užregistruoti alkoholio vienetai pagal laikotarpius");
    const max = Math.max(1, ...a.buckets.map(b => b.units));
    for (const b of a.buckets) {
      const row = create("div", "as-chart-row");
      row.setAttribute("role", "listitem");
      const track = create("span", "as-chart-track");
      track.setAttribute("aria-hidden", "true");
      const fill = create("span", "as-chart-fill");
      fill.style.width = Math.max(0, Math.min(100, 100 * b.units / max)) + "%";
      track.append(fill);
      row.append(create("span", "as-chart-label", b.label), track, create("strong", "as-chart-value", number(b.units)));
      chart.append(row);
    }
    section.append(chart, create("p", "as-note", "Neįrašytos dienos nėra laikomos dienomis be alkoholio. Grafikuose rodomi tik užregistruoti vienetai."));
    target.append(section);
  }
  function stateText(day) {
    if (day.state === "recorded") return number(day.units) + " vnt.";
    if (day.state === "dry") return "Be alkoholio";
    if (day.state === "zero") return "Įrašyta 0 vnt.";
    return "Nėra įrašų";
  }
  function calendarCellText(day) {
    if (day.state === "recorded") return number(day.units);
    if (day.state === "dry") return "✓";
    if (day.state === "zero") return "0";
    return "—";
  }
  function button(label, cls, click, aria) {
    const btn = create("button", cls, label);
    btn.type = "button";
    if (aria) btn.setAttribute("aria-label", aria);
    btn.addEventListener("click", click);
    return btn;
  }
  function renderCalendar(target, options) {
    if (!target) return;
    const today = options.today || localToday();
    if (!calendarMonth) calendarMonth = monthStart(today);
    if (!calendarSelected) calendarSelected = today;
    const map = dayMap(options.entries);
    const dry = new Set(options.dryDays || []);
    const selected = dayState(calendarSelected, map, dry);
    target.replaceChildren();
    const section = create("section", "as-panel as-calendar");
    section.append(create("h3", "", "Kalendorius"));
    const heading = create("div", "as-calendar-heading");
    const move = n => {
      calendarMonth = shiftMonth(calendarMonth, n);
      calendarSelected = calendarMonth;
      renderCalendar(target, options);
    };
    heading.append(
      button("‹", "as-nav", () => move(-1), "Ankstesnis mėnuo"),
      create("strong", "", calendarMonth.slice(0, 4) + " m. " + MONTHS[Number(calendarMonth.slice(5, 7)) - 1]),
      button("›", "as-nav", () => move(1), "Kitas mėnuo")
    );
    section.append(heading);
    section.append(button("Šiandien", "as-secondary as-today", () => {
      calendarSelected = today;
      calendarMonth = monthStart(today);
      renderCalendar(target, options);
    }));
    const grid = create("div", "as-calendar-grid");
    grid.setAttribute("aria-label", "Pasirinkite kalendoriaus dieną");
    for (const label of WEEKDAYS) grid.append(create("span", "as-weekday", label));
    for (let i = 0; i < weekday(calendarMonth); i++) {
      const placeholder = create("span", "as-calendar-blank");
      placeholder.setAttribute("aria-hidden", "true");
      grid.append(placeholder);
    }
    const last = monthEnd(calendarMonth);
    for (let date = calendarMonth; date <= last; date = shiftDay(date, 1)) {
      const day = dayState(date, map, dry);
      const d = date;
      const cell = button("", "as-day as-day-" + day.state, () => {
        calendarSelected = d;
        renderCalendar(target, options);
        const nextFocused = target.querySelector('[data-calendar-date="' + d + '"]');
        if (nextFocused) nextFocused.focus();
      }, date + ", " + stateText(day));
      cell.dataset.calendarDate = date;
      cell.setAttribute("aria-pressed", String(calendarSelected === date));
      if (date === today) cell.setAttribute("aria-current", "date");
      cell.append(create("strong", "", String(Number(date.slice(8)))), create("span", "as-day-value", calendarCellText(day)));
      grid.append(cell);
    }
    section.append(grid);
    const legend = create("div", "as-calendar-legend");
    [["recorded", "1,2 · su alkoholio įrašu"],["dry", "✓ · patvirtinta be alkoholio"],["zero", "0 · įrašyta 0 vnt."],["unknown", "— · nėra įrašų"]].forEach(([cls, label]) => {
      legend.append(create("span", "as-legend-" + cls, label));
    });
    section.append(legend);
    const detail = create("div", "as-calendar-detail");
    detail.append(create("strong", "", calendarSelected), create("span", "", stateText(selected)));
    if (selected.count) detail.append(create("small", "", selected.count + " įr."));
    const actions = create("div", "as-calendar-actions");
    if (typeof options.onSelectDate === "function") {
      actions.append(button("Įvesti gėrimą", "as-primary", () => options.onSelectDate(calendarSelected)));
    }
    if (typeof options.onToggleDryDay === "function" && calendarSelected <= today && selected.state !== "recorded") {
      const marked = selected.state === "dry";
      actions.append(button(marked ? "Atšaukti žymą" : "Pažymėti dieną be alkoholio", "as-secondary", () => {
        options.onToggleDryDay(calendarSelected, !marked);
      }));
    }
    detail.append(actions);
    section.append(detail);
    target.append(section);
  }
  function render(options = {}) {
    const normalized = { ...options, entries: Array.isArray(options.entries) ? options.entries : [] };
    renderStats(document.getElementById("statsExtra"), normalized);
    renderCalendar(document.getElementById("calendarExtra"), normalized);
  }

  const api = { render, analytics, dayMap, dayState, chartBuckets, priorRange, monthEnd, shiftMonth, weekday };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.AlkoStats = api;
})(typeof window !== "undefined" ? window : null);
