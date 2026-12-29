const GRAMS_PER_UNIT = 10;
const ETHANOL_DENSITY = 0.789;
const STORAGE_KEY = "alko.entries";
const SETTINGS_KEY = "alko.settings";
const EXPORT_VERSION = 1;
const APP_VERSION = "1.3.0";
const PREF_KEY = "alko.preferences.v12";
let storageBlocked = false;
let storageProblem = "";

const DEFAULT_SETTINGS = {
  daily: 2,
  weekly: 14,
  monthly: 60,
  yearly: 730
};

const STATS_PERIOD_LABELS = {
  week: "Savaitės vienetai",
  month: "Mėnesio vienetai",
  year: "Metų vienetai"
};

const STATS_CURRENT_LABELS = {
  week: "Ši savaitė",
  month: "Šis mėnuo",
  year: "Šie metai"
};

const STATS_EMPTY_TEXT = {
  week: "Pasirinktą savaitę įrašų nėra.",
  month: "Pasirinktą mėnesį įrašų nėra.",
  year: "Pasirinktais metais įrašų nėra."
};

const MONTH_NAMES = [
  "sausis",
  "vasaris",
  "kovas",
  "balandis",
  "gegužė",
  "birželis",
  "liepa",
  "rugpjūtis",
  "rugsėjis",
  "spalis",
  "lapkritis",
  "gruodis"
];

const drinks = [
  {
    id: "beer",
    name: "Alus",
    image: "beer.svg",
    portions: [
      { label: "Mažas", detail: "330 ml", amount: 330 },
      { label: "Bokalas", detail: "500 ml", amount: 500 },
      { label: "Pinta", detail: "568 ml", amount: 568 }
    ],
    strengths: [
      { label: "Lengvas", detail: "4.5%", abv: 4.5 },
      { label: "Įprastas", detail: "5%", abv: 5 },
      { label: "Stiprus", detail: "6.5%", abv: 6.5 }
    ]
  },
  {
    id: "wine",
    name: "Vynas",
    image: "wine.svg",
    portions: [
      { label: "Maža taurė", detail: "100 ml", amount: 100 },
      { label: "Taurė", detail: "150 ml", amount: 150 },
      { label: "Didelė taurė", detail: "175 ml", amount: 175 }
    ],
    strengths: [
      { label: "Lengvas", detail: "10.5%", abv: 10.5 },
      { label: "Sausas", detail: "12%", abv: 12 },
      { label: "Stipresnis", detail: "14%", abv: 14 }
    ]
  },
  {
    id: "vodka",
    name: "Degtinė",
    image: "vodka.svg",
    portions: [
      { label: "Maža", detail: "30 ml", amount: 30 },
      { label: "Standartinė", detail: "40 ml", amount: 40 },
      { label: "Dviguba", detail: "80 ml", amount: 80 }
    ],
    strengths: [
      { label: "Įprasta", detail: "40%", abv: 40 },
      { label: "Stipri", detail: "50%", abv: 50 }
    ]
  },
  {
    id: "whiskey",
    name: "Viskis",
    image: "whiskey.svg",
    portions: [
      { label: "Mažas", detail: "30 ml", amount: 30 },
      { label: "Standartinis", detail: "40 ml", amount: 40 },
      { label: "Dvigubas", detail: "80 ml", amount: 80 }
    ],
    strengths: [
      { label: "Įprastas", detail: "40%", abv: 40 },
      { label: "Stipresnis", detail: "46%", abv: 46 }
    ]
  },
  {
    id: "champagne",
    name: "Putojantis",
    image: "champagne.svg",
    portions: [
      { label: "Fleita", detail: "100 ml", amount: 100 },
      { label: "Taurė", detail: "150 ml", amount: 150 },
      { label: "Didelė", detail: "200 ml", amount: 200 }
    ],
    strengths: [
      { label: "Lengvas", detail: "10.5%", abv: 10.5 },
      { label: "Įprastas", detail: "11%", abv: 11 },
      { label: "Sausas", detail: "12%", abv: 12 }
    ]
  },
  {
    id: "cider",
    name: "Sidras",
    image: "cider.svg",
    portions: [
      { label: "Buteliukas", detail: "330 ml", amount: 330 },
      { label: "Skardinė", detail: "440 ml", amount: 440 },
      { label: "Didelis", detail: "500 ml", amount: 500 }
    ],
    strengths: [
      { label: "Lengvas", detail: "4%", abv: 4 },
      { label: "Įprastas", detail: "4.5%", abv: 4.5 },
      { label: "Stipresnis", detail: "6%", abv: 6 }
    ]
  },
  {
    id: "liqueur",
    name: "Likeris",
    image: "liqueur.svg",
    portions: [
      { label: "Mažas", detail: "25 ml", amount: 25 },
      { label: "Taurelė", detail: "50 ml", amount: 50 },
      { label: "Didelis", detail: "75 ml", amount: 75 }
    ],
    strengths: [
      { label: "Lengvas", detail: "15%", abv: 15 },
      { label: "Įprastas", detail: "20%", abv: 20 },
      { label: "Stiprus", detail: "30%", abv: 30 }
    ]
  },
  {
    id: "other",
    name: "Kita",
    image: "other.svg",
    portions: [
      { label: "Mažai", detail: "50 ml", amount: 50 },
      { label: "Vidutiniškai", detail: "150 ml", amount: 150 },
      { label: "Daugiau", detail: "300 ml", amount: 300 }
    ],
    strengths: [
      { label: "Silpnas", detail: "4%", abv: 4 },
      { label: "Vynas", detail: "12%", abv: 12 },
      { label: "Stiprus", detail: "40%", abv: 40 }
    ]
  }
];

let selectedDrink = drinks[0];
let autoDate = true;
const loadedValues = new Map();
let entries = readJson(STORAGE_KEY, []);
let settings = { ...DEFAULT_SETTINGS, ...readJson(SETTINGS_KEY, {}) };
let prefs = { theme: "light", favorites: [], dryDays: [], ...readJson(PREF_KEY, {}) };
if (!Array.isArray(entries)) { storageBlocked = true; storageProblem = "Istorijos formatas neatpažintas. Duomenys nekeičiami."; entries = []; }
if (!Array.isArray(prefs.favorites)) prefs.favorites = [];
if (!Array.isArray(prefs.dryDays)) prefs.dryDays = [];
let editingId = null;
let toastTimer;
let historyLimit = 60;
let lastDeleted = null;
let preparedBackup = null;
let statsPeriodType = "week";
let statsAnchorDate = new Date();

