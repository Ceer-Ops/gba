const $ = id => document.getElementById(id);
const say = text => $("status").textContent = text;
let id, version = null, lastSynced = "", ready = false, busy = false;

for (const f of ["repo", "key"]) $(f).value = localStorage.getItem(f) || "";

const toB64 = bytes => { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const manager = () => window.EJS_emulator.gameManager;
const readSave = () => manager().getSaveFile();

function download(bytes, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes]));
  a.download = name;
  a.click();
}

function writeSave(bytes) {
  const gm = manager(), path = gm.getSaveFilePath();
  let dir = "";
  for (const part of path.split("/").slice(1, -1)) {
    dir += "/" + part;
    if (!gm.FS.analyzePath(dir).exists) gm.FS.mkdir(dir);
  }
  gm.FS.writeFile(path, bytes);
  gm.loadSaveFiles();
  gm.restart();
}

const gh = (path, options = {}) => fetch("https://api.github.com/repos/" + $("repo").value.trim() + path, {
  ...options,
  cache: "no-store",
  headers: { Authorization: "Bearer " + $("key").value.trim(), Accept: "application/vnd.github+json", ...options.headers }
});
const fail = async res => Object.assign(new Error((await res.json()).message), { status: res.status });

// version is the file's sha on GitHub. GitHub rejects a write made with an old one.
async function api(method, body) {
  const path = "/contents/" + id + ".sav";
  if (method === "GET") {
    const repo = await gh("");
    if (!repo.ok) throw await fail(repo);
    if (!(await repo.json()).private) throw new Error("That repo is public. Use a private one.");
    const res = await gh(path);
    if (res.status === 404) return { data: null, version: null };
    if (!res.ok) throw await fail(res);
    const file = await res.json();
    return { data: file.content.replace(/\s/g, ""), version: file.sha };
  }
  const res = await gh(path, {
    method: "PUT",
    body: JSON.stringify({ message: "Update save", content: body.data, sha: body.version || undefined })
  });
  if (!res.ok) throw await fail(res);
  return { version: (await res.json()).content.sha };
}

async function push() {
  if (!ready || busy) return;
  busy = true;
  try {
    const bytes = readSave();
    if (bytes) {
      const data = toB64(bytes);
      if (data !== lastSynced) {
        version = (await api("PUT", { data, version })).version;
        lastSynced = data;
        localStorage.setItem("synced:" + id, data);
        say("Synced at " + new Date().toLocaleTimeString());
      }
    }
  } catch (e) {
    if (e.status === 409 || e.status === 422) {
      ready = false;
      download(readSave(), "conflict-backup.sav");
      say("Another device saved first. A backup of this save was downloaded. Reload the page to get the newer one.");
    } else say("Not synced: " + e.message);
  }
  busy = false;
}

async function start() {
  const file = $("rom").files[0];
  if (!file || !$("key").value || !$("repo").value) return say("Enter your repo and token and pick a game file.");
  const head = new Uint8Array(await file.slice(0, 192).arrayBuffer());
  // Every real GBA game has the value 0x96 at byte 0xB2 of its header.
  if (head[0xB2] !== 0x96) return say("This is not a valid .gba game (" + file.size + " bytes, starts with " + [...head.slice(0, 4)].join(" ") + "). Unzip it or dump it again.");
  const hash = await crypto.subtle.digest("SHA-1", await file.arrayBuffer());
  id = [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");

  let cloud;
  try { cloud = await api("GET"); }
  catch (e) { return say("Could not reach your saves: " + e.message); }
  for (const f of ["repo", "key"]) localStorage.setItem(f, $(f).value.trim());
  version = cloud.version;

  $("setup").hidden = true;
  $("screen").hidden = false;
  say("Loading...");

  Object.assign(window, {
    EJS_player: "#game",
    EJS_core: "gba",
    EJS_gameName: id,
    EJS_gameUrl: new File([file], id + ".gba"),
    EJS_pathtodata: "https://cdn.emulatorjs.org/4.2.3/data/",
    EJS_startOnLoaded: true,
    EJS_Buttons: { exitEmulation: false },
    EJS_onGameStart: () => setTimeout(() => {
      const local = readSave();
      if (cloud.data) {
        const localData = local && toB64(local);
        // Keep a copy if this device has progress that never reached the cloud.
        if (localData && localData !== cloud.data && localData !== localStorage.getItem("synced:" + id))
          download(local, "unsynced-backup.sav");
        writeSave(fromB64(cloud.data));
        lastSynced = cloud.data;
        localStorage.setItem("synced:" + id, cloud.data);
      }
      ready = true;
      $("tools").hidden = false;
      say("Ready. Save inside the game, and it syncs on its own.");
      setInterval(push, 10000);
    }, 1000)
  });

  const script = document.createElement("script");
  script.src = window.EJS_pathtodata + "loader.js";
  document.body.append(script);
}

let starting = false;
$("play").onclick = async () => {
  if (starting) return; // ignore extra taps
  starting = true;
  try { await start(); }
  finally { if (!$("setup").hidden) starting = false; } // allow a retry if it did not start
};

$("sync").onclick = push;
$("exit").onclick = async () => {
  while (busy) await new Promise(done => setTimeout(done, 200));
  await push();
  const bytes = readSave();
  if (bytes && toB64(bytes) !== lastSynced && !confirm("Your latest save has not synced. Leave anyway?")) return;
  location.reload();
};
$("backup").onclick = () => { const b = readSave(); b ? download(b, "game.sav") : say("No save yet. Save inside the game first."); };
$("import").onchange = async e => {
  const file = e.target.files[0];
  if (!file || !confirm("Replace the current save with this file?")) return;
  writeSave(new Uint8Array(await file.arrayBuffer()));
  setTimeout(push, 1000);
};
document.addEventListener("visibilitychange", () => { if (document.hidden) push(); });
