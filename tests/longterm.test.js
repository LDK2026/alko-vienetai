/* node tests/longterm.test.js */
"use strict";
const assert=require("node:assert/strict");
const t=require("../longterm.js");
const entries=[
  {id:"1",date:"2026-01-02",units:2},
  {id:"2",date:"2026-01-02",units:2},
  {id:"3",date:"2026-02-10",units:0},
  {id:"4",date:"2026-02-16",units:3},
  {id:"5",date:"2026-03-01",units:50},
  {id:"p1",date:"2025-01-01",units:2},
  {id:"p2",date:"2025-02-26",units:1},
  {id:"p3",date:"2025-02-28",units:50},
  {date:"invalid",units:500},
  {date:"2026-02-30",units:500},
  {date:"2026-02-12",units:-5}
];
const dryDays=["2026-01-02","2026-01-03","2026-01-03","2026-02-10","2026-02-15"];
const y=t.yearlyReport({entries,dryDays,year:2026,today:"2026-02-27"});
assert.equal(y.summary.total,7);
assert.equal(y.summary.calendarDays,58);
assert.equal(y.summary.alcoholDays,2);
assert.equal(y.summary.dryDays,3);
assert.equal(y.summary.zeroDays,0);
assert.equal(y.summary.knownDays,5);
assert.equal(y.summary.unknownDays,53);
assert.equal(y.summary.averageKnown,1.4);
assert.equal(y.previous.end,"2025-02-27");
assert.equal(y.previous.total,3);
assert.equal(y.difference,4);
assert.equal(y.max.label,"sausis");
assert.equal(y.min.label,"vasaris");
assert.equal(y.months[1].partial,true);
assert.equal(y.months[2].future,true);
assert.equal(y.months[2].calendarDays,0);
assert.equal(t.previousYearEnd("2024-02-29"),"2023-02-28");
assert.equal(t.previousYearEnd("2024-03-01"),"2023-03-01");
const z=t.yearlyReport({entries:[{date:"2026-03-01",units:0}],year:2026,today:"2026-12-31"});
assert.equal(z.min.label,"kovas");
assert.equal(z.max.label,"kovas");
assert.equal(z.summary.knownDays,1);
assert.equal(z.summary.zeroDays,1);
assert.equal(z.summary.unknownDays,364);
assert.equal(z.summary.averageKnown,0);
assert.equal(z.difference,null);
const unknown=t.yearlyReport({entries:[],dryDays:[],year:2026,today:"2026-12-31"});
assert.equal(unknown.min,null);
assert.equal(unknown.max,null);
assert.equal(unknown.summary.averageKnown,null);
assert.equal(unknown.previous.total,0);
assert.equal(unknown.previous.knownDays,0);
assert.equal(unknown.difference,null);
for(const days of [30,90,365]){
  for(const group of ["day","week","month"]){
    const r=t.rollingReport({entries,dryDays,days,group,today:"2026-02-27"});
    assert.equal(r.summary.calendarDays,days);
    assert.equal(r.rows.reduce((s,row)=>s+row.calendarDays,0),days);
    assert.equal(r.rows.reduce((s,row)=>s+row.unknownDays,0),r.summary.unknownDays);
    assert.equal(r.rows.reduce((s,row)=>s+row.total,0),r.summary.total);
    assert.equal(r.rows[0].start,r.summary.start);
    assert.equal(r.rows.at(-1).end,r.summary.end);
    if(group==="day")assert.equal(r.rows.length,days);
  }
}
const leap=t.rollingReport({entries:[],days:365,group:"month",today:"2024-02-29"});
assert.equal(leap.summary.start,"2023-03-02");
assert.equal(leap.summary.calendarDays,365);
console.log("Long-term analytics tests passed");
