/* Portable, local-only backup verification and transfer helpers for Alko Vienetai. */
(function (root, factory) {
  "use strict";
  const common = typeof module === "object" && module.exports;
  const api = factory(common ? require("./data-safety.js") : root.AlkoData, root || globalThis);
  if (common) module.exports = api;
  if (root) root.AlkoBackup = api;
})(typeof window !== "undefined" ? window : null, function (Data, platform) {
  "use strict";

  const APP = "Alko Vienetai";
  const CONFIRMED_KEY = "alko.backup.last-confirmed.v13";
  const MIME = "application/json";
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
  function fail(message, cause) {
    const error = new Error(message);
    if (cause) error.cause = cause;
    throw error;
  }

  function cloneJSON(value) {
    try { return JSON.parse(JSON.stringify(value)); }
    catch (error) { fail("Duomenų kopija nėra tinkamas JSON formatas.", error); }
  }

  // Sort property names only. Array order, IDs, numeric values and every
  // additional record field are kept. Consequently formatting/reordering JSON
  // object keys in a note does not invalidate the checksum.
  function canonical(value) {
    if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
    if (object(value)) {
      return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
    }
    return JSON.stringify(value);
  }

  function bytesUtf8(text) {
    if (typeof TextEncoder === "function") return new TextEncoder().encode(text);
    const bytes = [];
    for (const char of text) {
      let n = char.codePointAt(0);
      if (n >= 0xd800 && n <= 0xdfff) n = 0xfffd;
      if (n <= 0x7f) bytes.push(n);
      else if (n <= 0x7ff) bytes.push(0xc0 | n >> 6, 0x80 | n & 63);
      else if (n <= 0xffff) bytes.push(0xe0 | n >> 12, 0x80 | n >> 6 & 63, 0x80 | n & 63);
      else bytes.push(0xf0 | n >> 18, 0x80 | n >> 12 & 63, 0x80 | n >> 6 & 63, 0x80 | n & 63);
    }
    return Uint8Array.from(bytes);
  }

  // Standard SHA-256 integrity-check fallback for older WebViews without
  // crypto.subtle. This is not encryption or authentication.
  const K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const rotate = (value, bits) => (value >>> bits) | (value << (32 - bits));

  function fallbackSha256(bytes) {
    const total = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(total);
    padded.set(bytes);
    padded[bytes.length] = 128;
    const view = new DataView(padded.buffer);
    const bitLength = bytes.length * 8;
    view.setUint32(total - 8, Math.floor(bitLength / 4294967296));
    view.setUint32(total - 4, bitLength >>> 0);
    const h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const w = new Uint32Array(64);
    for (let offset = 0; offset < total; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        const s0 = rotate(x, 7) ^ rotate(x, 18) ^ (x >>> 3);
        const s1 = rotate(y, 17) ^ rotate(y, 19) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,z] = h;
      for (let i = 0; i < 64; i++) {
        const s1 = rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (z + s1 + ch + K[i] + w[i]) >>> 0;
        const s0 = rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (s0 + maj) >>> 0;
        z = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      [a,b,c,d,e,f,g,z].forEach((value,i) => { h[i] = (h[i] + value) >>> 0; });
    }
    return h.map(value => value.toString(16).padStart(8, "0")).join("");
  }

  async function sha256(text, cryptoProvider = platform.crypto) {
    const bytes = bytesUtf8(text);
    if (cryptoProvider && cryptoProvider.subtle && typeof cryptoProvider.subtle.digest === "function") {
      try {
        const digest = new Uint8Array(await cryptoProvider.subtle.digest("SHA-256", bytes));
        if (digest.length === 32) return Array.from(digest, n => n.toString(16).padStart(2, "0")).join("");
      } catch (_) { /* Older WebViews may reject subtle crypto. */ }
    }
    return fallbackSha256(bytes);
  }

  function summarize(parsed) {
    const dates = parsed.entries.map(entry => entry.date).sort();
    return {
      format: 1,
      entryCount: parsed.entries.length,
      firstDate: dates[0] || null,
      lastDate: dates[dates.length - 1] || null,
      settingsIncluded: parsed.settings !== null,
      preferencesIncluded: own(parsed, "preferences")
    };
  }

  function ensureUnique(entries) {
    const ids = new Set();
    for (const entry of entries) {
      const id = String(entry.id);
      if (ids.has(id)) fail("Kopijoje pasikartoja įrašų numeriai. Importas sustabdytas; duomenys nepakeisti.");
      ids.add(id);
    }
  }

  function dateStamp(date) {
    const year = String(date.getFullYear()).padStart(4, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");
    return year + "-" + month + "-" + day + "_" + hours + "-" + minutes + "-" + seconds;
  }

  async function makeBackup(entries, settings, preferences, options = {}) {
    const date = options.now instanceof Date ? options.now : new Date();
    const source = { app: APP, version: 1, exportedAt: date.toISOString(), entries };
    if (settings !== undefined && settings !== null) source.settings = settings;
    if (preferences !== undefined && preferences !== null) source.preferences = preferences;
    const payload = cloneJSON(source);
    const parsed = Data.parseBackup(payload);
    ensureUnique(parsed.entries);
    const meta = summarize(parsed);
    payload.backupMeta = meta;
    const checksum = await sha256(canonical(payload), options.crypto === undefined ? platform.crypto : options.crypto);
    payload.checksum = { algorithm: "SHA-256", value: checksum };
    // A compact copy is substantially smaller than the older duplicate
    // top-level + storage payload, easing note/clipboard transfer on Android.
    return {
      payload, meta, text: JSON.stringify(payload),
      filename: "alko-vienetai-" + dateStamp(date) + ".json"
    };
  }

  async function verifyBackup(input, options = {}) {
    let payload;
    try {
      payload = typeof input === "string" ? JSON.parse(input.trim().replace(/^\uFEFF/, "")) : cloneJSON(input);
    } catch (error) { fail("Kopija neįskaitoma arba dalis teksto nukirpta. Nieko neimportuota.", error); }
    if (!object(payload) || (own(payload,"app") && payload.app !== APP) ||
      (own(payload,"version") && payload.version !== 1)) fail("Neatpažinta duomenų kopija.");
    let parsed;
    let integrity = "legacy";
    if (own(payload, "checksum")) {
      const checksum = payload.checksum;
      if (!object(checksum) || checksum.algorithm !== "SHA-256" ||
        typeof checksum.value !== "string" || !/^[0-9a-f]{64}$/.test(checksum.value) ||
        !object(payload.backupMeta)) fail("Netinkama kopijos kontrolinė suma. Nieko neimportuota.");
      const unsigned = { ...payload };
      delete unsigned.checksum;
      const actual = await sha256(canonical(unsigned), options.crypto === undefined ? platform.crypto : options.crypto);
      if (actual !== checksum.value) fail("Kopijos kontrolinė suma nesutampa. Failas ar tekstas galėjo būti sugadintas. Nieko neimportuota.");
      parsed = Data.parseBackup(payload);
      if (canonical(summarize(parsed)) !== canonical(payload.backupMeta)) {
        fail("Kopijos įrašų skaičius arba laikotarpis nesutampa. Nieko neimportuota.");
      }
      integrity = "verified";
    } else {
      if (own(payload, "backupMeta")) fail("Naujoje kopijoje trūksta kontrolinės sumos. Nieko neimportuota.");
      // v1.2 previously exposed raw original values when storage could not
      // be parsed. Never treat its fallback empty arrays as the real history.
      if (own(payload, "recoveryRaw")) {
        if (!object(payload.recoveryRaw)) fail("Nepavyko perskaityti atkūrimo kopijos.");
        parsed = Data.parseBackup({ app: APP, version: 1, rawStorage: payload.recoveryRaw });
      } else parsed = Data.parseBackup(payload);
    }
    ensureUnique(parsed.entries);
    return {
      payload, ...parsed, meta: summarize(parsed), integrity,
      exportedAt: typeof payload.exportedAt === "string" && Number.isFinite(Date.parse(payload.exportedAt)) ? payload.exportedAt : null
    };
  }

  async function preflight(input, currentEntries, options = {}) {
    const verified = await verifyBackup(input, options);
    const mergedEntries = Data.mergeEntries(currentEntries, verified.entries);
    return {
      ...verified, mergedEntries,
      currentCount: currentEntries.length,
      addedCount: mergedEntries.length - currentEntries.length,
      afterCount: mergedEntries.length
    };
  }

  function preparedCopy(prepared) {
    if (!object(prepared) || typeof prepared.text !== "string" ||
      typeof prepared.filename !== "string" || !prepared.filename.endsWith(".json") ||
      !object(prepared.meta)) fail("Pirmiausia paruošk atsarginę kopiją.");
    return prepared;
  }

  function result(status, message) { return { status, message }; }

  async function saveFile(prepared, options = {}) {
    preparedCopy(prepared);
    const env = options.platform || platform;
    const BlobType = env.Blob || (typeof Blob !== "undefined" ? Blob : undefined);
    if (!BlobType) return result("unsupported", "Šiame įrenginyje failo išsaugojimas nepalaikomas. Nukopijuok visą kopiją.");
    const blob = new BlobType([prepared.text], { type: MIME });
    if (typeof env.showSaveFilePicker === "function") {
      try {
        // This call is intentionally first: invoke saveFile from the button
        // click handler, after asynchronously preparing the copy.
        const handle = await env.showSaveFilePicker({ suggestedName: prepared.filename,
          types: [{ description: "Alko Vienetai JSON kopija", accept: { [MIME]: [".json"] } }] });
        const writer = await handle.createWritable();
        await writer.write(blob);
        await writer.close();
        try {
          const file = await handle.getFile();
          const contents = await file.text();
          if (contents !== prepared.text) return result("saved-unverified", "Failas įrašytas, bet kontrolinis nuskaitymas nesutampa. Išsaugok kitą kopiją.");
          await verifyBackup(contents, options);
          return result("verified-file", "Kopija išsaugota faile ir patikrinta.");
        } catch (_) {
          return result("saved-unverified", "Failas įrašytas, bet jo patikrinti nepavyko. Patikrink, ar kopiją galima atidaryti.");
        }
      } catch (error) {
        if (error && error.name === "AbortError") return result("cancelled", "Failo išsaugojimas atšauktas.");
        if (error && (error.name === "SecurityError" || error.name === "NotAllowedError")) {
          // No reliable confirmation from this browser. Offer copy or a
          // deliberate share operation; never auto-send private data.
          return result("unsupported", "Failo išsaugoti nepavyko. Naudok „Kopijuoti visą kopiją“ arba dalijimosi funkciją.");
        }
        return result("failed", "Failo išsaugojimas nepavyko. Nukopijuok kopiją arba bandyk dar kartą.");
      }
    }
    if (options.allowDownload !== false && env.URL && typeof env.URL.createObjectURL === "function" && env.document && env.document.body) {
      let url;
      let link;
      try {
        url = env.URL.createObjectURL(blob);
        link = env.document.createElement("a");
        link.href = url;
        link.download = prepared.filename;
        env.document.body.appendChild(link);
        link.click();
        return result("download-attempt", "Atsisiuntimas inicijuotas. Patikrink, ar failas tikrai yra aplanke „Atsisiuntimai“. Jei jo nėra, nukopijuok visą kopiją.");
      } catch (_) {
        return result("failed", "Atsisiųsti nepavyko. Nukopijuok visą kopiją.");
      } finally {
        if (link) link.remove();
        if (url) {
          const delay = typeof env.setTimeout === "function" ? env.setTimeout.bind(env) : setTimeout;
          delay(() => env.URL.revokeObjectURL(url), 2000);
        }
      }
    }
    return result("unsupported", "Tiesioginis failo išsaugojimas nepalaikomas. Nukopijuok visą kopiją į privačią pastabą.");
  }

  async function shareFile(prepared, options = {}) {
    preparedCopy(prepared);
    const env = options.platform || platform;
    const nav = env.navigator;
    if (!nav || typeof nav.share !== "function" || typeof nav.canShare !== "function" ||
      typeof env.File !== "function") return result("unsupported", "Dalijimasis failu nepalaikomas. Gali nukopijuoti visą kopiją.");
    try {
      const file = new env.File([prepared.text], prepared.filename, { type: MIME });
      if (!nav.canShare({ files: [file] })) return result("unsupported", "Dalijimasis failu nepalaikomas. Gali nukopijuoti visą kopiją.");
      await nav.share({ files: [file], title: APP });
      return result("shared", "Kopija perduota dalijimosi funkcijai. Patikrink, ar ją išsaugojai pasirinktoje privačioje vietoje.");
    } catch (error) {
      if (error && error.name === "AbortError") return result("cancelled", "Dalijimasis atšauktas.");
      return result("failed", "Dalijimasis nepavyko. Nukopijuok visą kopiją.");
    }
  }

  async function copyText(prepared, textarea, options = {}) {
    preparedCopy(prepared);
    const env = options.platform || platform;
    const nav = env.navigator;
    if (textarea) textarea.value = prepared.text;
    try {
      if (!nav || !nav.clipboard || typeof nav.clipboard.writeText !== "function") throw new Error("clipboard unavailable");
      await nav.clipboard.writeText(prepared.text);
      return result("copied", "Visa kopija nukopijuota. Įklijuok ją į privačią pastabą arba perduok saugiu būdu.");
    } catch (_) {
      if (textarea) {
        try {
          textarea.focus();
          textarea.select();
          textarea.setSelectionRange(0, prepared.text.length);
          // A legacy clipboard API can be used without creating a file or
          // implying that the data has already been saved outside this app.
          if (env.document && typeof env.document.execCommand === "function" && env.document.execCommand("copy")) {
            return result("copied", "Visa kopija nukopijuota. Įklijuok ją į privačią pastabą.");
          }
        } catch (_) { /* The full text remains visible. */ }
        return result("selected", "Pažymėk visą kopijos tekstą, nukopijuok ir išsaugok privačioje pastaboje.");
      }
      return result("unsupported", "Automatinis kopijavimas nepalaikomas. Naudok tekstinę kopiją.");
    }
  }

  async function confirmSaved(storage, prepared, method, options = {}) {
    preparedCopy(prepared);
    if (method !== "verified-file" && method !== "user-confirmed") fail("Kopijos išsaugojimas dar nepatvirtintas.");
    const verified = await verifyBackup(prepared.text, options);
    if (verified.integrity !== "verified") fail("Kopijos vientisumas nepatvirtintas.");
    const confirmation = {
      confirmedAt: new Date().toISOString(),
      exportedAt: verified.exportedAt,
      entryCount: verified.meta.entryCount,
      filename: prepared.filename,
      method
    };
    try {
      const serialized = JSON.stringify(confirmation);
      storage.setItem(CONFIRMED_KEY, serialized);
      if (storage.getItem(CONFIRMED_KEY) !== serialized) throw new Error("metadata not persisted");
      return confirmation;
    } catch (error) {
      fail("Nepavyko išsaugoti kopijos patvirtinimo datos šiame įrenginyje. Pati kopija nekeičiama.", error);
    }
  }

  function readLastConfirmed(storage) {
    try {
      const raw = storage.getItem(CONFIRMED_KEY);
      if (raw === null) return null;
      const value = JSON.parse(raw);
      if (!object(value) || !Number.isInteger(value.entryCount) || value.entryCount < 0 ||
        typeof value.confirmedAt !== "string" || !Number.isFinite(Date.parse(value.confirmedAt)) ||
        typeof value.filename !== "string" || !["verified-file","user-confirmed"].includes(value.method)) return null;
      return value;
    } catch (_) { return null; }
  }

  return { CONFIRMED_KEY, sha256, makeBackup, verifyBackup, preflight, saveFile, shareFile, copyText, confirmSaved, readLastConfirmed };
});
