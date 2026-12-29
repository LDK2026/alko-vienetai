/* Run: node tests/data-safety.test.js (no dependencies). */
const assert = require("node:assert/strict");
const D = require("../data-safety.js");
const E = D.ENTRIES_KEY;
const S = D.SETTINGS_KEY;
const P = D.PREFERENCES_KEY;

function record(id, overrides = {}) {
  return {
    id, date: "2026-12-29", drinkId: "beer", drink: "Alus",
    amount: 500, abv: 5, grams: 19.725, units: 1.9725, ...overrides
  };
}
const original = Array.from({ length: 230 }, (_, i) => record("entry-" + i));
const settings = { daily: 2, weekly: 10, monthly: 60, yearly: 730 };
const backup = { app: "Alko Vienetai", version: 1, entries: original, settings,
  storage: { [E]: original, [S]: settings } };

function memoryStore(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    failOnceKey: null,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      if (this.failOnceKey === key) { this.failOnceKey = null; throw Error("quota"); }
      values.set(key, String(value));
    },
    removeItem(key) { values.delete(key); }
  };
}

const oldEntries = JSON.stringify(original, null, 2);
const oldSettings = JSON.stringify(settings, null, 2);
const storage = memoryStore({ [E]: oldEntries, [S]: oldSettings });
const parsed = D.parseBackup(JSON.stringify(backup));
assert.deepEqual(parsed, { entries: original, settings });
assert.deepEqual(D.parseBackup({ storage: { [E]: original, [S]: settings } }), parsed);
assert.deepEqual(D.parseBackup({ storage: { [E]: oldEntries, [S]: oldSettings } }), parsed);
assert.deepEqual(D.parseBackup({ entries: [] }), { entries: [], settings: null });
assert.equal(D.mergeEntries([], parsed.entries).length, 230);
assert.deepEqual(D.mergeEntries(original, original), original);
assert.equal(D.mergeEntries([record("a")], [record("b")]).length, 2);
assert.equal(D.mergeEntries([], [record("a"), record("a")]).length, 1);
assert.throws(() => D.mergeEntries([record("a")], [record("a", { amount: 330 })]), /Importas sustabdytas/);
assert.throws(() => D.mergeEntries([record("a"), record("a")], []), /pasikartojančių/);
assert.throws(() => D.parseBackup({ entries: [record("a", { date: "2026-02-31" })] }), /Netinkamas įrašas/);
assert.throws(() => D.parseBackup({ entries: [record("a", { units: -1 })] }), /Netinkamas įrašas/);
assert.throws(() => D.parseBackup({ entries: [record("")] }), /Netinkamas įrašas/);
assert.throws(() => D.parseBackup({ entries: [record("a", { amount: null })] }), /Netinkamas įrašas/);
assert.throws(() => D.parseBackup({ version: 2, entries: [] }), /versija/);
assert.throws(() => D.parseBackup({ entries: [], storage: { [E]: original } }), /nesutampantys/);
assert.throws(() => D.parseBackup({ settings: { weekly: -1 } }), /riba/);
assert.throws(() => D.parseBackup("not JSON"), /JSON/);
assert.deepEqual(D.read(storage, E, []), original);
assert.deepEqual(D.read(storage, S, {}), settings);

const initial = D.backupBeforeUpdate(storage, "v12");
assert.equal(initial.created, true);
assert.equal(storage.getItem(E), oldEntries);
assert.equal(storage.getItem(S), oldSettings);
const localRecovery = D.readRecovery(storage, initial.key);
assert.deepEqual(D.parseBackup(localRecovery), parsed);
const initialRaw = storage.getItem(initial.key);
D.write(storage, E, [...original, record("new")], original);
assert.equal(D.read(storage, E, []).length, 231);
assert.equal(D.readRecovery(storage, D.PREVIOUS_KEY).rawStorage[E], oldEntries);
assert.equal(D.backupBeforeUpdate(storage, "v12").created, false);
assert.equal(storage.getItem(initial.key), initialRaw);
assert.throws(() => D.write(storage, E, original, original), /kitame lange/);
assert.equal(D.read(storage, E, []).length, 231);

