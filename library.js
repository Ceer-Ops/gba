(() => {
  const el = id => document.getElementById(id);
  const input = el("rom"), list = el("library"), search = el("search");
  const note = text => el("status").textContent = text;
  const path = name => "/contents/roms/" + encodeURIComponent(name);

  let uploading = false;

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

  function applySearch() {
    const q = (search.value || "").trim().toLowerCase();
    for (const row of list.children) {
      row.hidden = q ? !row.dataset.title.includes(q) : false;
    }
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
    b.onclick = () => action().catch(e => {
      list.inert = false;
      uploading = false;
      input.disabled = false;
      note("Library: " + e.message);
    });
    return b;
  };

  async function show(statusAfter) {
    await checkPrivate();
    const res = await gh("/contents/roms");
    if (!res.ok && res.status !== 404) throw await fail(res);
    const rawList = res.ok ? await res.json() : [];
    const games = Array.isArray(rawList)
      ? rawList.filter(item => item.type === "file" && /\.gba$/i.test(item.name))
      : [];

    games.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

    list.replaceChildren(...games.map(game => {
      const row = document.createElement("li");
      row.append(
        button(game.name.replace(/\.gba$/i, ""), async () => {
          if (list.inert || uploading) return;
          list.inert = true;
          try {
            let saved = await cache("readonly", s => s.get(game.sha)).catch(() => null);
            if (!saved || saved.size !== game.size) {
              note("Downloading game...");
              const raw = await gh(path(game.name), {
                headers: {
                  Authorization: "Bearer " + el("key").value.trim(),
                  Accept: "application/vnd.github.raw+json"
                }
              });
              if (!raw.ok) throw await fail(raw);
              saved = new File([await raw.blob()], game.name);
              await cache("readwrite", s => s.put(saved, game.sha)).catch(() => {});
            }
            play(saved);
          } finally {
            list.inert = false;
          }
        }),
        button("Remove", async () => {
          if (uploading) return;
          if (!confirm("Remove this game from your library? Your save is kept.")) return;
          const gone = await gh(path(game.name), {
            method: "DELETE",
            body: JSON.stringify({ message: "Remove game", sha: game.sha })
          });
          if (!gone.ok) throw await fail(gone);
          await cache("readwrite", s => s.delete(game.sha)).catch(() => {});
          await show("Removed from your library.");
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

    applySearch();
    el("login").hidden = true;
    el("shelf").hidden = false;
    note(statusAfter ?? (games.length ? "Tap a game to play." : "No games yet. Add one below."));
  }

  async function bytesToBase64(bytes) {
    const chunkSize = 0x8000;
    let out = "";
    for (let i = 0; i < bytes.length; i += chunkSize) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(out);
  }

  async function add(file) {
    if (uploading) return;
    uploading = true;
    input.disabled = true;

    try {
      const head = new Uint8Array(await file.slice(0, 192).arrayBuffer());
      if (head[0xB2] !== 0x96) {
        note("Not a valid .gba ROM. Unzip it first.");
        return;
      }

      await checkPrivate();
      note("Uploading " + file.name + "...");

      const existing = await gh(path(file.name));
      let existingSha;
      if (existing.ok) {
        const meta = await existing.json();
        if (!confirm(file.name + " is already in your library. Replace it?")) {
          note("Upload cancelled.");
          return;
        }
        existingSha = meta.sha;
      } else if (existing.status !== 404) {
        throw await fail(existing);
      }

      const content = await bytesToBase64(new Uint8Array(await file.arrayBuffer()));
      const put = await gh(path(file.name), {
        method: "PUT",
        body: JSON.stringify({
          message: existingSha ? "Replace game" : "Add game",
          content,
          ...(existingSha ? { sha: existingSha } : {})
        })
      });
      if (!put.ok) throw await fail(put);

      const created = await put.json();
      const newSha = created?.content?.sha;
      if (newSha) {
        await cache("readwrite", s => s.put(new File([file], file.name), newSha)).catch(() => {});
      }

      await show("Added " + file.name + " to your library.");
    } finally {
      uploading = false;
      input.disabled = false;
      input.value = "";
    }
  }

  search.oninput = applySearch;

  const report = e => note("Library: " + e.message);
  input.addEventListener("change", () => {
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
    el("login").hidden = true;
    login().catch(e => { el("login").hidden = false; report(e); });
  }
})();
