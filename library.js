// Game library stored in your PRIVATE save repo, in the roms folder.
// Each device keeps a copy after the first download. Uses gh() and fail() from app.js.
(() => {
  const el = id => document.getElementById(id);
  const input = el("rom"), list = el("library");
  const note = text => el("status").textContent = text;
  const path = name => "/contents/roms/" + encodeURIComponent(name);

  const open = new Promise((ok, no) => {
    const r = indexedDB.open("my-gba-library", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("games");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  const cache = async (mode, action) => {
    const db = await open;
    return new Promise((ok, no) => {
      const tx = db.transaction("games", mode);
      const req = action(tx.objectStore("games"));
      tx.oncomplete = () => ok(req.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  };

  async function checkPrivate() {
    const res = await gh("");
    if (!res.ok) throw await fail(res);
    if (!(await res.json()).private) throw new Error("That repo is public. Use a private one.");
  }

  function play(file) {
    const picked = new DataTransfer();
    picked.items.add(file);
    input.files = picked.files;
    el("play").click();
  }

  const button = (text, action) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.onclick = () => action().catch(e => { list.inert = false; note("Library: " + e.message); });
    return b;
  };

  async function show() {
    await checkPrivate();
    const res = await gh("/contents/roms");
    if (!res.ok && res.status !== 404) throw await fail(res);
    const games = res.ok ? await res.json() : [];
    list.replaceChildren(...games.map(game => {
      const row = document.createElement("li");
      row.append(
        button(game.name.replace(/\.gba$/i, ""), async () => {
          if (list.inert) return;
          list.inert = true; // one game at a time
          let saved = await cache("readonly", s => s.get(game.sha)).catch(() => null);
          if (!saved || saved.size !== game.size) {
            note("Downloading game...");
            const raw = await gh(path(game.name), { headers: {
              Authorization: "Bearer " + el("key").value.trim(),
              Accept: "application/vnd.github.raw+json"
            } });
            if (!raw.ok) throw await fail(raw);
            saved = new File([await raw.blob()], game.name);
            await cache("readwrite", s => s.put(saved, game.sha)).catch(() => {});
          }
          play(saved);
          list.inert = false;
        }),
        button("Remove", async () => {
          if (!confirm("Remove this game from your library? Your save is kept.")) return;
          const gone = await gh(path(game.name), { method: "DELETE",
            body: JSON.stringify({ message: "Remove game", sha: game.sha }) });
          if (!gone.ok) throw await fail(gone);
          await cache("readwrite", s => s.delete(game.sha)).catch(() => {});
          await show();
        })
      );
      const [cover, remove] = row.children;
      const title = cover.textContent.replace(/\s*[\(\[].*?[\)\]]/g, "").trim() || cover.textContent;
      cover.textContent = title;
      cover.className = "cover";
      cover.style.setProperty("--hue", parseInt(game.sha.slice(0, 4), 16) % 360);
      remove.className = "remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Remove " + title);
      row.dataset.title = title.toLowerCase();
      return row;
    }));
    el("search").oninput = () => {
      for (const row of list.children) row.hidden = !row.dataset.title.includes(el("search").value.toLowerCase());
    };
    el("login").hidden = true;
    el("shelf").hidden = false;
    note(games.length ? "Tap a game to play." : "No games yet. Add one below.");
  }

  async function add(file) {
    await checkPrivate();
    note("Uploading game. Wait before pressing Play...");
    const content = await new Promise((ok, no) => {
      const reader = new FileReader();
      reader.onload = () => ok(reader.result.split(",")[1]);
      reader.onerror = () => no(reader.error);
      reader.readAsDataURL(file);
    });
    const res = await gh(path(file.name), { method: "PUT",
      body: JSON.stringify({ message: "Add game", content }) });
    if (res.status === 422) return note("A game with that file name is already in your library.");
    if (!res.ok) throw await fail(res);
    await show();
    note("Added to your library.");
  }

  const report = e => note("Library: " + e.message);
  input.addEventListener("change", () => {
    // play() also sets this input, but does not fire "change".
    if (input.files[0]) add(input.files[0]).catch(report);
  });
  async function login() {
    if (!el("repo").value || !el("key").value) return note("Enter your repo and token.");
    note("Logging in...");
    await show();
    for (const id of ["repo", "key"]) localStorage.setItem(id, el(id).value.trim());
  }
  el("signin").onclick = () => login().catch(report);
  el("logout").onclick = () => {
    localStorage.removeItem("key");
    location.reload();
  };
  if (el("repo").value && el("key").value) {
    // Already logged in: go straight to the library without showing the form.
    el("login").hidden = true;
    login().catch(e => { el("login").hidden = false; report(e); });
  }
})();
