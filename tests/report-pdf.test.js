/* node tests/report-pdf.test.js */
const assert=require("node:assert/strict");
const P=require("../report-pdf.js");
const rows=[
 {id:"a",date:"2026-02-01",drink:"Alus",units:2,grams:20},
 {id:"b",date:"2026-02-01",drink:"Alus",units:2,grams:20},
 {id:"c",date:"2026-02-03",drink:"Vynas",units:0,grams:0},
 {id:"d",date:"2026-02-05",drink:"Vynas",units:1,grams:10},
 {id:"out",date:"2026-03-01",drink:"Alus",units:10,grams:100}
];
const s=P.summarize({entries:rows,dryDays:["2026-02-01","2026-02-02","2026-02-02","2026-02-05"],start:"2026-02-01",end:"2026-02-06"});
assert.equal(s.entries,4);
assert.equal(s.units,5);
assert.equal(s.grams,50);
assert.equal(s.calendarDays,6);
assert.equal(s.alcoholDays,2);
assert.equal(s.dryDays,1); // duplicated dry dates count once; alcohol overrides dry.
assert.equal(s.zeroDays,1);
assert.equal(s.unknownDays,2);
assert.equal(s.knownDays,4);
assert.equal(s.breakdown[0].label,"Alus");
assert.equal(s.breakdown[0].count,2);
assert.equal(s.buckets.length,6);
assert.equal(s.buckets[1].knownDays,1);
assert.equal(s.buckets[3].knownDays,0);
assert.match(P.summaryText(s),/Dienų be duomenų: 2/);
assert.match(P.summaryText(s),/Vartojimo dinamika/);
assert.equal(P.summarize({entries:[],dryDays:[],start:"2024-02-01",end:"2024-02-29"}).unknownDays,29);
assert.throws(()=>P.summarize({start:"2026-02-29",end:"2026-03-01"}),/tinkamą/);
assert.throws(()=>P.summarize({start:"2026-12-31",end:"2026-01-01"}),/tinkamą/);
assert.deepEqual(P.reportRange("previousMonth","2024-03-30"),{start:"2024-02-01",end:"2024-02-29"});
assert.deepEqual(P.reportRange("year","2026-12-29"),{start:"2026-01-01",end:"2026-12-29"});
assert.deepEqual(P.reportRange("previousYear","2026-12-29"),{start:"2025-01-01",end:"2025-12-31"});
const annual=P.summarize({entries:rows,dryDays:[],start:"2026-01-01",end:"2026-12-31"});
assert.equal(annual.buckets.length,12);
assert.equal(annual.buckets.reduce((v,b)=>v+b.units,0),15);
assert.equal(annual.buckets.reduce((v,b)=>v+b.days,0),365);
const longer=P.summarize({entries:rows,dryDays:[],start:"2024-02-05",end:"2026-12-29"});
assert.ok(longer.buckets.length<=12);
assert.equal(longer.buckets.reduce((v,b)=>v+b.days,0),longer.calendarDays);
assert.equal(longer.buckets.reduce((v,b)=>v+b.units,0),longer.units);
const many=Array.from({length:230},(_,i)=>({id:i,date:"2026-12-01",drink:"Alus",units:1,grams:10}));
assert.equal(P.summarize({entries:many,start:"2026-12-01",end:"2026-12-31"}).entries,230);
assert.equal(P.summarize({entries:many,start:"2026-12-01",end:"2026-12-31"}).units,230);
const kinds=Array.from({length:12},(_,i)=>({drink:"Kategorija "+i,units:i,grams:i*10,date:"2026-12-01"}));
const capped=P.summarize({entries:kinds,start:"2026-12-01",end:"2026-12-01"});
assert.equal(capped.breakdown.length,8);
assert.equal(capped.breakdown.reduce((v,e)=>v+e.units,0),capped.units);
assert.equal(capped.breakdown.reduce((v,e)=>v+e.count,0),12);
// PDF container xref offsets and image-stream length are byte-correct, including binary bytes.
const jpeg=new Uint8Array([255,216,1,2,128,255,217]);
const bytes=P.buildPdf(jpeg,1240,1754);
const latin=Buffer.from(bytes).toString("latin1");
assert.ok(latin.startsWith("%PDF-1.4"));
assert.ok(latin.endsWith("%%EOF\n"));
const xref=parseInt(latin.match(/startxref\n(\d+)\n/)[1],10);
assert.equal(latin.slice(xref,xref+4),"xref");
const lines=latin.slice(xref).split("\n");
assert.equal(lines[1],"0 6");
for(let i=1;i<=5;i++){
  const offset=parseInt(lines[i+2].slice(0,10),10);
  assert.equal(latin.slice(offset,offset+7),i+" 0 obj");
}
assert.match(latin,/\/Subtype \/Image .*\/Length 7/);
assert.ok(Buffer.from(bytes).includes(Buffer.from(jpeg)));
assert.throws(()=>P.buildPdf(new Uint8Array([0,1]),1,1),/JPEG/);
assert.throws(()=>P.buildPdf(jpeg,0,2),/dydis/);
console.log("Report data and PDF container tests passed");
