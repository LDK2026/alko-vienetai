/* Alko Vienetai – local goals and opt-in reminders. No network. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root)root.AlkoGoals=api;
})(typeof window!=="undefined"?window:null,function(){
  "use strict";
  let current=null;
  function iso(date){return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");}
  function fromIso(value){const parts=value.split("-").map(Number);return new Date(parts[0],parts[1]-1,parts[2]);}
  function shift(date,n){const d=new Date(date);d.setDate(d.getDate()+n);return d;}
  function validTime(v){return typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);}
  function goal(v,max){const n=Number(v);return Number.isInteger(n)&&n>=0&&n<=max?n:0;}
  function normalize(prefs={}){
    return {weeklyDryGoal:goal(prefs.weeklyDryGoal,7),monthlyDryGoal:goal(prefs.monthlyDryGoal,28),reminderEnabled:prefs.reminderEnabled===true,reminderTime:validTime(prefs.reminderTime)?prefs.reminderTime:"20:00",reminderSnoozeUntil:Number.isFinite(prefs.reminderSnoozeUntil)?prefs.reminderSnoozeUntil:0,reminderDismissedDate:typeof prefs.reminderDismissedDate==="string"?prefs.reminderDismissedDate:""};
  }
  function periodProgress(entries,dryDays,start,end,today){
    const map=new Map();
    for(const entry of entries){if(entry&&typeof entry.date==="string"){const units=Number(entry.units)||0;map.set(entry.date,(map.get(entry.date)||0)+units);}}
    const dry=new Set(dryDays);let confirmed=0,drinking=0,zeroUnconfirmed=0,unknown=0;
    for(let d=fromIso(start);iso(d)<=end&&iso(d)<=today;d=shift(d,1)){
      const day=iso(d);
      if((map.get(day)||0)>0)drinking++;
      else if(dry.has(day))confirmed++;
      else if(map.has(day))zeroUnconfirmed++;
      else unknown++;
    }
    return {confirmed,drinking,zeroUnconfirmed,unknown};
  }
  function getProgress(entries,dryDays,today){
    const d=fromIso(today),weekStart=shift(d,-((d.getDay()+6)%7)),monthStart=new Date(d.getFullYear(),d.getMonth(),1),monthEnd=new Date(d.getFullYear(),d.getMonth()+1,0);
    return {week:periodProgress(entries,dryDays,iso(weekStart),iso(shift(weekStart,6)),today),month:periodProgress(entries,dryDays,iso(monthStart),iso(monthEnd),today)};
  }
  function due(entries,dryDays,prefs,now=new Date()){
    const p=normalize(prefs),today=iso(now),time=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
    return p.reminderEnabled&&time>=p.reminderTime&&p.reminderDismissedDate!==today&&p.reminderSnoozeUntil<=now.getTime()&&!dryDays.includes(today)&&!entries.some(e=>e.date===today);
  }
  function ics(time,now=new Date()){
    if(!validTime(time))throw Error("Netinkamas laikas");
    const [hour,min]=time.split(":").map(Number);
    let first=new Date(now.getFullYear(),now.getMonth(),now.getDate(),hour,min,0);
    if(first<=now) first=shift(first,1);
    const start=iso(first).replace(/-/g,"")+"T"+time.replace(":","")+"00";
    const stamp=now.toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
    return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Alko Vienetai//Local Reminder//LT","CALSCALE:GREGORIAN","BEGIN:VEVENT","UID:dienos-irasas-"+stamp+"@alko-vienetai.local","DTSTAMP:"+stamp,"DTSTART:"+start,"DURATION:PT5M","RRULE:FREQ=DAILY","SUMMARY:Dienos įrašas","DESCRIPTION:Skirk minutę dienos įrašui.","CLASS:PRIVATE","TRANSP:TRANSPARENT","BEGIN:VALARM","TRIGGER:PT0M","ACTION:DISPLAY","DESCRIPTION:Dienos įrašas","END:VALARM","END:VEVENT","END:VCALENDAR",""].join("\r\n");
  }
  function el(tag,cls,text){const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;}
  function button(text,handler,primary=false){const x=el("button",primary?"primary-button":"secondary-button",text);x.type="button";x.addEventListener("click",handler);return x;}
  function line(label,child){const x=el("label","ag-field",label);x.append(child);return x;}
  function renderProgress(state){
    const mount=document.querySelector("#goalsExtra");if(!mount)return;
    const p=normalize(state.prefs),g=getProgress(state.entries,state.dryDays,iso(new Date()));
    mount.replaceChildren();if(!p.weeklyDryGoal&&!p.monthlyDryGoal)return;
    const box=el("section","ag-panel");box.append(el("h2",null,"Asmeniniai tikslai"));
    for(const [name,target,progress] of [["Ši savaitė",p.weeklyDryGoal,g.week],["Šis mėnuo",p.monthlyDryGoal,g.month]]){
      if(!target)continue;
      const row=el("div","ag-progress");const head=el("div","ag-head");head.append(el("span",null,name),el("strong",null,progress.confirmed+" / "+target+" d."));
      const bar=el("progress","ag-bar");bar.max=target;bar.value=Math.min(progress.confirmed,target);bar.setAttribute("aria-label",name+" patvirtintos dienos be alkoholio");
      row.append(head,bar,el("p","muted small",progress.confirmed>=target?"Tikslas pasiektas.":(target-progress.confirmed)+" patvirtintų dienų iki tikslo."),el("p","muted small","Nepatvirtintos dienos: "+(progress.unknown+progress.zeroUnconfirmed)));
      box.append(row);
    }
    mount.append(box);
  }
  function renderSettings(state){
    const mount=document.querySelector("#goalsSettings");if(!mount)return;
    const p=normalize(state.prefs);const wasOpen=mount.querySelector("details")?.open??false;mount.replaceChildren();
    const box=el("details","ag-panel");box.open=wasOpen;
    box.append(el("summary",null,"Tikslai ir priminimas"));
    box.append(el("p","muted small","Asmeniniai tikslai skaičiuojami tik iš patvirtintų dienų be alkoholio. 0 – tikslas išjungtas."));
    const week=el("input");week.type="number";week.min="0";week.max="7";week.step="1";week.id="weeklyDryGoal";week.value=p.weeklyDryGoal;week.inputMode="numeric";
    const month=el("input");month.type="number";month.min="0";month.max="28";month.step="1";month.id="monthlyDryGoal";month.value=p.monthlyDryGoal;month.inputMode="numeric";
    const enabled=el("input");enabled.type="checkbox";enabled.id="dailyReminderEnabled";enabled.checked=p.reminderEnabled;
    const time=el("input");time.type="time";time.id="dailyReminderTime";time.value=p.reminderTime;
    const goalRow=el("div","ag-goal-grid");goalRow.append(line("Savaitės tikslas, dienos",week),line("Mėnesio tikslas, dienos",month));box.append(goalRow);
    const check=el("label","ag-check");check.append(enabled,document.createTextNode("Priminti apie dienos įrašą"));box.append(check,line("Priminimo laikas",time));
    box.append(el("p","muted small","Priminimas programėlėje rodomas jai veikiant. Uždarytai programėlei pasirink telefono kalendoriaus kasdienį priminimą."));
    const status=el("p","muted small");status.setAttribute("role","status");
    box.append(button("Išsaugoti tikslus ir priminimą",()=>{
      if(!week.checkValidity()||!month.checkValidity()||!validTime(time.value)){status.textContent="Patikrink tikslus ir laiką.";return;}
      if(state.onSave({weeklyDryGoal:Number(week.value),monthlyDryGoal:Number(month.value),reminderEnabled:enabled.checked,reminderTime:time.value,reminderSnoozeUntil:0,reminderDismissedDate:""}))status.textContent="Išsaugota.";
    },true));
    box.append(button("Pridėti į telefono kalendorių",()=>{
      if(!validTime(time.value)){status.textContent="Pasirink laiką.";return;}
      state.onCalendar(ics(time.value),time.value,status);
    }),el("p","muted small","Atverk sugeneruotą .ics failą kalendoriuje ir patvirtink kartojimą. Jei nepavyksta, kalendoriuje rankiniu būdu sukurk kasdienį įvykį „Dienos įrašas“ pasirinktu laiku. Keisdamas laiką atnaujink ir kalendoriaus įvykį."),status);
    mount.append(box);
  }
  function updateReminder(){
    if(!current)return;
    const mount=document.querySelector("#reminderExtra");if(!mount)return;
    const now=new Date();
    if(!due(current.entries,current.dryDays,current.prefs,now)){mount.hidden=true;mount.replaceChildren();return;}
    if(!mount.hidden&&mount.childElementCount)return;
    mount.hidden=false;
    const box=el("section","ag-reminder");box.append(el("strong",null,"Ar šiandien suvedei dienos duomenis?"),el("p","muted small","Jei diena buvo be alkoholio, gali tai patvirtinti. Jeigu dar nebaigei, įrašą papildyk vėliau."));
    const actions=el("div","ag-actions");actions.append(button("Įrašyti",()=>current.onLog(iso(now)),true),button("Diena be alkoholio",()=>current.onDry(iso(now))),button("Vėliau",()=>current.onSave({reminderSnoozeUntil:Date.now()+60*60*1000})),button("Šiandien neberodyti",()=>current.onSave({reminderDismissedDate:iso(now)})));
    box.append(actions);mount.replaceChildren(box);
  }
  function render(state){current=state;renderProgress(state);renderSettings(state);updateReminder();}
  return {render,updateReminder,normalize,getProgress,periodProgress,due,ics,validTime};
});