const els = {
  storageWarning: document.querySelector("#storageWarning"),
  toast: document.querySelector("#toast"),
  quantity: document.querySelector("#quantityInput"),
  favorite: document.querySelector("#favoriteButton"),
  quickAdd: document.querySelector("#quickAdd"),
  submitDrink: document.querySelector("#submitDrink"),
  dryDay: document.querySelector("#confirmDryDay"),
  historyDate: document.querySelector("#historyDate"),
  historyDrink: document.querySelector("#historyDrink"),
  historyReset: document.querySelector("#resetHistoryFilter"),
  theme: document.querySelector("#themeSelect"),
  csv: document.querySelector("#csvExportButton"),
  recovery: document.querySelector("#recoveryExportButton"),
  copyBackup: document.querySelector("#copyBackupButton"),
  backupInfo: document.querySelector("#backupInfo"),
  lastBackupInfo: document.querySelector("#lastBackupInfo"),
  backupPrepared: document.querySelector("#backupPrepared"),
  backupVerification: document.querySelector("#backupVerification"),
  saveBackupFile: document.querySelector("#saveBackupFile"),
  shareBackupFile: document.querySelector("#shareBackupFile"),
  confirmBackupSaved: document.querySelector("#confirmBackupSaved"),
  date: document.querySelector("#dateInput"),
  prevDate: document.querySelector("#prevDateButton"),
  nextDate: document.querySelector("#nextDateButton"),
  todayDate: document.querySelector("#todayDateButton"),
  amount: document.querySelector("#amountInput"),
  abv: document.querySelector("#abvInput"),
  drinkGrid: document.querySelector("#drinkGrid"),
  selectedDrinkImage: document.querySelector("#selectedDrinkImage"),
  selectedDrinkName: document.querySelector("#selectedDrinkName"),
  portionOptions: document.querySelector("#portionOptions"),
  strengthOptions: document.querySelector("#strengthOptions"),
  drinkDialog: document.querySelector("#drinkDialog"),
  closeDrinkDialog: document.querySelector("#closeDrinkDialog"),
  previewText: document.querySelector("#previewText"),
  previewUnits: document.querySelector("#previewUnits"),
  form: document.querySelector("#drinkForm"),
  tabs: document.querySelectorAll(".tab"),
  screens: document.querySelectorAll(".screen"),
  todayUnits: document.querySelector("#todayUnits"),
  weekUnits: document.querySelector("#weekUnits"),
  monthUnits: document.querySelector("#monthUnits"),
  yearUnits: document.querySelector("#yearUnits"),
  todayRiskFill: document.querySelector("#todayRiskFill"),
  weekRiskFill: document.querySelector("#weekRiskFill"),
  monthRiskFill: document.querySelector("#monthRiskFill"),
  yearRiskFill: document.querySelector("#yearRiskFill"),
  riskText: document.querySelector("#riskText"),
  statsPeriodButtons: document.querySelectorAll("[data-stats-period]"),
  statsPrev: document.querySelector("#statsPrevButton"),
  statsNext: document.querySelector("#statsNextButton"),
  statsCurrent: document.querySelector("#statsCurrentButton"),
  statsPeriodRange: document.querySelector("#statsPeriodRange"),
  periodUnitsLabel: document.querySelector("#periodUnitsLabel"),
  periodUnits: document.querySelector("#periodUnits"),
  periodGrams: document.querySelector("#periodGrams"),
  periodDays: document.querySelector("#periodDays"),
  drinkBreakdown: document.querySelector("#drinkBreakdown"),
  historyList: document.querySelector("#historyList"),
  clearHistory: document.querySelector("#clearHistoryButton"),
  dailyLimit: document.querySelector("#dailyLimitInput"),
  weeklyLimit: document.querySelector("#weeklyLimitInput"),
  monthlyLimit: document.querySelector("#monthlyLimitInput"),
  yearlyLimit: document.querySelector("#yearlyLimitInput"),
  saveSettings: document.querySelector("#saveSettingsButton"),
  exportData: document.querySelector("#exportDataButton"),
  importData: document.querySelector("#importDataInput"),
  backupText: document.querySelector("#backupText"),
  importText: document.querySelector("#importTextInput"),
  importTextButton: document.querySelector("#importTextButton"),
  dataStatus: document.querySelector("#dataStatus"),
  shareButton: document.querySelector("#shareButton")
};

init();

function init() {
  try {
    if (!storageBlocked) AlkoData.backupBeforeUpdate(localStorage, APP_VERSION);
  } catch (error) {
    blockStorage("Nepavyko sukurti vietinės kopijos prieš atnaujinimą: " + error.message);
  }
  if (storageProblem) blockStorage(storageProblem);
  els.date.value = todayIso();
  els.theme.value = ["light","dark","system"].includes(prefs.theme) ? prefs.theme : "light";
  applyTheme();
  drinks.forEach(drink => {
    const option = document.createElement("option"); option.value = drink.id; option.textContent = drink.name; els.historyDrink.appendChild(option);
  });
  els.dailyLimit.value = settings.daily;
  els.weeklyLimit.value = settings.weekly;
  els.monthlyLimit.value = settings.monthly;
  els.yearlyLimit.value = settings.yearly;

  renderDrinks();
  selectDrink(selectedDrink.id);
  bindEvents();
  updateViewportMetrics();
  refresh();
  scheduleDateSync();
  setInterval(()=>window.AlkoGoals?.updateReminder(),60000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)window.AlkoGoals?.updateReminder();});

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./service-worker.js", {updateViaCache:"none"}).catch(() => {});
  }
}