const beforeE = storage.getItem(E);
const beforeS = storage.getItem(S);
storage.failOnceKey = S;
assert.throws(() => D.writeImport(storage, original, { ...settings, weekly: 9 }), /atkurti/);
assert.equal(storage.getItem(E), beforeE);
assert.equal(storage.getItem(S), beforeS);
storage.failOnceKey = D.PREVIOUS_KEY;
assert.throws(() => D.write(storage, E, original), /išsaugoti/);
assert.equal(storage.getItem(E), beforeE);
D.writeImport(storage, original, { ...settings, weekly: 9 });
assert.equal(D.read(storage, E, []).length, 230);
assert.equal(D.read(storage, S, {}).weekly, 9);
assert.equal(storage.getItem(initial.key), initialRaw);
const corrupted = memoryStore({ [E]: "{unfinished" });
assert.throws(() => D.read(corrupted, E, []), /neįskaitomi/);
assert.throws(() => D.write(corrupted, E, []), /neįskaitomi/);
assert.equal(corrupted.getItem(E), "{unfinished");
const empty = memoryStore();
assert.deepEqual(D.read(empty, E, []), []);
assert.equal(D.backupBeforeUpdate(empty, "v12").created, false);
D.writeImport(empty, original, settings);
assert.equal(D.read(empty, E, []).length, 230);

const preferences = { theme: "dark", favorites: [{ drinkId: "beer", amount: 500, abv: 5 }], dryDays: ["2026-12-27"] };
const prefStorage = memoryStore({ [E]: oldEntries, [S]: oldSettings, [P]: JSON.stringify(preferences) });
assert.deepEqual(D.read(prefStorage, P, {}), preferences);
assert.deepEqual(D.parseBackup({ ...backup, preferences }).preferences, preferences);
assert.deepEqual(D.parseBackup({ storage: { [E]: oldEntries, [P]: JSON.stringify(preferences) } }).preferences, preferences);
assert.throws(() => D.parseBackup({ entries: [], preferences: [] }), /nuostatų/);
const prefSnapshot = D.backupBeforeUpdate(prefStorage, "v12");
assert.deepEqual(D.parseBackup(D.readRecovery(prefStorage, prefSnapshot.key)).preferences, preferences);
const expected = { [E]: original, [S]: settings, [P]: preferences };
const nextPreferences = { ...preferences, theme: "light" };
prefStorage.failOnceKey = P;
assert.throws(() => D.writeImport(prefStorage, [], { ...settings, weekly: 12 }, expected, nextPreferences), /atkurti/);
assert.equal(prefStorage.getItem(E), oldEntries);
assert.equal(prefStorage.getItem(S), oldSettings);
assert.deepEqual(D.read(prefStorage, P, {}), preferences);
D.writeImport(prefStorage, original, settings, expected, nextPreferences);
assert.deepEqual(D.read(prefStorage, P, {}), nextPreferences);
assert.throws(() => D.writeImport(prefStorage, original, settings, expected, preferences), /kitame lange/);
D.write(prefStorage, P, preferences, nextPreferences);
assert.deepEqual(D.read(prefStorage, P, {}), preferences);

const csv = D.toCsv([record("x", { drink: '=SUM("evil")' })]);
assert.ok(csv.startsWith("\uFEFF"));
assert.ok(csv.includes("\"'=SUM(\"\"evil\"\")\""));
assert.ok(csv.includes("19,725;1,9725"));
assert.equal(csv.split("\r\n").length, 3);

console.log("AlkoData tests passed: 230 separate entries retained, v1 export/restore, conflicts, backup, rollback and CSV.");

// 2026 early releases did not store drinkId, amount or ABV. Never invent them.
const early = { id: 12345, date:"2026-06-02", drink:"Alus", grams:19.725, units:1.9725 };
assert.deepEqual(D.parseBackup({entries:[early]}).entries,[early]);
assert.deepEqual(D.mergeEntries([], [early]),[early]);
assert.equal(D.toCsv([early]).split("\r\n")[1].includes(";;;"+"19,725"),true);
