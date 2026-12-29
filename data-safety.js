/* Local-only, versioned storage safeguards for Alko Vienetai. */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AlkoData = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  const ENTRIES_KEY = "alko.entries";
  const SETTINGS_KEY = "alko.settings";
  const PREFERENCES_KEY = "alko.preferences.v12";
  const PREVIOUS_KEY = "alko.backup.previous";
  const BACKUP_PREFIX = "alko.backup.before.";
  const KEYS = [ENTRIES_KEY, SETTINGS_KEY, PREFERENCES_KEY];
  const APP_NAME = "Alko Vienetai";
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

  function fail(message, cause) {
    const error = new Error(message);
    if (cause) error.cause = cause;
    throw error;
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function nonnegative(value) {
    return (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) &&
      Number.isFinite(Number(value)) && Number(value) >= 0;
  }

  function identifier(value) {
    return (typeof value === "string" && value.trim().length > 0) ||
      (typeof value === "number" && Number.isFinite(value));
  }

  function validateEntry(entry, number) {
    if (!isObject(entry) || !identifier(entry.id) || !validDate(entry.date) ||
      (own(entry,"drinkId") && (typeof entry.drinkId !== "string" || !entry.drinkId.trim())) ||
      typeof entry.drink !== "string" || !entry.drink.trim() ||
      (own(entry,"amount") && !nonnegative(entry.amount)) || (own(entry,"abv") && (!nonnegative(entry.abv) || Number(entry.abv)>96)) ||
      !nonnegative(entry.grams) || !nonnegative(entry.units)) {
      fail("Netinkamas įrašas Nr. " + number + ". Duomenys nebuvo pakeisti.");
    }
    return entry;
  }

  function validateEntries(entries) {
    if (!Array.isArray(entries)) fail("Įrašų formatas netinkamas. Duomenys nebuvo pakeisti.");
    entries.forEach((entry, index) => validateEntry(entry, index + 1));
    return entries;
  }

  function validateSettings(settings) {
    if (!isObject(settings)) fail("Netinkamas nustatymų formatas. Duomenys nebuvo pakeisti.");
    for (const key of ["daily", "weekly", "monthly", "yearly"]) {
      if (own(settings, key) && (!nonnegative(settings[key]) || Number(settings[key]) <= 0)) {
        fail("Netinkama nustatyta riba. Duomenys nebuvo pakeisti.");
      }
    }
    return settings;
  }

  function validatePreferences(preferences) {
    if (!isObject(preferences)) fail("Netinkamas programėlės nuostatų formatas. Duomenys nebuvo pakeisti.");
    return preferences;
  }

  // Equality is independent of property order, but preserves all record fields.
  function canonical(value) {
    if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
    if (isObject(value)) {
      return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
    }
    return JSON.stringify(value);
  }

  function equal(a, b) { return canonical(a) === canonical(b); }

  function parseJson(text, message) {
    try { return JSON.parse(text); }
    catch (error) { fail(message, error); }
  }

  function parseBackup(input) {
    const payload = typeof input === "string"
      ? parseJson(input, "Kopija nėra tinkamas JSON failas.")
      : input;
    if (!isObject(payload) || (own(payload, "app") && payload.app !== APP_NAME) ||
      (own(payload, "version") && payload.version !== 1)) {
      fail("Neatpažinta duomenų kopijos versija.");
    }

    // Accept the original v1 export (both top-level and nested storage), older
    // storage-only v1 files, and locally generated raw recovery snapshots.
    let entries;
    let settings;
    let preferences;
    let hasPreferences = false;
    let hasEntries = false;
    let hasSettings = false;

    function acceptEntries(value) {
      validateEntries(value);
      if (hasEntries && !equal(entries, value)) fail("Kopijoje pateikti nesutampantys įrašai.");
      entries = value;
      hasEntries = true;
    }
    function acceptSettings(value) {
      validateSettings(value);
      if (hasSettings && !equal(settings, value)) fail("Kopijoje pateikti nesutampantys nustatymai.");
      settings = value;
      hasSettings = true;
    }

    function acceptPreferences(value) {
      validatePreferences(value);
      if (hasPreferences && !equal(preferences, value)) fail("Kopijoje pateiktos nesutampančios programėlės nuostatos.");
      preferences = value;
      hasPreferences = true;
    }

    if (own(payload, "preferences")) acceptPreferences(payload.preferences);
    if (own(payload, "entries")) acceptEntries(payload.entries);
    if (own(payload, "settings")) acceptSettings(payload.settings);
    if (own(payload, "storage")) {
      if (!isObject(payload.storage)) fail("Netinkama kopijos saugyklos struktūra.");
      function storageValue(key) {
        const value = payload.storage[key];
        return typeof value === "string" ? parseJson(value, "Kopijoje vietiniai duomenys neįskaitomi.") : value;
      }
      if (own(payload.storage, ENTRIES_KEY) && payload.storage[ENTRIES_KEY] !== null) acceptEntries(storageValue(ENTRIES_KEY));
      if (own(payload.storage, SETTINGS_KEY) && payload.storage[SETTINGS_KEY] !== null) acceptSettings(storageValue(SETTINGS_KEY));
      if (own(payload.storage, PREFERENCES_KEY) && payload.storage[PREFERENCES_KEY] !== null) acceptPreferences(storageValue(PREFERENCES_KEY));
    }
    if (own(payload, "rawStorage")) {
      if (!isObject(payload.rawStorage)) fail("Netinkama vietinės kopijos struktūra.");
      if (own(payload.rawStorage, ENTRIES_KEY) && payload.rawStorage[ENTRIES_KEY] !== null) {
        if (typeof payload.rawStorage[ENTRIES_KEY] !== "string") fail("Netinkama vietinė įrašų kopija.");
        acceptEntries(parseJson(payload.rawStorage[ENTRIES_KEY], "Nepavyko perskaityti vietinės įrašų kopijos."));
      }
      if (own(payload.rawStorage, SETTINGS_KEY) && payload.rawStorage[SETTINGS_KEY] !== null) {
        if (typeof payload.rawStorage[SETTINGS_KEY] !== "string") fail("Netinkama vietinė nustatymų kopija.");
        acceptSettings(parseJson(payload.rawStorage[SETTINGS_KEY], "Nepavyko perskaityti vietinės nustatymų kopijos."));
      }
      if (own(payload.rawStorage, PREFERENCES_KEY) && payload.rawStorage[PREFERENCES_KEY] !== null) {
        if (typeof payload.rawStorage[PREFERENCES_KEY] !== "string") fail("Netinkama vietinė nuostatų kopija.");
        acceptPreferences(parseJson(payload.rawStorage[PREFERENCES_KEY], "Nepavyko perskaityti vietinės nuostatų kopijos."));
      }
    }

    if (!hasEntries && !hasSettings && !hasPreferences) fail("Faile nerasta Alko Vienetai duomenų.");
    const result = { entries: hasEntries ? entries : [], settings: hasSettings ? settings : null };
    if (hasPreferences) result.preferences = preferences;
    return result;
  }

  function mergeEntries(current, incoming) {
    validateEntries(current);
    validateEntries(incoming);
    const merged = current.slice();
    const seen = new Map();
    for (const entry of current) {
      const key = String(entry.id);
      if (seen.has(key)) fail("Esami įrašai turi pasikartojančių numerių. Importas sustabdytas.");
      seen.set(key, entry);
    }
    for (const entry of incoming) {
      const key = String(entry.id);
      if (seen.has(key)) {
        if (!equal(seen.get(key), entry)) {
          fail("Kopijoje yra kitaip redaguotas įrašas su tuo pačiu numeriu. Importas sustabdytas, esami įrašai išsaugoti.");
        }
        continue;
      }
      // Identical portions on the same day are separate legitimate records.
      merged.push(entry);
      seen.set(key, entry);
    }
    return merged.sort((a, b) => b.date.localeCompare(a.date));
  }

  function validateKey(key, value) {
    if (key === ENTRIES_KEY) return validateEntries(value);
    if (key === SETTINGS_KEY) return validateSettings(value);
    if (key === PREFERENCES_KEY) return validatePreferences(value);
    fail("Nepalaikomas duomenų raktas.");
  }

  function rawGet(storage, key) {
    try { return storage.getItem(key); }
    catch (error) { fail("Nepavyko perskaityti įrenginio duomenų saugyklos.", error); }
  }

  function checkedSet(storage, key, value) {
    try {
      storage.setItem(key, value);
      if (storage.getItem(key) !== value) fail("Išsaugoto failo patikrinimas nepavyko.");
    } catch (error) {
      fail("Nepavyko išsaugoti duomenų saugykloje. Patikrink laisvą vietą ir saugyklos leidimus.", error);
    }
  }

  function read(storage, key, fallback) {
    if (!KEYS.includes(key)) fail("Nepalaikomas duomenų raktas.");
    const raw = rawGet(storage, key);
    if (raw === null) return fallback;
    const value = parseJson(raw, "Esami vietiniai duomenys neįskaitomi. Jie nebus perrašyti tuščiais.");
    return validateKey(key, value);
  }

  function snapshot(storage) {
    return {
      app: APP_NAME,
      version: 1,
      exportedAt: new Date().toISOString(),
      rawStorage: {
        [ENTRIES_KEY]: rawGet(storage, ENTRIES_KEY),
        [SETTINGS_KEY]: rawGet(storage, SETTINGS_KEY),
        [PREFERENCES_KEY]: rawGet(storage, PREFERENCES_KEY)
      }
    };
  }

  function backupBeforeUpdate(storage, version) {
    if (typeof version !== "string" || !/^[a-zA-Z0-9._-]{1,60}$/.test(version)) {
      fail("Netinkamas atnaujinimo numeris.");
    }
    const key = BACKUP_PREFIX + version;
    const existing = rawGet(storage, key);
    if (existing !== null) {
      // Do not silently overwrite an earlier recovery snapshot, even if unreadable.
      const saved = parseJson(existing, "Ankstesnė vietinė kopija neįskaitoma.");
      if (!isObject(saved) || !isObject(saved.rawStorage)) fail("Ankstesnė vietinė kopija netinkama.");
      return { key, created: false };
    }
    const original = snapshot(storage);
    if (KEYS.every(name => original.rawStorage[name] === null)) return { key, created: false };
    checkedSet(storage, key, JSON.stringify(original));
    return { key, created: true };
  }

  function ensureReadableOriginal(original) {
    for (const key of KEYS) {
      const raw = original.rawStorage[key];
      if (raw !== null) validateKey(key, parseJson(raw, "Esami duomenys neįskaitomi. Perrašymas sustabdytas."));
    }
  }

  function restore(storage, original, changedKeys) {
    try {
      for (const key of changedKeys) {
        const raw = original.rawStorage[key];
        if (raw === null) {
          storage.removeItem(key);
          if (storage.getItem(key) !== null) throw new Error("remove failed");
        } else checkedSet(storage, key, raw);
      }
    } catch (error) {
      fail("Nepavyko automatiškai atkurti ankstesnių duomenų. Prieš tęsiant išsaugok vietinę kopiją.", error);
    }
  }

  function commit(storage, updates, expected) {
    const keys = Object.keys(updates);
    for (const key of keys) validateKey(key, updates[key]);
    const original = snapshot(storage);
    ensureReadableOriginal(original);

    // Optional stale-tab protection. Callers can pass the previous value for each
    // affected key. Undefined means the caller does not have a previous value.
    if (isObject(expected)) {
      for (const key of keys) {
        if (own(expected, key)) {
          const raw = original.rawStorage[key];
          const actual = raw === null ? null : JSON.parse(raw);
          if (!equal(actual, expected[key])) fail("Duomenys pakeisti kitame lange. Atidaryk programėlę iš naujo.");
        }
      }
    }

    // Serialize all fields and save recovery information before any user-value
    // write. If the device is full, no primary value can change.
    const serialized = new Map(keys.map(key => [key, JSON.stringify(updates[key])]));
    if (keys.every(key => original.rawStorage[key] === serialized.get(key))) return true;
    checkedSet(storage, PREVIOUS_KEY, JSON.stringify(original));
    const attempted = [];
    try {
      for (const key of keys) {
        if (original.rawStorage[key] === serialized.get(key)) continue;
        attempted.push(key);
        checkedSet(storage, key, serialized.get(key));
      }
    } catch (error) {
      restore(storage, original, attempted);
      fail("Išsaugoti nepavyko. Ankstesni duomenys atkurti.", error);
    }
    return true;
  }

  function write(storage, key, value, expected) {
    const checks = arguments.length > 3 ? { [key]: expected } : undefined;
    return commit(storage, { [key]: value }, checks);
  }

  function writeImport(storage, entries, settings, expected, preferences) {
    const updates = { [ENTRIES_KEY]: entries };
    if (settings !== null && settings !== undefined) updates[SETTINGS_KEY] = settings;
    if (preferences !== null && preferences !== undefined) updates[PREFERENCES_KEY] = preferences;
    return commit(storage, updates, expected);
  }

  function readRecovery(storage, key) {
    if (key !== PREVIOUS_KEY && !(typeof key === "string" && key.startsWith(BACKUP_PREFIX))) {
      fail("Nepalaikomas kopijos raktas.");
    }
    const raw = rawGet(storage, key);
    if (raw === null) return null;
    return parseJson(raw, "Vietinė kopija neįskaitoma.");
  }

  // Semicolons + UTF-8 BOM work with Lithuanian Excel regional settings.
  // Escape formula-like string fields (including malicious spreadsheet formulas).
  function csvText(value) {
    let text = String(value == null ? "" : value);
    if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  function csvNumber(value) { return value===undefined ? "" : String(Number(value)).replace(".", ","); }
  function toCsv(entries) {
    validateEntries(entries);
    const header = ["Data", "Gėrimas", "Kiekis (ml)", "Stiprumas (%)", "Gryno alkoholio (g)", "Vienetai (10 g)", "Įrašo ID"];
    const rows = entries.map(entry => [
      csvText(entry.date), csvText(entry.drink), csvNumber(entry.amount), csvNumber(entry.abv),
      csvNumber(entry.grams), csvNumber(entry.units), csvText(entry.id)
    ].join(";"));
    return "\uFEFF" + [header.map(csvText).join(";"), ...rows].join("\r\n") + "\r\n";
  }

  return {
    ENTRIES_KEY, SETTINGS_KEY, PREFERENCES_KEY, PREVIOUS_KEY, BACKUP_PREFIX,
    validateEntries, validateSettings, validatePreferences, parseBackup, mergeEntries,
    read, write, writeImport, backupBeforeUpdate, readRecovery, toCsv
  };
});