function bindEvents() {
  els.form.addEventListener("submit", addEntry);
  els.quantity.addEventListener("input", updatePreview);
  els.favorite.addEventListener("click", toggleFavorite);
  els.dryDay.addEventListener("click", () => toggleDryDay(els.date.value, !prefs.dryDays.includes(els.date.value)));
  [els.historyDate, els.historyDrink].forEach(el => el.addEventListener("change", () => { historyLimit=60; renderHistory(); }));
  els.historyReset.addEventListener("click", () => { els.historyDate.value=""; els.historyDrink.value=""; historyLimit=60; renderHistory(); });
  els.theme.addEventListener("change", () => { if (savePrefs({...prefs, theme:els.theme.value})) applyTheme(); else els.theme.value=prefs.theme; });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);
  els.csv.addEventListener("click", () => exportCsv());
  els.recovery.addEventListener("click", exportRecovery);
  els.copyBackup.addEventListener("click", copyBackup);
  els.saveBackupFile.addEventListener("click",()=>savePreparedBackup("save"));
  els.shareBackupFile.addEventListener("click",()=>savePreparedBackup("share"));
  els.confirmBackupSaved.addEventListener("click",()=>confirmPreparedBackup("user-confirmed"));
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === SETTINGS_KEY || event.key === PREF_KEY) {
      // Do not write a stale in-memory copy from a second open tab.
      location.reload();
    }
  });
  els.amount.addEventListener("input", () => {
    markManualOption(els.portionOptions);
    updatePreview();
  });
  els.abv.addEventListener("input", () => {
    markManualOption(els.strengthOptions);
    updatePreview();
  });
  [els.amount, els.abv].forEach((input) => {
    input.addEventListener("focus", () => keepFocusedFieldVisible(input));
  });
  els.date.addEventListener("change", () => {
    autoDate = els.date.value === todayIso();
    renderQuickAdd();
  });
  els.prevDate.addEventListener("click", () => shiftDate(-1));
  els.nextDate.addEventListener("click", () => shiftDate(1));
  els.todayDate.addEventListener("click", setToday);
  els.closeDrinkDialog.addEventListener("click", closeDrinkDialog);
  els.drinkDialog.addEventListener("close", resetEditing);
  els.drinkDialog.addEventListener("click", (event) => {
    if (event.target === els.drinkDialog) {
      closeDrinkDialog();
    }
  });
  els.saveSettings.addEventListener("click", saveSettings);
  els.clearHistory.addEventListener("click", clearHistory);
  els.exportData.addEventListener("click", exportData);
  els.importData.addEventListener("change", importData);
  els.importTextButton.addEventListener("click", importTextData);
  els.shareButton.addEventListener("click", share);
  window.addEventListener("resize", updateViewportMetrics);

  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", updateViewportMetrics);
    window.visualViewport.addEventListener("scroll", updateViewportMetrics);
  }

  els.tabs.forEach((tab) => {
    tab.addEventListener("click", () => activateTab(tab.dataset.tab));
  });

  els.statsPeriodButtons.forEach((button) => {
    button.addEventListener("click", () => setStatsPeriod(button.dataset.statsPeriod));
  });
  els.statsPrev.addEventListener("click", () => shiftStatsPeriod(-1));
  els.statsNext.addEventListener("click", () => shiftStatsPeriod(1));
  els.statsCurrent.addEventListener("click", setCurrentStatsPeriod);
}

function renderDrinks() {
  const template = document.querySelector("#drinkCardTemplate");
  els.drinkGrid.innerHTML = "";

  drinks.forEach((drink) => {
    const fragment = template.content.cloneNode(true);
    const button = fragment.querySelector("button");
    const image = button.querySelector("img");
    const defaultPortion = drink.portions[0];
    const defaultStrength = drink.strengths[0];

    button.dataset.drink = drink.id;
    button.setAttribute("aria-pressed", "false");
    image.src = drink.image;
    image.alt = "";
    button.querySelector("span").textContent = drink.name;
    button.querySelector("small").textContent = `${defaultPortion.amount} ml / ${defaultStrength.abv}%`;
    button.addEventListener("click", () => selectDrink(drink.id, true));

    els.drinkGrid.appendChild(fragment);
  });
}

function selectDrink(drinkId, shouldOpenDialog = false) {
  if (shouldOpenDialog) resetEditing();
  selectedDrink = drinks.find((drink) => drink.id === drinkId) || drinks[0];
  const portion = selectedDrink.portions[0];
  const strength = selectedDrink.strengths[0];

  els.amount.value = portion.amount;
  els.abv.value = strength.abv;
  els.quantity.value = 1;
  els.selectedDrinkImage.src = selectedDrink.image;
  els.selectedDrinkName.textContent = selectedDrink.name;

  document.querySelectorAll(".drink-card").forEach((button) => {
    const active = button.dataset.drink === selectedDrink.id;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  renderOptionButtons(els.portionOptions, selectedDrink.portions, "amount", portion.amount);
  renderOptionButtons(els.strengthOptions, selectedDrink.strengths, "abv", strength.abv);
  updatePreview();

  if (shouldOpenDialog) {
    openDrinkDialog();
  }
}

function openDrinkDialog() {
  updateViewportMetrics();

  if (typeof els.drinkDialog.showModal === "function") {
    if (!els.drinkDialog.open) {
      els.drinkDialog.showModal();
    }
    return;
  }

  els.drinkDialog.setAttribute("open", "");
}

function updateViewportMetrics() {
  const viewport = window.visualViewport;
  const height = viewport ? viewport.height : window.innerHeight;
  const offsetTop = viewport ? viewport.offsetTop : 0;
  const isCompact = window.matchMedia("(max-width: 640px)").matches;
  const keyboardOpen = Boolean(viewport && height < window.innerHeight * 0.78);
  const topGap = Math.max(isCompact ? 48 : 16, Math.round(offsetTop + 12));
  const bottomGap = keyboardOpen ? 12 : (isCompact ? 72 : 16);

  document.documentElement.style.setProperty("--viewport-height", `${Math.round(height)}px`);
  document.documentElement.style.setProperty("--dialog-top-gap", `${topGap}px`);
  document.documentElement.style.setProperty("--dialog-bottom-gap", `${bottomGap}px`);
}

function keepFocusedFieldVisible(input) {
  window.setTimeout(() => {
    updateViewportMetrics();
    input.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 120);
}

function closeDrinkDialog() {
  if (typeof els.drinkDialog.close === "function" && els.drinkDialog.open) {
    els.drinkDialog.close();
    return;
  }

  els.drinkDialog.removeAttribute("open");
  resetEditing();
}

function renderOptionButtons(container, options, type, activeValue) {
  container.innerHTML = "";

  options.forEach((option) => {
    const value = type === "amount" ? option.amount : option.abv;
    const button = document.createElement("button");
    button.className = "option-chip";
    button.type = "button";
    button.dataset.value = value;
    button.innerHTML = `<strong>${escapeHtml(option.label)}</strong><span>${escapeHtml(option.detail)}</span>`;
    button.classList.toggle("active", Number(value) === Number(activeValue));
    button.addEventListener("click", () => {
      if (type === "amount") {
        els.amount.value = value;
      } else {
        els.abv.value = value;
      }

      setActiveOption(container, value);
      updatePreview();
    });
    container.appendChild(button);
  });
}

function setActiveOption(container, value) {
  container.querySelectorAll(".option-chip").forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.value) === Number(value));
  });
}

function markManualOption(container) {
  container.querySelectorAll(".option-chip").forEach((button) => {
    button.classList.toggle("active", false);
  });
}

