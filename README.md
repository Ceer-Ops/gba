# GBA with cross-device saves

Play your own GBA games in a browser on PC and phone, with saves synced through your private GitHub repo.

**Play:** https://ceer-ops.github.io/gba/

No games are included. Use copies made from cartridges you own, and do not share them.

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
Your token is saved in your browser and used to reach your repo. The code of this site, and the emulator it loads, run on the same page, so only use it if you trust them. Limit the token to `gba-saves`, and **Log out** on shared devices. If it leaks, delete it on GitHub. You can also copy these files into your own repo and run your own site.

Never upload tokens or game files to a public repo.

## Credits
Emulation by [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS).
