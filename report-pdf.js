/* Offline, local-only report preview and PDF. No persistence or network calls. */
(function(root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.AlkoPDF = api;
})(typeof window !== "undefined" ? window : null, function() {
  "use strict";
  const DAY = 86400000;
  const MONTHS = ["saus.", "vas.", "kov.", "bal.", "geg.", "birž.", "liep.", "rugp.", "rugs.", "spal.", "lapkr.", "gruod."];
  let selected = null;
  let exportInProgress = false;
  function pad(n){return String(n).padStart(2,"0");}
  function todayIso(){const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
  function validIso(s){
    if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
    const d = new Date(s+"T00:00:00Z");
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
  }
  function time(s){return new Date(s+"T00:00:00Z").getTime();}
  function shift(s,n){return new Date(time(s)+n*DAY).toISOString().slice(0,10);}
  function span(a,b){return Math.floor((time(b)-time(a))/DAY)+1;}
  function monthShift(s,n){const d=new Date(s.slice(0,7)+"-01T00:00:00Z");d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10);}
  function monthEnd(s){return shift(monthShift(s,1),-1);}
  function n(v){const x=Number(v);return Number.isFinite(x)&&x>=0?x:0;}
  function fmt(v, digits=1){return n(v).toLocaleString("lt-LT",{minimumFractionDigits:digits,maximumFractionDigits:digits});}
  function reportRange(preset,today=todayIso()){
    if(!validIso(today))throw Error("Netinkama šiandienos data.");
    const month=today.slice(0,7)+"-01", year=today.slice(0,4)+"-01-01";
    if(preset==="previousMonth") {const start=monthShift(month,-1);return {start,end:monthEnd(start)};}
    if(preset==="year")return {start:year,end:today};
    if(preset==="previousYear"){const y=String(Number(today.slice(0,4))-1).padStart(4,"0");return {start:y+"-01-01",end:y+"-12-31"};}
    return {start:month,end:today};
  }
  function breakdown(entries) {
    const map=new Map();
    for(const entry of entries){
      const label=typeof entry.drink==="string"&&entry.drink.trim()?entry.drink.trim():"Nenurodyta";
      const item=map.get(label)||{label,units:0,count:0};
      item.units+=n(entry.units);item.count++;map.set(label,item);
    }
    const items=[...map.values()].sort((a,b)=>b.units-a.units||b.count-a.count||a.label.localeCompare(b.label,"lt"));
    if(items.length<=7)return items;
    return [...items.slice(0,7),{label:"Likusios rūšys ("+(items.length-7)+")",units:items.slice(7).reduce((s,e)=>s+e.units,0),count:items.slice(7).reduce((s,e)=>s+e.count,0)}];
  }
  function bucketRanges(start,end) {
    const days=span(start,end), months=(+end.slice(0,4)-+start.slice(0,4))*12+(+end.slice(5,7)-+start.slice(5,7))+1;
    const result=[];
    if(days<=12){
      for(let d=start;d<=end;d=shift(d,1))result.push({start:d,end:d,label:d.slice(5)});
    }else if(days<=62){
      const width=Math.ceil(days/Math.min(10,Math.ceil(days/7)));
      for(let i=0;i<days;i+=width){const a=shift(start,i),b=shift(start,Math.min(days-1,i+width-1));result.push({start:a,end:b,label:a.slice(5)+" – "+b.slice(5)});}
    }else{
      const width=Math.ceil(months/12);
      for(let i=0;i<months;i+=width){
        const first=monthShift(start,i), last=monthEnd(monthShift(first,width-1));
        const a=first<start?start:first,b=last>end?end:last;
        const label=width===1?MONTHS[+first.slice(5,7)-1]+" "+first.slice(0,4):a.slice(0,7)+" – "+b.slice(0,7);
        result.push({start:a,end:b,label});
      }
    }
    return result;
  }
  function summarize({entries=[],dryDays=[],start,end}){
    if(!validIso(start)||!validIso(end)||start>end)throw Error("Pasirink tinkamą laikotarpį.");
    const accepted=entries.filter(e=>e&&validIso(e.date)&&e.date>=start&&e.date<=end);
    const days=new Map();
    let units=0,grams=0;
    for(const e of accepted){
      let day=days.get(e.date)||{units:0,count:0};
      day.units+=n(e.units);day.count++;days.set(e.date,day);
      units+=n(e.units);grams+=n(e.grams);
    }
    const dry=new Set(dryDays||[]);
    const explicitDry=[...dry].filter(d=>validIso(d)&&d>=start&&d<=end&&!(days.get(d)?.units>0));
    const drySet=new Set(explicitDry);
    const alcoholDays=[...days.entries()].filter(([,d])=>d.units>0).map(([d])=>d);
    const zeroDays=[...days.entries()].filter(([d,v])=>v.units===0&&!drySet.has(d)).map(([d])=>d);
    const calendarDays=span(start,end);
    const known=alcoholDays.length+zeroDays.length+explicitDry.length;
    const unknown=calendarDays-known;
    const buckets=bucketRanges(start,end).map(b=>{
      let bucketUnits=0, recorded=0, confirmed=0;
      for(const [date,value] of days)if(date>=b.start&&date<=b.end){bucketUnits+=value.units;recorded++;}
      for(const date of explicitDry)if(date>=b.start&&date<=b.end&&!days.has(date))confirmed++;
      return {...b,units:bucketUnits,knownDays:recorded+confirmed,days:span(b.start,b.end)};
    });
    return {start,end,units,grams,entries:accepted.length,calendarDays,knownDays:known,alcoholDays:alcoholDays.length,dryDays:explicitDry.length,zeroDays:zeroDays.length,unknownDays:unknown,breakdown:breakdown(accepted),buckets};
  }
  function summaryText(s) {
    const lines=[
      "ALKO VIENETAI · ASMENINĖ ATASKAITA",s.start+" – "+s.end,"",
      "Užregistruota: "+fmt(s.units)+" vnt.",
      "Gryno alkoholio: "+fmt(s.grams,1)+" g",
      "Įrašų: "+s.entries,
      "Dienų su duomenimis: "+s.knownDays+" iš "+s.calendarDays,
      "Dienų su alkoholio įrašais: "+s.alcoholDays,
      "Patvirtinta be alkoholio: "+s.dryDays,
      "Užregistruota 0 vnt. (nepatvirtinta): "+s.zeroDays,
      "Dienų be duomenų: "+s.unknownDays,"",
      "Pagal gėrimo rūšį:"
    ];
    if(s.breakdown.length)for(const e of s.breakdown)lines.push(e.label+": "+fmt(e.units)+" vnt. ("+e.count+" įr.)");
    else lines.push("Įrašų nėra.");
    lines.push("","Vartojimo dinamika:");
    for(const b of s.buckets)lines.push(b.label+": "+(b.knownDays?fmt(b.units)+" vnt.":"nėra duomenų")+" · "+b.knownDays+"/"+b.days+" d.");
    lines.push("","1 SAV = 10 g gryno alkoholio. Ataskaitoje skaičiuojami tik įvesti duomenys; nepažymėtos dienos nėra laikomos dienomis be alkoholio.");
    return lines.join("\n");
  }
  // Raster-only PDF: browser canvas renders Lithuanian glyphs locally, no font,
  // analytics, server upload, or cross-device dependency. A4 page with JPEG XObject.
  function ascii(str) {
    const bytes=new Uint8Array(str.length);
    for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);if(c>127)throw Error("PDF antraštė turi būti ASCII.");bytes[i]=c;}
    return bytes;
  }
  function buildPdf(jpeg,width,height) {
    if(!(jpeg instanceof Uint8Array)||jpeg.length<4||jpeg[0]!==255||jpeg[1]!==216||jpeg[jpeg.length-2]!==255||jpeg[jpeg.length-1]!==217)throw Error("Netinkamas JPEG vaizdas.");
    if(!Number.isInteger(width)||width<=0||!Number.isInteger(height)||height<=0)throw Error("Netinkamas ataskaitos dydis.");
    const chunks=[], offsets=[0];let length=0;
    const push=(v)=>{const a=typeof v==="string"?ascii(v):v;chunks.push(a);length+=a.length;};
    const obj=(id, parts)=>{offsets[id]=length;push(id+" 0 obj\n");for(const a of parts)push(a);push("\nendobj\n");};
    push("%PDF-1.4\n");
    push(new Uint8Array([37,226,227,207,211,10]));
    obj(1,["<< /Type /Catalog /Pages 2 0 R >>"]);
    obj(2,["<< /Type /Pages /Kids [3 0 R] /Count 1 >>"]);
    obj(3,["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>"]);
    obj(4,["<< /Type /XObject /Subtype /Image /Width "+width+" /Height "+height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+jpeg.length+" >>\nstream\n",jpeg,"\nendstream"]);
    const content="q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n";
    obj(5,["<< /Length "+ascii(content).length+" >>\nstream\n",content,"endstream"]);
    const xref=length;
    push("xref\n0 6\n0000000000 65535 f \n");
    for(let i=1;i<=5;i++)push(String(offsets[i]).padStart(10,"0")+" 00000 n \n");
    push("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");
    const result=new Uint8Array(length);let cursor=0;
    for(const chunk of chunks){result.set(chunk,cursor);cursor+=chunk.length;}
    return result;
  }
  function drawReport(s) {
    const canvas=document.createElement("canvas");
    canvas.width=1240;canvas.height=1754;
    const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("Nepavyko paruošti PDF.");
    const W=canvas.width, dark="#16261e", gray="#52645a", green="#0f5132", line="#dbe4dc", pale="#eef4ed", x=75, max=W-150;
    ctx.fillStyle="#fff";ctx.fillRect(0,0,W,canvas.height);
    function text(t,px,py,size=28,color=dark,weight=400,align="left",maxWidth) {
      ctx.font=weight+" "+size+"px Arial, sans-serif";ctx.fillStyle=color;ctx.textAlign=align;
      if(maxWidth===undefined)ctx.fillText(String(t),px,py);else ctx.fillText(String(t),px,py,maxWidth);
    }
    function rule(y){ctx.fillStyle=line;ctx.fillRect(x,y,max,2);}
    function fit(t,width,size=26){ctx.font="400 "+size+"px Arial, sans-serif";let v=String(t);if(ctx.measureText(v).width<=width)return v;while(v.length&&ctx.measureText(v+"…").width>width)v=v.slice(0,-1);return v+"…";}
    text("ALKO VIENETAI",x,97,26,green,700);
    text("Asmeninė ataskaita",x,158,56,dark,700);
    text(s.start+" – "+s.end,x,209,29,gray);
    rule(242);
    const cardW=(max-22)/2;
    for(const [i,pair] of [["Užregistruota",fmt(s.units)+" vnt."],["Gryno alkoholio",fmt(s.grams,1)+" g"]].entries()){
      const at=x+i*(cardW+22);ctx.fillStyle=pale;ctx.fillRect(at,270,cardW,132);
      text(pair[0],at+25,311,25,gray);text(pair[1],at+25,370,44,green,700);
    }
    text("Įrašų: "+s.entries+"   ·   Dienų su duomenimis: "+s.knownDays+" iš "+s.calendarDays,x,453,27,gray);
    rule(478);
    text("Laikotarpio dienos",x,529,35,dark,700);
    const metrics=[["Su alkoholio įrašais",s.alcoholDays],["Patvirtinta be alkoholio",s.dryDays],["0 vnt. (nepatvirtinta)",s.zeroDays],["Be duomenų",s.unknownDays]];
    metrics.forEach(([label,value],i)=>{const y=573+i*44;text(label,x,y,27,gray);text(value,W-x,y,28,dark,700,"right");});
    rule(735);
    text("Pagal gėrimo rūšį",x,782,35,dark,700);
    if(!s.breakdown.length)text("Įrašų nėra.",x,827,27,gray);
    for(const [i,e] of s.breakdown.entries()){
      const y=828+i*36;text(fit(e.label,720),x,y,25);text(fmt(e.units)+" vnt.",W-x,y,25,green,700,"right");
    }
    rule(1111);
    text("Vartojimo dinamika",x,1158,35,dark,700);
    text("Užregistruoti vnt. · dienų su duomenimis dalis",x,1193,24,gray);
    const barX=x+320, barW=385, peak=Math.max(1,...s.buckets.map(b=>b.units));
    for(const [i,b] of s.buckets.entries()){
      const y=1234+i*33;
      text(fit(b.label,300,23),x,y,23,gray);
      if (b.knownDays) {
        ctx.fillStyle=pale;ctx.fillRect(barX,y-16,barW,14);
        if(b.units>0){ctx.fillStyle=green;ctx.fillRect(barX,y-16,Math.max(3,barW*b.units/peak),14);}
        text(fmt(b.units)+"  ·  "+b.knownDays+"/"+b.days+" d.",W-x,y,22,dark,500,"right");
      } else text("nėra duomenų  ·  0/"+b.days+" d.",W-x,y,22,gray,400,"right");
    }
    rule(1644);
    text("1 SAV = 10 g gryno alkoholio. Skaičiuojami tik įvesti duomenys.",x,1683,23,gray);
    text("Nepažymėtos dienos nėra laikomos dienomis be alkoholio.",x,1716,23,gray);
    const encoded=canvas.toDataURL("image/jpeg",0.9).split(",")[1];if(!encoded)throw Error("Nepavyko sukurti ataskaitos vaizdo.");
    const raw=atob(encoded), bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    return new Blob([buildPdf(bytes,W,canvas.height)],{type:"application/pdf"});
  }
  function el(tag,klass,value){const node=document.createElement(tag);if(klass)node.className=klass;if(value!==undefined)node.textContent=String(value);return node;}
  function appendSummary(target,s){
    target.replaceChildren();
    const grid=el("div","ap-report-grid");
    [["Užregistruota",fmt(s.units)+" vnt."],["Gryno alkoholio",fmt(s.grams,1)+" g"],["Įrašai",s.entries],["Dienos su duomenimis",s.knownDays+" / "+s.calendarDays]].forEach(([label,value])=>{
      const card=el("div","ap-report-metric");card.append(el("small","",label),el("strong","",value));grid.append(card);
    });
    target.append(grid);
    const days=el("dl","ap-report-counts");
    [["Su alkoholio įrašais",s.alcoholDays],["Patvirtinta be alkoholio",s.dryDays],["0 vnt. (nepatvirtinta)",s.zeroDays],["Be duomenų",s.unknownDays]].forEach(([label,value])=>days.append(el("dt","",label),el("dd","",value)));
    target.append(days,el("h4","","Pagal gėrimo rūšį"));
    const types=el("dl","ap-report-counts");
    if(!s.breakdown.length)target.append(el("p","muted small","Įrašų nėra."));
    else {s.breakdown.forEach(e=>types.append(el("dt","",e.label),el("dd","",fmt(e.units)+" vnt.")));target.append(types);}
    target.append(el("h4","","Vartojimo dinamika"));
    const list=el("ul","ap-report-chart"), max=Math.max(1,...s.buckets.map(b=>b.units));
    s.buckets.forEach(b=>{
      const li=el("li");const row=el("div","ap-report-chart-label");row.append(el("span","",b.label),el("strong","",b.knownDays?fmt(b.units)+" vnt.":"Nėra duomenų"));li.append(row);
      const track=el("div","ap-report-track"),fill=el("span");track.setAttribute("aria-hidden","true");fill.style.width=(100*b.units/max)+"%";track.append(fill);
      li.append(track,el("small","",b.knownDays+"/"+b.days+" d. su duomenimis"));list.append(li);
    });target.append(list);
    target.append(el("p","muted small","Ataskaitoje skaičiuojami tik įvesti duomenys. Nepažymėtos dienos nėra laikomos dienomis be alkoholio."));
  }
  async function fallbackExport({blob,filename}){
    if(typeof window.showSaveFilePicker==="function"){
      try{const h=await window.showSaveFilePicker({suggestedName:filename,types:[{description:"PDF",accept:{"application/pdf":[".pdf"]}}]});const w=await h.createWritable();await w.write(blob);await w.close();return "saved";}
      catch(e){if(e?.name==="AbortError")return "cancel";}
    }
    const file=typeof File!=="undefined"?new File([blob],filename,{type:"application/pdf"}):null;
    if(file&&navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file],title:"Alko Vienetai – ataskaita"});return "share";}
      catch(e){if(e?.name==="AbortError")return "cancel";}
    }
    const url=URL.createObjectURL(blob), link=el("a");link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    return "attempt";
  }
  function render({entries=[],dryDays=[],onExport,today=todayIso()}={}){
    const mount=document.querySelector("#reportExtra");if(!mount)return;
    const previousOpen=mount.querySelector("details.ap-report")?.open;
    if(!selected)selected={preset:"month",...reportRange("month",today)};
    mount.replaceChildren();
    const panel=el("details","ap-report");if(previousOpen)panel.open=true;
    panel.append(el("summary","","Asmeninė PDF ataskaita"));
    const intro=el("p","muted small","Pasirink mėnesį, metus arba savo laikotarpį. Ataskaita sukuriama tik šiame įrenginyje.");
    const form=el("div","ap-report-form"), selectLabel=el("label","","Laikotarpis"), select=el("select");
    [["month","Šis mėnuo"],["previousMonth","Praėjęs mėnuo"],["year","Šie metai"],["previousYear","Praėję metai"],["custom","Pasirinktas laikotarpis"]].forEach(([v,label])=>{const o=el("option","",label);o.value=v;select.append(o);});
    select.value=selected.preset;selectLabel.append(select);form.append(selectLabel);
    const dates=el("div","ap-report-dates"),startLabel=el("label","","Nuo"),endLabel=el("label","","Iki");
    const start=el("input"),end=el("input");start.type=end.type="date";start.max=end.max=today;start.value=selected.start;end.value=selected.end;
    startLabel.append(start);endLabel.append(end);dates.append(startLabel,endLabel);form.append(dates);
    const preview=el("div","ap-report-preview"), actions=el("div","ap-report-actions");
    const pdf=el("button","primary-button","Paruošti PDF");pdf.type="button";
    const copy=el("button","secondary-button","Kopijuoti suvestinę");copy.type="button";
    const print=el("button","secondary-button","Spausdinti");print.type="button";
    actions.append(pdf,copy,print);
    const status=el("p","muted small");status.setAttribute("role","status");
    const fallback=el("details","ap-report-fallback");fallback.append(el("summary","","Tekstinė suvestinė, jei failas neatsisiunčia"));
    const field=el("textarea");field.readOnly=true;field.rows=7;field.setAttribute("aria-label","Asmeninės ataskaitos tekstas");fallback.append(field);
    panel.append(intro,form,preview,actions,status,fallback);mount.append(panel);
    let summary=null,prepared=null;
    function recalc(){
      prepared=null;pdf.textContent="Paruošti PDF";
      try{
        if(!validIso(start.value)||!validIso(end.value)||start.value>end.value||end.value>today)throw Error("Pasirink tinkamas datas iki šiandien.");
        summary=summarize({entries,dryDays,start:start.value,end:end.value});
        selected={preset:select.value,start:start.value,end:end.value};appendSummary(preview,summary);field.value=summaryText(summary);status.textContent="";pdf.disabled=exportInProgress;copy.disabled=false;print.disabled=false;
      }catch(e){summary=null;preview.replaceChildren();field.value="";status.textContent=e.message;pdf.disabled=true;copy.disabled=true;print.disabled=true;}
    }
    select.addEventListener("change",()=>{if(select.value!=="custom"){const r=reportRange(select.value,today);start.value=r.start;end.value=r.end;}recalc();});
    for(const input of [start,end])input.addEventListener("change",()=>{select.value="custom";recalc();});
    pdf.addEventListener("click",async()=>{
      if(!summary||exportInProgress)return;
      if(!prepared){
        try {
          const s=summary, blob=drawReport(s);
          prepared={blob,filename:"alko-ataskaita-"+s.start+"-"+s.end+".pdf",summaryText:summaryText(s)};
          pdf.textContent="Išsaugoti PDF";status.textContent="PDF paruoštas. Spausk „Išsaugoti PDF“.";
        }catch(e){status.textContent="PDF paruošti nepavyko. Suvestinę gali nukopijuoti žemiau.";fallback.open=true;}
        return;
      }
      exportInProgress=true;pdf.disabled=true;status.textContent="Atveriamas išsaugojimas…";
      try{
        const result=await (typeof onExport==="function"?onExport(prepared):fallbackExport(prepared));
        status.textContent=result==="saved"?"PDF failas išsaugotas.":result==="share"?"PDF perduotas dalijimosi langui. Patikrink, ar išsaugojai.":result==="cancel"?"Išsaugojimas atšauktas.":"Patikrink atsisiuntimus; jei failo nėra, naudok tekstinę suvestinę.";
      }catch(e){status.textContent="PDF išsaugoti nepavyko. Suvestinę gali nukopijuoti žemiau.";fallback.open=true;}
      finally{exportInProgress=false;pdf.disabled=!summary;}
    });
    print.addEventListener("click",()=>{
      if(!summary)return;
      panel.open=true;status.textContent="Jei spausdinimo langas neatveriamas, išsaugok PDF arba nukopijuok suvestinę.";
      if(typeof window.print==="function")window.print();
    });
    copy.addEventListener("click",async()=>{
      if(!summary)return;
      fallback.open=true;field.value=summaryText(summary);
      try{await navigator.clipboard.writeText(field.value);status.textContent="Suvestinė nukopijuota. Išsaugok ją privačioje vietoje.";}
      catch(e){field.focus();field.select();field.setSelectionRange(0,field.value.length);let ok=false;try{ok=document.execCommand("copy");}catch{}status.textContent=ok?"Suvestinė nukopijuota.":"Pažymėtas visas tekstas. Paspausk „Kopijuoti“.";}
    });
    recalc();
  }
  return {render,summarize,summaryText,reportRange,buildPdf,drawReport};
});