function addEntry(event) {
  event.preventDefault();
  if (storageBlocked) return showToast("Įrašų keitimas laikinai sustabdytas.");
  const portion = Number(els.amount.value), quantity = Number(els.quantity.value), abv = Number(els.abv.value), date = els.date.value;
  if (!validDate(date) || !Number.isFinite(portion) || portion <= 0 || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 || !Number.isFinite(abv) || abv < 0 || abv > 96) {
    return showToast("Patikrink datą, porcijų skaičių, kiekį ir stiprumą.");
  }
  const amount = portion * quantity, grams = calculateGrams(amount, abv);
  const old = editingId ? entries.find(e => String(e.id) === String(editingId)) : null;
  if (editingId && !old) return showToast("Įrašo nebėra. Atnaujink istoriją.");
  const record = { ...(old || {}), id: old?.id ?? getId(), date, drinkId: selectedDrink.id, drink: selectedDrink.name, amount, abv, grams, units: grams/GRAMS_PER_UNIT };
  const wasEdit = Boolean(old);
  const next = old ? entries.map(e => e.id === old.id ? record : e) : [record, ...entries];
  if (!saveEntries(next)) return;
  if (grams > 0 && prefs.dryDays.includes(date)) {
    savePrefs({...prefs,dryDays:prefs.dryDays.filter(d=>d!==date)});
  }
  closeDrinkDialog(); resetEditing(); refresh();
  showToast(wasEdit ? "Įrašas atnaujintas." : "Įrašas išsaugotas.");
}

function refresh() {
  const today = todayIso();
  const currentDate = new Date();
  const weekRange = getPeriodRange("week", currentDate);
  const monthRange = getPeriodRange("month", currentDate);
  const yearRange = getPeriodRange("year", currentDate);
  const todayEntries = entries.filter((entry) => entry.date === today);
  const weekEntries = filterEntriesByRange(weekRange);
  const monthEntries = filterEntriesByRange(monthRange);
  const yearEntries = filterEntriesByRange(yearRange);
  const todayUnits = sum(todayEntries, "units");
  const weekUnits = sum(weekEntries, "units");
  const monthUnits = sum(monthEntries, "units");
  const yearUnits = sum(yearEntries, "units");
  const statsRange = getStatsRange();
  const statsEntries = filterEntriesByRange(statsRange);
  const statsUnits = sum(statsEntries, "units");

  els.todayUnits.textContent = todayUnits.toFixed(1);
  els.weekUnits.textContent = weekUnits.toFixed(1);
  els.monthUnits.textContent = monthUnits.toFixed(1);
  els.yearUnits.textContent = yearUnits.toFixed(1);
  els.periodUnits.textContent = statsUnits.toFixed(1);
  els.periodGrams.textContent = `${Math.round(sum(statsEntries, "grams"))} g`;
  els.periodDays.textContent = new Set(statsEntries.map((entry) => entry.date)).size;
  renderStatsControls(statsRange);

  renderRisk({ today: todayUnits, week: weekUnits, month: monthUnits, year: yearUnits });
  renderBreakdown(statsEntries, STATS_EMPTY_TEXT[statsPeriodType]);
  renderHistory();
  renderQuickAdd();
  els.backupInfo.textContent = entries.length + " įrašų šiame įrenginyje. Duomenys nesiunčiami į serverį.";
  renderLastBackup();
  if (window.AlkoStats) AlkoStats.render({ entries, dryDays: prefs.dryDays, statsPeriodType, statsRange, settings,
    onSelectDate(date) { els.date.value = date; autoDate = date === todayIso(); activateTab("log"); renderQuickAdd(); },
    onToggleDryDay: toggleDryDay
  });
  if(window.AlkoGoals)AlkoGoals.render({entries,dryDays:prefs.dryDays,prefs,
    onSave(patch){if(savePrefs({...prefs,...patch})){refresh();showToast("Nustatymai išsaugoti.");return true;}return false;},
    onLog(date){els.date.value=date;autoDate=true;activateTab("log");renderQuickAdd();els.drinkGrid.scrollIntoView({block:"start"});},
    onDry(date){toggleDryDay(date,true);},
    async onCalendar(text,time,status){const result=await downloadText(text,"dienos-irasas.ics","text/calendar");status.textContent=result==="saved"?"Kalendoriaus failas išsaugotas. Atverk jį ir patvirtink kasdienį kartojimą.":result==="cancel"?"Išsaugojimas atšauktas.":"Failas paruoštas. Patikrink atsisiuntimus arba kalendoriuje rankiniu būdu nustatyk „Dienos įrašas“ kasdien "+time+".";}
  });
  if(window.AlkoLongterm)AlkoLongterm.render({entries,dryDays:prefs.dryDays});
  if(window.AlkoPDF)AlkoPDF.render({entries,dryDays:prefs.dryDays});
}

function renderRisk(periodUnits) {
  const limits = {
    today: Number(settings.daily) || DEFAULT_SETTINGS.daily,
    week: Number(settings.weekly) || DEFAULT_SETTINGS.weekly,
    month: Number(settings.monthly) || DEFAULT_SETTINGS.monthly,
    year: Number(settings.yearly) || DEFAULT_SETTINGS.yearly
  };

  setRiskMeter(els.todayRiskFill, periodUnits.today, limits.today);
  setRiskMeter(els.weekRiskFill, periodUnits.week, limits.week);
  setRiskMeter(els.monthRiskFill, periodUnits.month, limits.month);
  setRiskMeter(els.yearRiskFill, periodUnits.year, limits.year);

  const reachedLimit = Object.keys(limits).some((key) => {
    const units = Number(periodUnits[key]) || 0;
    return units >= limits[key];
  });

  if (!entries.length) {
    els.riskText.textContent = "Įrašyk pirmą gėrimą.";
  } else if (reachedLimit) {
    els.riskText.textContent = "Pasiekta arba viršyta bent viena pasirinkta riba.";
  } else {
    els.riskText.textContent = "Pasirinktos ribos dar nepasiektos.";
  }
}

function setRiskMeter(element, units, limit) {
  const value = Number(units) || 0;
  const max = Number(limit) || 0;
  const ratio = max > 0 ? value / max : 0;
  const percent = Math.min(100, Math.round(ratio * 100));

  element.style.width = `${percent}%`;
  element.style.backgroundColor = ratio >= 1 ? "#b42318" : "#0f5132";
}

