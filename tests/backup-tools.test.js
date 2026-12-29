/* Run: node tests/backup-tools.test.js (no dependencies). */
const assert = require("node:assert/strict");
const D = require("../data-safety.js");
const B = require("../backup-tools.js");
let native;
try { native = require("node:crypto"); } catch (_) {}

function row(id, date = "2026-12-29") {
  return { id, date, drinkId: "beer", drink: "Šviesus alus 🍺", amount: 500, abv: 5, grams: 19.725, units: 1.9725, memo: "Privatu" };
}
const original = Array.from({ length: 230 }, (_, index) => row("record-" + index, index === 0 ? "2025-01-03" : "2026-12-29"));
const settings = { daily: 2, weekly: 10, monthly: 60, yearly: 730 };
const preferences = { theme: "dark", favorites: [{ drinkId: "beer", amount: 500, abv: 5 }], dryDays: ["2026-12-28"] };
const fixedDate = new Date("2026-12-29T20:01:02.000Z");
const options = { crypto: null, now: fixedDate };

function store() {
  const values = new Map();
  return { getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)) };
}

async function run() {
  assert.equal(await B.sha256("", null), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert.equal(await B.sha256("abc", null), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(await B.sha256("The quick brown fox jumps over the lazy dog", null), "d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592");
  const long = "Lietuva 🌿".repeat(1000);
  if (native) {
    const expected = native.createHash("sha256").update(long, "utf8").digest("hex");
    assert.equal(await B.sha256(long, null), expected);
    assert.equal(await B.sha256(long, native.webcrypto), expected);
  }

  const prepared = await B.makeBackup(original, settings, preferences, options);
  assert.equal(prepared.meta.entryCount, 230);
  assert.equal(prepared.meta.firstDate, "2025-01-03");
  assert.equal(prepared.meta.lastDate, "2026-12-29");
  assert.equal(prepared.meta.settingsIncluded, true);
  assert.equal(prepared.meta.preferencesIncluded, true);
  assert.ok(prepared.filename.endsWith(".json"));
  assert.equal(prepared.payload.checksum.algorithm, "SHA-256");
  assert.equal(prepared.payload.checksum.value.length, 64);
  assert.ok(!prepared.payload.storage);
  const old = { app: "Alko Vienetai", version: 1, exportedAt: fixedDate.toISOString(), entries: original, settings,
    preferences, storage: { [D.ENTRIES_KEY]: original, [D.SETTINGS_KEY]: settings } };
  assert.ok(prepared.text.length < JSON.stringify(old).length);
  // New exports remain readable by the previous version's parser.
  assert.deepEqual(D.parseBackup(prepared.text), { entries: original, settings, preferences });

  const restored = await B.verifyBackup(prepared.text, options);
  assert.equal(restored.integrity, "verified");
  assert.deepEqual(restored.entries, original);
  assert.deepEqual(restored.settings, settings);
  assert.deepEqual(restored.preferences, preferences);
  const reordered = { checksum: prepared.payload.checksum, ...prepared.payload };
  assert.equal((await B.verifyBackup(JSON.stringify(reordered,null,2), options)).integrity, "verified");
  assert.equal((await B.verifyBackup("\uFEFF\n" + prepared.text, options)).integrity, "verified");
  const preflight = await B.preflight(prepared.text, [], options);
  assert.equal(preflight.addedCount, 230);
  assert.equal(preflight.afterCount, 230);
  assert.deepEqual(new Set(preflight.mergedEntries.map(x => x.id)), new Set(original.map(x => x.id)));
  const again = await B.preflight(prepared.text, original, options);
  assert.equal(again.addedCount, 0);
  assert.equal(again.afterCount, 230);
  await assert.rejects(() => B.preflight(prepared.text, [row("record-1","2026-01-01")], options), /Importas sustabdytas/);

  const changed = JSON.parse(prepared.text);
  changed.entries[1].amount = 250;
  await assert.rejects(() => B.verifyBackup(changed, options), /kontrolinė suma nesutampa/);
  const changedCount = JSON.parse(prepared.text);
  changedCount.backupMeta.entryCount = 229;
  await assert.rejects(() => B.verifyBackup(changedCount, options), /kontrolinė suma nesutampa/);
  const stripped = JSON.parse(prepared.text);
  delete stripped.checksum;
  await assert.rejects(() => B.verifyBackup(stripped, options), /trūksta kontrolinės sumos/);
  await assert.rejects(() => B.verifyBackup(prepared.text.slice(0,-12), options), /nukirpta/);
  const legacy = await B.verifyBackup(JSON.stringify(old), options);
  assert.equal(legacy.integrity, "legacy");
  assert.equal(legacy.meta.entryCount, 230);
  assert.deepEqual(legacy.preferences, preferences);
  const recoveryRaw = { app: "Alko Vienetai", version: 1, entries: [], recoveryRaw: {
    [D.ENTRIES_KEY]: JSON.stringify(original), [D.SETTINGS_KEY]: JSON.stringify(settings),
    [D.PREFERENCES_KEY]: JSON.stringify(preferences) } };
  assert.equal((await B.verifyBackup(recoveryRaw, options)).entries.length, 230);
  recoveryRaw.recoveryRaw[D.ENTRIES_KEY] = "{damaged";
  await assert.rejects(() => B.verifyBackup(recoveryRaw, options), /nepavyko|Nepavyko/);
  await assert.rejects(() => B.makeBackup([row("a"),row("a")], settings, preferences, options), /pasikartoja/);

  const fakeStore = store();
  assert.equal(B.readLastConfirmed(fakeStore), null);
  const fakeBlob = class { constructor(parts, config) { this.parts=parts; this.type=config.type; } };
  const fakeFile = class extends fakeBlob { constructor(parts, name, config) { super(parts,config); this.name=name; } };
  let savedText;
  const picker = { Blob: fakeBlob, showSaveFilePicker: async () => ({
    createWritable: async () => ({ write: async blob => { savedText=blob.parts.join(""); }, close: async () => {} }),
    getFile: async () => ({ text: async () => savedText })
  }) };
  assert.equal((await B.saveFile(prepared,{ platform: picker, crypto:null })).status,"verified-file");
  assert.equal(savedText, prepared.text);
  // A transfer attempt alone must never update "last confirmed" metadata.
  assert.equal(B.readLastConfirmed(fakeStore), null);
  await B.confirmSaved(fakeStore,prepared,"verified-file",options);
  assert.equal(B.readLastConfirmed(fakeStore).entryCount,230);
  const confirmed = fakeStore.getItem(B.CONFIRMED_KEY);
  await assert.rejects(() => B.confirmSaved(fakeStore,prepared,"shared",options), /nepatvirtintas/);
  assert.equal(fakeStore.getItem(B.CONFIRMED_KEY),confirmed);

  const invalidPicker = { Blob:fakeBlob,showSaveFilePicker:async()=>({
    createWritable:async()=>({write:async()=>{},close:async()=>{}}),
    getFile:async()=>({text:async()=>"{truncated"})
  }) };
  assert.equal((await B.saveFile(prepared,{platform:invalidPicker})).status,"saved-unverified");
  const abort = Error("cancel"); abort.name="AbortError";
  assert.equal((await B.saveFile(prepared,{platform:{Blob:fakeBlob,showSaveFilePicker:async()=>{throw abort;}}})).status,"cancelled");
  assert.equal((await B.saveFile(prepared,{platform:{Blob:fakeBlob},allowDownload:false})).status,"unsupported");
  let clicked=false;
  const fakeDownload={Blob:fakeBlob, URL:{createObjectURL:()=>"blob:copy",revokeObjectURL:()=>{}},
    document:{body:{appendChild:()=>{}},createElement:()=>({click:()=>{clicked=true;},remove:()=>{}})},
    setTimeout:fn=>fn()};
  assert.equal((await B.saveFile(prepared,{platform:fakeDownload})).status,"download-attempt");
  assert.equal(clicked,true);

  let shared;
  const share={File:fakeFile,navigator:{canShare:()=>true,share:async value=>{shared=value;}}};
  assert.equal((await B.shareFile(prepared,{platform:share})).status,"shared");
  assert.equal(shared.files[0].parts[0],prepared.text);
  assert.equal((await B.shareFile(prepared,{platform:{}})).status,"unsupported");
  let copied;
  const textarea={value:"",focus(){},select(){},setSelectionRange(a,z){this.selection=[a,z];}};
  assert.equal((await B.copyText(prepared,textarea,{platform:{navigator:{clipboard:{writeText:async text=>{copied=text;}}}}})).status,"copied");
  assert.equal(copied,prepared.text);
  assert.equal(textarea.value,prepared.text);
  assert.equal((await B.copyText(prepared,textarea,{platform:{document:{execCommand:()=>false}}})).status,"selected");
  assert.deepEqual(textarea.selection,[0,prepared.text.length]);
  assert.equal((await B.copyText(prepared,textarea,{platform:{document:{execCommand:()=>true}}})).status,"copied");
  console.log("Backup tools: 230 separate entries restored, legacy/new integrity, tampering, exact preferences, file/share/copy status and confirmation tests passed.");
}
run().catch(error => { console.error(error); if (typeof process !== "undefined") process.exitCode = 1; else throw error; });
