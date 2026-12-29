/* node tests/stats-calendar.test.js */
"use strict";
const assert = require("node:assert/strict");
const stats = require("../stats-calendar.js");
const entries = [
  { date: "2026-12-27", units: 2 },
  { date: "2026-12-28", units: 0 },
  { date: "2026-12-29", units: 1.2 },
  { date: "2026-12-29", units: 1.2 },
  { date: "2026-12-30", units: 0 }
];
const map = stats.dayMap(entries);
const dry = new Set(["2026-12-28", "2026-12-29", "2026-12-31"]);
assert.deepEqual(stats.dayState("2026-12-29", map, dry), { state: "recorded", units: 2.4, count: 2 });
assert.deepEqual(stats.dayState("2026-12-28", map, dry), { state: "dry", units: 0, count: 1 });
assert.deepEqual(stats.dayState("2026-12-30", map, dry), { state: "zero", units: 0, count: 1 });
assert.deepEqual(stats.dayState("2026-12-31", map, dry), { state: "dry", units: 0, count: 0 });
assert.deepEqual(stats.dayState("2026-12-26", map, dry), { state: "unknown", units: 0, count: 0 });

assert.equal(stats.monthEnd("2024-02-01"), "2024-02-29");
assert.equal(stats.monthEnd("2026-02-01"), "2026-02-28");
assert.equal(stats.shiftMonth("2026-01-31", 1), "2026-02-01");
assert.equal(stats.shiftMonth("2026-12-30", 1), "2027-01-01");
assert.equal(stats.weekday("2026-12-28"), 0);

const month = {startIso:"2026-12-01",endIso:"2026-12-31"};
const weeks = stats.chartBuckets("month", month);
assert.equal(weeks[0].startIso,month.startIso);
assert.equal(weeks.at(-1).endIso,month.endIso);
assert.equal(weeks.length,5);
const year = {startIso:"2026-01-01",endIso:"2026-12-31"};
assert.equal(stats.chartBuckets("year", year).length,12);

const options = {entries, dryDays: dry, today:"2026-12-29", statsPeriodType:"week",statsRange:{startIso:"2026-12-28",endIso:"2027-01-03"}};
const a = stats.analytics(options);
assert.equal(a.currentUnits,2.4);
assert.equal(a.knownDry,1);
assert.equal(a.loggedDays,1);
assert.equal(a.prior.startIso,"2026-12-21");
assert.equal(a.prior.endIso,"2026-12-22");
assert.equal(a.buckets.length,7);
assert.equal(a.buckets.reduce((sum,b)=>sum+b.units,0),2.4);
assert.ok(Math.abs(a.rolling - 4.4/30)<1e-10);
assert.deepEqual(stats.priorRange("month",{startIso:"2024-03-01",endIso:"2024-03-31"},"2024-03-30"),{startIso:"2024-02-01",endIso:"2024-02-29",currentEnd:"2024-03-30",partial:true});
console.log("Calendar, comparisons and entry-state tests passed");