function renderBreakdown(sourceEntries, emptyText = "Šiuo laikotarpiu įrašų nėra.") {
  if (!sourceEntries.length) {
    els.drinkBreakdown.innerHTML = `<div class="empty-state">${escapeHtml(emptyText)}</div>`;
    return;
  }

  const totals = sourceEntries.reduce((acc, entry) => {
    acc.set(entry.drink,(acc.get(entry.drink)||0)+Number(entry.units||0));
    return acc;
  }, new Map());

  els.drinkBreakdown.innerHTML = Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([drink, units]) => `
      <div class="breakdown-row">
        <strong>${escapeHtml(drink)}</strong>
        <span>${units.toFixed(1)} vnt.</span>
      </div>
    `)
    .join("");
}

function renderHistory() {
  const filtered = entries.filter(e => (!els.historyDate.value || e.date===els.historyDate.value) && (!els.historyDrink.value || entryDrinkId(e)===els.historyDrink.value))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  els.historyList.replaceChildren();
  if (!filtered.length) { els.historyList.innerHTML='<div class="empty-state">Pagal šį filtrą įrašų nėra.</div>'; return; }
  let day = null, group;
  filtered.slice(0, historyLimit).forEach(entry => {
    if (day!==entry.date) {
      day=entry.date; group=document.createElement("section"); group.className="day-group";
      const heading=document.createElement("h3"); heading.className="history-date";
      heading.textContent=day+" · "+sum(filtered.filter(e=>e.date===day),"units").toFixed(1)+" vnt.";
      group.append(heading); els.historyList.append(group);
    }
    const row=document.createElement("div"); row.className="history-item";
    const text=document.createElement("div"), title=document.createElement("strong"), subtitle=document.createElement("span");
    title.textContent=String(entry.drink)+" · "+Number(entry.units||0).toFixed(1)+" vnt.";
    subtitle.textContent=String(entry.amount??"?")+" ml · "+String(entry.abv??"?")+"%";
    text.append(title,subtitle);
    const actions=document.createElement("div"); actions.className="history-actions";
    const edit=document.createElement("button"); edit.type="button"; edit.className="secondary-button"; edit.textContent="Keisti"; edit.addEventListener("click",()=>editEntry(entry));
    const del=document.createElement("button"); del.type="button"; del.className="secondary-button"; del.textContent="Trinti"; del.addEventListener("click",()=>deleteEntry(entry.id));
    actions.append(edit,del); row.append(text,actions); group.append(row);
  });
  if (filtered.length>historyLimit) {
    const more=document.createElement("button"); more.type="button"; more.className="secondary-button"; more.textContent="Rodyti daugiau ("+filtered.length+" įrašų)"; more.addEventListener("click",()=>{historyLimit+=60;renderHistory();}); els.historyList.append(more);
  }
}

function activateTab(tabName) {
  els.tabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === tabName);
    if (tab.dataset.tab === tabName) tab.setAttribute("aria-current","page"); else tab.removeAttribute("aria-current");
  });

  els.screens.forEach((screen) => {
    const active = screen.id === `${tabName}Screen`;
    screen.classList.toggle("active", active);
    screen.hidden = !active;
  });
}

function setStatsPeriod(periodType) {
  if (!STATS_PERIOD_LABELS[periodType]) {
    return;
  }

  statsPeriodType = periodType;
  refresh();
}

function shiftStatsPeriod(direction) {
  const date = cloneDate(statsAnchorDate);

  if (statsPeriodType === "week") {
    date.setDate(date.getDate() + direction * 7);
  } else if (statsPeriodType === "month") {
    date.setDate(1);
    date.setMonth(date.getMonth() + direction);
  } else {
    date.setDate(1);
    date.setFullYear(date.getFullYear() + direction);
  }

  statsAnchorDate = date;
  refresh();
}

function setCurrentStatsPeriod() {
  statsAnchorDate = new Date();
  refresh();
}

