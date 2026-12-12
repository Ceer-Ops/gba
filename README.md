# GBA with cross-device saves

A browser front-end for running your own GBA games on PC and phone, with save files synced through your private GitHub repo.

**Play:** https://ceer-ops.github.io/gba/

No games or emulator cores are bundled here. Only supply ROMs you legally own and do not distribute them.

## Set up (once)
1. Create a **private** repo named `gba-saves` and tick **Add a README**.
2. Go to your account **Settings > Developer settings > Personal access tokens > Fine-grained tokens** and generate one.
   - Repository access: **Only select repositories**, then `gba-saves`
   - Repository permissions: **Contents: Read and write**
3. Copy the token. It is shown only once.

## Play
1. Open the site and log in with `yourname/gba-saves` and your token.
2. Add a `.gba` file (unzipped). Tap its cover to play.
3. Save **from the game's own menu** and wait for **Synced** before pressing **Back to library**.

Emulator save states are not synced. Play on one device at a time.

To bring in old progress, start the game and use **Import an old save** (`.sav` or `.srm`). This replaces the current save.

## Controls
| GBA | Keyboard (default) |
|---|---|
| D-pad | Arrow keys |
| A / B | Z / X |
| L / R | Q / E |
| Start / Select | Enter / V |

Phones get touch buttons. Controllers work too. Remap from the controller icon in the emulator bar.

## Your token and privacy
Your token is stored locally in your browser and used to talk to your repo. The wrapper code and any third-party emulator script it loads run in the same page context, so only use it if you trust them. Scope the token to `gba-saves`, and **Log out** on shared devices. If it leaks, revoke it on GitHub.

Never upload tokens or game files to a public repo.

## Credits
Front-end wrapper (`index.html`, `app.js`, `library.js`) by the repo owner; all rights reserved unless a `LICENSE` file is added[cite: 1, 2]. Emulation powered externally by [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS)[cite: 2].
