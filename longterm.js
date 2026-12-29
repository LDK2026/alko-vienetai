/* Long-term reports; private in-memory calculations only. */
(function(root){
  "use strict";
  const DAY=86400000;
  const MONTHS=["sausis","vasaris","kovas","balandis","gegužė","birželis","liepa","rugpjūtis","rugsėjis","spalis","lapkritis","gruodis"];
  let selectedView="year", selectedYear=null, selectedWindow=90, grouping="week";
  function pad(n){return String(n).padStart(2,"0");}
  function todayLocal(){const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
  function toDate(s){return new Date(s+"T00:00:00Z");}
  function iso(d){return d.toISOString().slice(0,10);}
  function validDate(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=toDate(s);return Number.isFinite(d.getTime())&&iso(d)===s;}
  function plusDays(s,n){return iso(new Date(toDate(s).getTime()+n*DAY));}
  function startMonth(s){return s.slice(0,7)+"-01";}
  function nextMonth(s){const d=toDate(startMonth(s));d.setUTCMonth(d.getUTCMonth()+1);return iso(d);}
  function endMonth(s){return plusDays(nextMonth(s),-1);}
  function dayOfWeek(s){return (toDate(s).getUTCDay()+6)%7;}
  function minDate(a,b){return a<b?a:b;}
  function validUnits(e){const n=Number(e.units);return Number.isFinite(n)&&n>=0;}
  function indexDays(entries,dryDays){
    const map=new Map();
    for(const entry of Array.isArray(entries)?entries:[]){
      if(!entry||!validDate(entry.date)||!validUnits(entry))continue;
      const v=map.get(entry.date)||{units:0,count:0,dry:false};
      v.units+=Number(entry.units);v.count++;
      map.set(entry.date,v);
    }
    const marks=Array.isArray(dryDays)||dryDays instanceof Set?dryDays:[];
    for(const date of marks){
      if(!validDate(date))continue;
      const v=map.get(date)||{units:0,count:0,dry:false};
      if(v.units===0)v.dry=true;
      map.set(date,v);
    }
    return map;
  }
  function summarize(map,start,end){
    const out={start,end,total:0,calendarDays:0,knownDays:0,unknownDays:0,alcoholDays:0,dryDays:0,zeroDays:0,averageKnown:null};
    if(!validDate(start)||!validDate(end)||start>end)return out;
    for(let s=start;s<=end;s=plusDays(s,1)){
      out.calendarDays++;
      const day=map.get(s);
      if(!day){out.unknownDays++;continue;}
      out.knownDays++;out.total+=day.units;
      if(day.units>0)out.alcoholDays++;
      else if(day.dry)out.dryDays++;
      else out.zeroDays++;
    }
    if(out.knownDays)out.averageKnown=out.total/out.knownDays;
    return out;
  }
  function buckets(map,start,end,group){
    const rows=[];
    if(!validDate(start)||!validDate(end)||start>end)return rows;
    let s=start;
    while(s<=end){
      let e=s;
      if(group==="week")e=minDate(plusDays(s,6-dayOfWeek(s)),end);
      if(group==="month")e=minDate(endMonth(s),end);
      rows.push(summarize(map,s,e));
      s=plusDays(e,1);
    }
    return rows;
  }
  function previousYearEnd(end){
    const prefix=String(Number(end.slice(0,4))-1).padStart(4,"0");
    const proposal=prefix+end.slice(4);
    return validDate(proposal)?proposal:prefix+"-02-28";
  }
  function yearlyReport({entries=[],dryDays=[],year,today=todayLocal()}={}){
    const current=Number(today.slice(0,4));
    let y=Number(year);
    if(!Number.isInteger(y)||y<1900||y>current)y=current;
    const prefix=String(y);
    const start=prefix+"-01-01",end=minDate(prefix+"-12-31",today);
    const map=indexDays(entries,dryDays);
    const summary=summarize(map,start,end);
    const prevStart=String(y-1)+"-01-01",prevEnd=previousYearEnd(end);
    const previous=summarize(map,prevStart,prevEnd);
    const months=MONTHS.map((label,i)=>{
      const s=prefix+"-"+pad(i+1)+"-01";
      if(s>end)return {...summarize(map,s,""),label,future:true,partial:false};
      const last=endMonth(s);
      return {...summarize(map,s,minDate(last,end)),label,future:false,partial:last>end};
    });
    const recorded=months.filter(m=>m.knownDays>0);
    const min=recorded.length?recorded.reduce((a,b)=>a.total<=b.total?a:b):null;
    const max=recorded.length?recorded.reduce((a,b)=>a.total>=b.total?a:b):null;
    const difference=summary.knownDays&&previous.knownDays?summary.total-previous.total:null;
    return {year:y,currentYear:current,summary,previous,months,min,max,difference};
  }
  function rollingReport({entries=[],dryDays=[],days=90,group="week",today=todayLocal()}={}){
    const window=[30,90,365].includes(Number(days))?Number(days):90;
    const requestedGroup=["day","week","month"].includes(group)?group:"week";
    const start=plusDays(today,-(window-1));
    const map=indexDays(entries,dryDays);
    return {days:window,group:requestedGroup,summary:summarize(map,start,today),rows:buckets(map,start,today,requestedGroup)};
  }
  function format(n){return n===null||n===undefined?"—":n.toLocaleString("lt-LT",{minimumFractionDigits:1,maximumFractionDigits:1});}
  function dateLabel(s){return s.slice(5,7)+"-"+s.slice(8);}
  function dateRange(a,b){return a===b?a:a+" – "+b;}
  function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
  function button(label,cls,active,click,aria){const node=el("button",cls,label);node.type="button";if(active!==null)node.setAttribute("aria-pressed",String(active));if(aria)node.setAttribute("aria-label",aria);node.addEventListener("click",click);return node;}
  function metric(grid,label,value,detail){
    const node=el("div","lt-metric");
    node.append(el("small","",label),el("strong","",value));
    if(detail)node.append(el("small","lt-note",detail));
    grid.append(node);
  }
  function coverage(s){return s.knownDays+" iš "+s.calendarDays+" dokumentuotos dienos";}
  function summaryView(container,s){
    const grid=el("div","lt-metrics");
    metric(grid,"Užregistruota",s.knownDays?format(s.total)+" vnt.":"—","Tik turimi įrašai");
    metric(grid,"Vidurkis dokumentuotai dienai",s.averageKnown===null?"—":format(s.averageKnown)+" vnt.",coverage(s));
    container.append(grid);
    const status=el("div","lt-coverage");
    const labels=[["lt-alcohol","Su alkoholio įrašu",s.alcoholDays],["lt-dry","Patvirtinta be alkoholio",s.dryDays],["lt-zero","Įrašyta 0 vnt.",s.zeroDays],["lt-unknown","Nėra duomenų",s.unknownDays]];
    for(const [cls,label,count] of labels){
      const row=el("span","lt-status "+cls);
      row.append(el("strong","",String(count)),el("span","",label));
      status.append(row);
    }
    container.append(status);
  }
  function chart(container,rows,labelFor,scroll){
    const chart=el("div","lt-chart"+(scroll?" lt-chart-scroll":""));
    chart.setAttribute("role","list");
    chart.setAttribute("aria-label","Užregistruoti vienetai ir dienų duomenų aprėptis");
    if(scroll){chart.tabIndex=0;chart.setAttribute("aria-label","Slenkamas laikotarpių sąrašas");}
    const max=Math.max(1,...rows.map(r=>r.total));
    for(const r of rows){
      const row=el("div","lt-chart-row"+(!r.knownDays?" lt-chart-empty":""));
      row.setAttribute("role","listitem");
      const left=el("div","lt-chart-label");
      left.append(el("strong","",labelFor(r)));
      left.append(el("small","",r.future?"Ateityje":r.knownDays+"/"+r.calendarDays+" d."));
      const bar=el("span","lt-track");
      bar.setAttribute("aria-hidden","true");
      const fill=el("span","lt-fill");
      fill.style.width=Math.max(0,Math.min(100,r.total/max*100))+"%";
      bar.append(fill);
      const value=el("span","lt-chart-value",r.knownDays?format(r.total):"—");
      row.append(left,bar,value);
      chart.append(row);
    }
    container.append(chart);
  }
  function yearView(container,options,rerender){
    const report=yearlyReport({...options,year:selectedYear});
    selectedYear=report.year;
    const nav=el("div","lt-nav");
    const back=button("‹","lt-nav-btn",null,()=>{selectedYear--;rerender();},"Ankstesni metai");
    back.disabled=selectedYear<=1900;
    const forward=button("›","lt-nav-btn",null,()=>{selectedYear++;rerender();},"Kiti metai");
    forward.disabled=selectedYear>=report.currentYear;
    nav.append(back,el("strong","",String(report.year)+" m."),forward);
    container.append(nav,el("p","lt-subtitle",dateRange(report.summary.start,report.summary.end)));
    summaryView(container,report.summary);
    const comparisons=el("div","lt-metrics");
    const diff=report.difference;
    let deltaText="—";
    if(diff!==null)deltaText=(diff>0?"+":diff<0?"−":"")+format(Math.abs(diff))+" vnt.";
    metric(comparisons,"Palyginti su "+(report.year-1)+" m.",deltaText,report.previous.knownDays?format(report.previous.total)+" vnt.; "+coverage(report.previous):"Ankstesnių įrašų nėra");
    if(report.min&&report.max){
      metric(comparisons,"Mažiausia / didžiausia užregistruota suma",format(report.min.total)+" / "+format(report.max.total)+" vnt.",report.min.label+" / "+report.max.label);
    }else{
      metric(comparisons,"Mažiausia / didžiausia užregistruota suma","—","Nėra dokumentuotų mėnesių");
    }
    container.append(comparisons,el("p","lt-note","Palygintas tas pats kalendorinis laikotarpis: "+dateRange(report.previous.start,report.previous.end)+". Skirtumai priklauso ir nuo duomenų pilnumo. Neįvertinami mėnesiai be duomenų."));
    container.append(el("h4","", "Metų mėnesiai"));
    chart(container,report.months,r=>r.label+(r.partial?" *":""),false);
    container.append(el("p","lt-note","* Einamasis mėnuo, dar nepilnas. Brūkšnys reiškia, kad duomenų nėra (arba mėnuo dar neprasidėjo)."));
  }
  function rollingView(container,options,rerender){
    const win=el("div","lt-segment");
    for(const days of [30,90,365])win.append(button(days+" d.","lt-toggle",selectedWindow===days,()=>{
      selectedWindow=days;grouping=days===30?"day":days===90?"week":"month";rerender();
    }));
    container.append(win);
    const r=rollingReport({...options,days:selectedWindow,group:grouping});
    container.append(el("p","lt-subtitle",dateRange(r.summary.start,r.summary.end)));
    summaryView(container,r.summary);
    const g=el("div","lt-segment");
    for(const [id,label] of [["day","Dienos"],["week","Savaitės"],["month","Mėnesiai"]]){
      g.append(button(label,"lt-toggle",grouping===id,()=>{grouping=id;rerender();}));
    }
    container.append(g,el("p","lt-note","Laikotarpiai be įrašų rodomi brūkšniu. Kairėje – dokumentuotų ir visų kalendorinių dienų skaičius."));
    chart(container,r.rows,row=>row.start===row.end?dateLabel(row.start):dateLabel(row.start)+"–"+dateLabel(row.end),r.rows.length>14);
  }
  function render(options={}){
    const node=document.getElementById("longtermExtra");
    if(!node)return;
    const safe={...options,today:validDate(options.today)?options.today:todayLocal()};
    node.replaceChildren();
    const section=el("section","lt-panel");section.append(el("h3","","Ilgalaikė analizė"));
    const rerender=()=>{
      // Preserve keyboard focus when switching a report or navigating between periods.
      const current=document.activeElement;
      const label=current&&node.contains(current)?current.getAttribute("aria-label")||current.textContent:null;
      render(safe);
      if(label){const replacement=Array.from(node.querySelectorAll("button")).find(b=>(b.getAttribute("aria-label")||b.textContent)===label&&!b.disabled);if(replacement)replacement.focus();}
    };
    const tabs=el("div","lt-segment");
    tabs.append(button("Metinė ataskaita","lt-toggle",selectedView==="year",()=>{selectedView="year";rerender();}),button("30 / 90 / 365 dienos","lt-toggle",selectedView==="rolling",()=>{selectedView="rolling";rerender();}));
    section.append(tabs);
    if(selectedView==="year")yearView(section,safe,rerender);
    else rollingView(section,safe,rerender);
    node.append(section);
  }
  const api={render,indexDays,summarize,buckets,yearlyReport,rollingReport,previousYearEnd};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.AlkoLongterm=api;
})(typeof window!=="undefined"?window:null);