function renderStatsControls(range) {
  els.periodUnitsLabel.textContent = STATS_PERIOD_LABELS[statsPeriodType];
  els.statsPeriodRange.textContent = range.label;
  els.statsCurrent.textContent = STATS_CURRENT_LABELS[statsPeriodType];

  els.statsPeriodButtons.forEach((button) => {
    const active = button.dataset.statsPeriod === statsPeriodType;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function getStatsRange() {
  return getPeriodRange(statsPeriodType, statsAnchorDate);
}

function getPeriodRange(periodType, anchorDate) {
  const anchor = cloneDate(anchorDate);
  let start;
  let end;
  let label;

  if (periodType === "week") {
    start = startOfWeek(anchor);
    end = addDays(start, 6);
    label = `${dateToIso(start)} - ${dateToIso(end)}`;
  } else if (periodType === "month") {
    start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    label = `${anchor.getFullYear()} ${MONTH_NAMES[anchor.getMonth()]}`;
  } else {
    start = new Date(anchor.getFullYear(), 0, 1);
    end = new Date(anchor.getFullYear(), 11, 31);
    label = `${anchor.getFullYear()} metai`;
  }

  return {
    startIso: dateToIso(start),
    endIso: dateToIso(end),
    label
  };
}

function filterEntriesByRange(range) {
  return entries.filter((entry) => entry.date >= range.startIso && entry.date <= range.endIso);
}

function updatePreview() {
  const amount = Number(els.amount.value) || 0, quantity = Number(els.quantity.value) || 1, abv=Number(els.abv.value)||0;
  const total=amount*quantity, units=calculateGrams(total,abv)/GRAMS_PER_UNIT;
  els.previewText.textContent = quantity>1 ? quantity+" × "+amount+" ml / "+abv+"%" : amount+" ml / "+abv+"%";
  els.previewUnits.textContent = units.toFixed(1)+" vnt.";
  updateFavoriteLabel();
}

function saveSettings() {
  const values = { daily: Number(els.dailyLimit.value), weekly: Number(els.weeklyLimit.value), monthly: Number(els.monthlyLimit.value), yearly: Number(els.yearlyLimit.value) };
  if (Object.values(values).some(v=>!Number.isFinite(v)||v<=0)) return showToast("Ribos turi būti teigiami skaičiai.");
  if (!writeValue(SETTINGS_KEY,{...settings,...values})) return;
  settings={...settings,...values}; invalidatePrepared(); refresh(); showToast("Ribos išsaugotos.");
}

function backupText() {
  const payload = {
    app:"Alko Vienetai", version:EXPORT_VERSION, exportedAt:new Date().toISOString(),
    entries, settings, preferences:prefs, storage:{[STORAGE_KEY]:entries,[SETTINGS_KEY]:settings}
  };
  if (storageBlocked) {
    // When parsing fails, offer raw data for recovery instead of an empty replacement.
    const raw = {};
    for (const key of [STORAGE_KEY,SETTINGS_KEY,PREF_KEY]) { try { raw[key]=localStorage.getItem(key); } catch {} }
    payload.recoveryRaw=raw;
  }
  const value=JSON.stringify(payload,null,2); els.backupText.value=value; return value;
}
async function downloadText(value, filename, mime) {
  const blob=new Blob([value],{type:mime});
  if(typeof window.showSaveFilePicker==="function"){try{const ext=filename.endsWith(".json")?".json":".csv"; const handle=await window.showSaveFilePicker({suggestedName:filename,types:[{description:ext===".json"?"JSON kopija":"CSV lentelė",accept:{[ext===".json"?"application/json":"text/csv"]:[ext]}}]});const writer=await handle.createWritable();await writer.write(blob);await writer.close();return "saved";}catch(error){if(error?.name==="AbortError")return "cancel";}}
  const file=typeof File!=="undefined"?new File([blob],filename,{type:mime}):null;
  if (file && navigator.canShare?.({files:[file]})) {
    try { await navigator.share({files:[file],title:"Alko Vienetai"}); return "share"; }
    catch(error) { if(error?.name==="AbortError")return "cancel"; }
  }
  const url=URL.createObjectURL(blob), link=document.createElement("a");
  link.href=url; link.download=filename; document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),2000);
  return "attempt";
}
function renderLastBackup(){
  if(!window.AlkoBackup)return;try{const info=AlkoBackup.readLastConfirmed(localStorage);
    if(!info){els.lastBackupInfo.textContent="Atskirai išsaugota kopija dar nepatvirtinta.";return;}
    const date=info.confirmedAt||info.savedAt||info.exportedAt||"";const count=info.entryCount??info.meta?.entryCount;
    els.lastBackupInfo.textContent="Paskutinė patvirtinta kopija: "+(date?new Date(date).toLocaleString("lt-LT"):"")+(count!==undefined?" · "+count+" įrašų":"")+(count!==undefined&&count!==entries.length?" (istorija pasikeitė)":"")+".";
  }catch{els.lastBackupInfo.textContent="Kopijų istorijos nepavyko perskaityti.";}
}
async function exportData() {
  els.backupText.closest("details").open=true;
  if(storageBlocked){preparedBackup=null;els.backupPrepared.hidden=true;backupText();showDataStatus("Duomenų skaitymo įspėjimas: paruoštas atkūrimo tekstas. Jo neimportuok nepatikrinęs.");return;}
  try {
    const captured={entries,settings,prefs};const nextBackup=await AlkoBackup.makeBackup(entries,settings,prefs);
    if(entries!==captured.entries||settings!==captured.settings||prefs!==captured.prefs)return showDataStatus("Duomenys pasikeitė. Paruošk kopiją dar kartą.");
    preparedBackup=nextBackup;
    els.backupText.value=preparedBackup.text;
    els.backupPrepared.hidden=false;
    els.backupVerification.textContent="Paruošta "+preparedBackup.meta.entryCount+" įrašų. "+(preparedBackup.payload.checksum?"Kontrolinė suma sugeneruota. ":"")+"Pasirink, kaip išsaugoti.";
    showDataStatus("Kopija paruošta. Jos dar neišsaugojai atskirame faile.");
  }catch(error){showDataStatus("Nepavyko paruošti patikrintos kopijos: "+error.message);}
}
async function savePreparedBackup(method){
  if(!preparedBackup)return showDataStatus("Pirmiausia paruošk JSON kopiją.");
  try {
    const copy=preparedBackup;
    const result=await (method==="share"?AlkoBackup.shareFile(copy):AlkoBackup.saveFile(copy));
    showDataStatus(result.message);
    if(result.status==="verified-file")await confirmPreparedBackup("verified-file",true,copy);
  }catch(error){showDataStatus("Nepavyko išsaugoti kopijos: "+error.message);}
}
async function confirmPreparedBackup(method,verified=false,copy=preparedBackup){
  if(!copy)return showDataStatus("Pirmiausia paruošk JSON kopiją.");
  if(!verified&&!confirm("Ar patikrinai, kad JSON failas arba visas tekstas išsaugotas atskirai?"))return;
  try {await AlkoBackup.confirmSaved(localStorage,copy,method);renderLastBackup();showDataStatus("Kopijos išsaugojimas patvirtintas. Pasilik ją saugioje vietoje.");}
  catch(error){showDataStatus("Kopijos būsenos išsaugoti nepavyko: "+error.message);}
}
async function copyBackup(event) {
  event?.preventDefault();
  if(!els.backupText.value){await exportData();}
  if(preparedBackup && els.backupText.value===preparedBackup.text){
    const result=await AlkoBackup.copyText(preparedBackup,els.backupText);showDataStatus(result.message);return;
  }
  const value=els.backupText.value||backupText();els.backupText.closest("details").open=true;
  try {await navigator.clipboard.writeText(value);showDataStatus("Visa kopija nukopijuota. Įklijuok ją į privačią pastabą.");}
  catch {els.backupText.focus();els.backupText.select();els.backupText.setSelectionRange(0,value.length);let ok=false;try{ok=document.execCommand("copy");}catch{}showDataStatus(ok?"Visa kopija nukopijuota.":"Pažymėtas visas tekstas. Paspausk „Kopijuoti“.");}
}
async function exportRecovery() {
  try {
    const snapshot=AlkoData.readRecovery(localStorage,AlkoData.BACKUP_PREFIX+APP_VERSION);
    if(!snapshot)return showDataStatus("Šiame įrenginyje prieš atnaujinimą įrašų nebuvo arba kopija dar nesukurta.");
    const value=JSON.stringify(snapshot,null,2);preparedBackup=null;els.backupPrepared.hidden=true;els.backupText.value=value;els.backupText.closest("details").open=true;
    const result=await downloadText(value,"alko-vienetai-pries-"+APP_VERSION+".json","application/json");
    showDataStatus(result==="saved"?"Atnaujinimo kopija išsaugota.":"Atnaujinimo kopija paruošta. Gali nukopijuoti visą tekstą arba patikrinti atsisiuntimus.");
  }catch(error){showDataStatus("Nepavyko gauti vietinės kopijos: "+error.message);}
}
async function exportCsv() {
  const result=await downloadText(AlkoData.toCsv(entries),"alko-vienetai-"+todayIso()+".csv","text/csv;charset=utf-8");
  showDataStatus(result==="saved"?"CSV failas išsaugotas.":result==="share"?"CSV perduotas dalijimosi langui.":result==="cancel"?"Eksportas atšauktas.":"CSV paruoštas. Patikrink Atsisiuntimų aplanką.");
}

async function importData(event) {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }

  try {
    await importPayload(JSON.parse(await file.text()));
  } catch (error) {
    showDataStatus("Importuoti nepavyko.");
    alert(error?.message || "Nepavyko importuoti duomenų failo.");
  } finally {
    event.target.value = "";
  }
}

async function importTextData() {
  const text = els.importText.value.trim();
  if (!text) {
    showDataStatus("Įklijuok duomenų kopiją.");
    return;
  }

  try {
    await importPayload(JSON.parse(text));
    els.importText.value = "";
  } catch (error) {
    showDataStatus("Importuoti nepavyko.");
    alert(error?.message || "Nepavyko importuoti įklijuotos kopijos.");
  }
}

async function importPayload(payload) {
  if (storageBlocked) throw Error("Duomenų įrašymas sustabdytas, kad neprarastum istorijos.");
  const preflightEntries=entries;
  const imported=await AlkoBackup.preflight(payload,preflightEntries);
  if(entries!==preflightEntries)throw Error("Istorija pasikeitė tikrinant kopiją. Pabandyk dar kartą.");
  const next=imported.mergedEntries;
  const integrity=imported.integrity==="verified"?"Kontrolinė suma patikrinta.":"Senesnė kopija be kontrolinės sumos. Duomenų struktūra patikrinta.";
  if (!confirm(integrity+" Kopijoje "+imported.entries.length+" įrašų. Bus pridėta "+(next.length-entries.length)+" naujų įrašų. Po atkūrimo: "+next.length+". Tęsti?")) return;
  const importedSettings=imported.settings;
  const nextSettings=importedSettings ? {...settings,...importedSettings} : settings;
  const before=entries.length;
  let nextPrefs;
  if(imported.preferences) {
    const p=imported.preferences;
    if((p.favorites!==undefined&&(!Array.isArray(p.favorites)||p.favorites.some(item=>!item||!drinks.some(d=>d.id===item.drinkId)||!Number.isFinite(item.amount)||item.amount<=0||!Number.isFinite(item.abv)||item.abv<0||item.abv>96)))||(p.dryDays!==undefined&&(!Array.isArray(p.dryDays)||p.dryDays.some(d=>!validDate(d))))||(p.theme!==undefined&&!["light","dark","system"].includes(p.theme))) throw Error("Kopijos papildomi nustatymai netinkami. Nieko nepakeista.");
    nextPrefs={...prefs,...p,favorites:[...prefs.favorites,...(p.favorites||[])].filter((v,i,a)=>a.findIndex(x=>favoriteKey(x)===favoriteKey(v))===i),dryDays:[...new Set([...prefs.dryDays,...(p.dryDays||[])])]};
    if(nextPrefs.favorites.length>12)throw Error("Sujungtoje kopijoje per daug mėgstamų gėrimų. Nieko nepakeista.");
  }
  try {
    AlkoData.writeImport(localStorage,next,nextSettings,{[STORAGE_KEY]:loadedValues.get(STORAGE_KEY)??null,[SETTINGS_KEY]:loadedValues.get(SETTINGS_KEY)??null,[PREF_KEY]:loadedValues.get(PREF_KEY)??null},nextPrefs);
    loadedValues.set(STORAGE_KEY,next); loadedValues.set(SETTINGS_KEY,nextSettings);
    if(nextPrefs){prefs=nextPrefs;loadedValues.set(PREF_KEY,nextPrefs);els.theme.value=prefs.theme;applyTheme();}
  } catch(error) { blockStorage("Importas sustabdytas: "+error.message); throw error; }
  entries=next; settings=nextSettings; invalidatePrepared(); updateSettingsInputs();
  refresh(); showDataStatus("Importuota "+(entries.length-before)+" naujų įrašų. Istorijoje "+entries.length+".");
}

function updateSettingsInputs() {
  els.dailyLimit.value = settings.daily;
  els.weeklyLimit.value = settings.weekly;
  els.monthlyLimit.value = settings.monthly;
  els.yearlyLimit.value = settings.yearly;
}

function showDataStatus(message) {
  els.dataStatus.textContent = message;
}

function clearHistory() {
  if(storageBlocked || !entries.length || !confirm("Išvalyti visus "+entries.length+" įrašų šiame įrenginyje?") || !confirm("Ar tikrai? Prieš šalinant rekomenduojama išsaugoti JSON kopiją.")) return;
  if(saveEntries([])){ refresh(); showToast("Istorija išvalyta. Ankstesnė kopija saugoma vietoje."); }
}
function deleteEntry(id) {
  const removed=entries.find(e=>String(e.id)===String(id));
  if(!removed || !saveEntries(entries.filter(e=>String(e.id)!==String(id))))return;
  lastDeleted=removed; refresh(); showToast("Įrašas pašalintas.",()=>{ if(lastDeleted && saveEntries([lastDeleted,...entries])){ lastDeleted=null; refresh(); showToast("Įrašas atkurtas."); } });
}

function shiftDate(days) {
  const date = isoToDate(els.date.value || todayIso());
  date.setDate(date.getDate() + days);
  els.date.value = dateToIso(date);
  autoDate = els.date.value === todayIso();
  renderQuickAdd();
}

function setToday() {
  els.date.value = todayIso();
  autoDate = true;
  renderQuickAdd();
}

function scheduleDateSync() {
  window.setInterval(() => {
    if (autoDate && els.date.value !== todayIso()) {
      els.date.value = todayIso();
      refresh();
    }
  }, 60000);
}

async function share() {
  const text="Alko Vienetai – asmeninis alkoholio vienetų dienoraštis.";
  const url=location.origin+location.pathname;
  try { if(navigator.share){await navigator.share({title:"Alko Vienetai",text,url});return;} await navigator.clipboard.writeText(url); showToast("Programėlės nuoroda nukopijuota."); }
  catch(error) { if(error?.name!=="AbortError") showToast("Nuorodos nukopijuoti nepavyko."); }
}

function calculateGrams(amount, abv) {
  return amount * (abv / 100) * ETHANOL_DENSITY;
}

function blockStorage(message) { storageBlocked=true; storageProblem=message; if(typeof els!=="undefined"&&els.storageWarning){ els.storageWarning.hidden=false; els.storageWarning.textContent=message+" Nevalyk programėlės duomenų. Išsisaugok kopiją."; } }
function writeValue(key,value) {
  if(storageBlocked){showToast("Duomenų keitimas sustabdytas. Išsisaugok kopiją.");return false;}
  try { AlkoData.write(localStorage,key,value,loadedValues.get(key)??null); loadedValues.set(key,value); return true; } catch(error){blockStorage("Nepavyko saugiai išsaugoti: "+error.message); return false;}
}
function saveEntries(next){if(!writeValue(STORAGE_KEY,next))return false;entries=next;invalidatePrepared();return true;}
function readJson(key,fallback) {
  try {const raw=localStorage.getItem(key);const value=AlkoData.read(localStorage,key,fallback);loadedValues.set(key,raw===null?null:JSON.parse(raw));return value;} catch(error){storageBlocked=true;storageProblem="Nepavyko perskaityti vietinių duomenų: "+error.message;return fallback;}
}
function savePrefs(next){if(!writeValue(PREF_KEY,next))return false;prefs=next;invalidatePrepared();return true;}
function invalidatePrepared(){if(preparedBackup){preparedBackup=null;els.backupPrepared.hidden=true;els.backupText.value="";showDataStatus("Duomenys atnaujinti. Prieš išsaugant paruošk naują kopiją.");}}
function applyTheme(){document.documentElement.dataset.theme=prefs.theme==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):prefs.theme;}
function validDate(value) {
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  return dateToIso(isoToDate(value))===value;
}
function showToast(message,undo) {
  clearTimeout(toastTimer); els.toast.replaceChildren(document.createTextNode(message)); els.toast.hidden=false;
  if(undo){ const button=document.createElement("button"); button.type="button"; button.textContent="Atšaukti"; button.addEventListener("click",undo,{once:true}); els.toast.append(button); }
  toastTimer=setTimeout(()=>{els.toast.hidden=true;},undo?12000:3500);
}
function resetEditing(){editingId=null;if(els.submitDrink)els.submitDrink.textContent="Pridėti įrašą";}
function entryDrinkId(entry){return entry.drinkId||drinks.find(d=>d.name===entry.drink)?.id||"other";}
function editEntry(entry) {
  const known=drinks.find(d=>d.id===entryDrinkId(entry));
  if(!known)return showToast("Ši gėrimo rūšis nebeatpažįstama.");
  activateTab("log"); els.date.value=entry.date; autoDate=entry.date===todayIso();
  selectDrink(known.id); editingId=entry.id; els.amount.value=entry.amount??""; els.abv.value=entry.abv??""; els.quantity.value=1;
  els.submitDrink.textContent="Išsaugoti pakeitimus"; setActiveOption(els.portionOptions,entry.amount);setActiveOption(els.strengthOptions,entry.abv);
  updatePreview();openDrinkDialog();
}
function favoriteKey(f){return [f.drinkId,Number(f.amount),Number(f.abv)].join("|");}
function currentFavorite(){return {drinkId:selectedDrink.id,amount:Number(els.amount.value),abv:Number(els.abv.value)};}
function updateFavoriteLabel(){els.favorite.textContent=prefs.favorites.some(f=>favoriteKey(f)===favoriteKey(currentFavorite()))?"★ Pašalinti iš mėgstamų":"☆ Pridėti prie mėgstamų";}
function toggleFavorite() {
  const current=currentFavorite();
  if(!Number.isFinite(current.amount)||current.amount<=0||!Number.isFinite(current.abv)||current.abv<0||current.abv>96)return showToast("Pirmiausia įvesk kiekį ir stiprumą.");
  const key=favoriteKey(current), exists=prefs.favorites.some(f=>favoriteKey(f)===key);
  if(!exists&&prefs.favorites.length>=12)return showToast("Galima turėti iki 12 mėgstamų gėrimų.");
  if(savePrefs({...prefs,favorites:exists?prefs.favorites.filter(f=>favoriteKey(f)!==key):[...prefs.favorites,current]})){updateFavoriteLabel();renderQuickAdd();}
}
function openPreset(preset) {
  selectDrink(preset.drinkId,true); els.amount.value=preset.amount; els.abv.value=preset.abv; els.quantity.value=1; setActiveOption(els.portionOptions,preset.amount);setActiveOption(els.strengthOptions,preset.abv);updatePreview();
}
function renderQuickAdd() {
  els.quickAdd.replaceChildren();
  const presets=[];
  const last=entries.find(e=>Number(e.amount)>0&&e.abv!==undefined&&drinks.some(d=>d.id===entryDrinkId(e)));if(last)presets.push({...last,drinkId:entryDrinkId(last),label:"Paskutinis"});
  prefs.favorites.forEach(f=>presets.push({...f,label:"★"}));
  if(presets.length){const heading=document.createElement("h3");heading.textContent="Greitai pridėti";els.quickAdd.append(heading);}
  presets.forEach(p=>{const drink=drinks.find(d=>d.id===p.drinkId);if(!drink)return;const b=document.createElement("button");b.type="button";b.className="secondary-button";b.textContent=p.label+" · "+drink.name+" "+p.amount+" ml / "+p.abv+"%";b.addEventListener("click",()=>openPreset(p));els.quickAdd.append(b);});
  const date=els.date.value, alcoholic=entries.some(e=>e.date===date&&Number(e.grams)>0);
  els.dryDay.disabled=alcoholic||!validDate(date)||date>todayIso()||storageBlocked;
  els.dryDay.textContent=alcoholic?"Šią dieną registruotas alkoholis":prefs.dryDays.includes(date)?"✓ Diena be alkoholio (atšaukti)":"Pažymėti dieną be alkoholio";
}
function toggleDryDay(date,mark) {
  if(!validDate(date)||date>todayIso())return;
  if(mark&&entries.some(e=>e.date===date&&Number(e.grams)>0))return showToast("Šią dieną jau yra įrašytas alkoholis.");
  const dryDays=mark?[...new Set([...prefs.dryDays,date])]:prefs.dryDays.filter(d=>d!==date);
  if(savePrefs({...prefs,dryDays})){refresh();showToast(mark?"Diena be alkoholio pažymėta.":"Pažymėjimas atšauktas.");}
}

function sum(items, key) {
  return items.reduce((total, item) => total + (Number(item[key]) || 0), 0);
}

function todayIso() {
  return dateToIso(new Date());
}

function daysAgoIso(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return dateToIso(date);
}

function cloneDate(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeek(date) {
  const result = cloneDate(date);
  const mondayOffset = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - mondayOffset);
  return result;
}

function addDays(date, days) {
  const result = cloneDate(date);
  result.setDate(result.getDate() + days);
  return result;
}

function dateToIso(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isoToDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function getId() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}
