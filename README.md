<div align="center">

# ShellBits

**An ASCII pet that lives in your [Omarchy](https://omarchy.org) bar.**<br>
Hatch an egg, look after it, dress it up, and play 21 terminal games together.

![An egg hatches, a pet is fed, and three of the arcade games are played](preview.gif)

[Install](#install) · [First steps](#first-steps) · [Screenshots](#screenshots) · [Privacy](#what-it-runs-stores-and-sends) · [Remove](#remove)

</div>

## What you get

- **A pet to look after.** It gets hungry, bored and messy, and it remembers how you treat it. Feed it, pet it and clean up, and your bond grows.
- **39 species and 24 hats.** Five kinds of eggs, rarities from common to transcendent, and now and then a shiny one.
- **21 arcade games** in a floating terminal: Solitaire, Snake, Minesweeper, 2048, box-pushing puzzles, worm racing, the turn-based dungeon Sector Crawl and more. Your pet sits beside you and cheers. Five games are open from the start. The rest unlock as you play.
- **A pet on your desktop too.** Right click the icon and it keeps you company in a corner of the screen.
- **Talking pets, if you want them.** With [Ollama](https://ollama.com) installed, your pets answer in their own words, on your own computer. Without it they still react with ready-made lines, but you can't chat with them.
- **It fits in.** ShellBits follows your theme, font and animation settings.

## Install

```bash
omarchy plugin add https://github.com/Evol-Luci/shellbits-omarchy-pet.git --enable
```

You need Omarchy 4.6 or newer and Node.js 20.3 or newer, which Omarchy includes. There is nothing to build and nothing else to download.

To let your pets talk, install Ollama and get the model (optional):

```bash
ollama pull llama3.2:3b
```

## Nightly

Want the newest changes early? The `nightly` branch gets new work first, so it can have rough edges. The marketplace has not reviewed it. The `main` branch only changes with a release, and it is what the marketplace lists.

Install ShellBits as shown above, then switch:

```bash
cd ~/.config/omarchy/plugins/io.github.evol-luci.shellbits
git fetch origin && git switch nightly
omarchy restart shell
```

To get newer nightly builds, run `git pull` in that folder, then `omarchy restart shell`. `omarchy plugin update` only follows `main`, so it does not update nightly.

To go back, run `git switch main` in that folder, then `omarchy restart shell`.

## First steps

1. Click the new icon in your bar. Your first egg is waiting.
2. Give your pet a name, tell it yours, then press `P` to pet it. Press `F` to feed it once it gets hungry.
3. Press `A` for the arcade. Games earn points, and points buy eggs, hats and helpers in the shop.

| Where | What it does |
|---|---|
| Left click on the bar icon | Opens the panel |
| Right click | Shows or hides the pet on your desktop |
| Middle click | Pets your pet |
| `1` to `6` in the panel | Switches tabs |
| `F` `P` `X` `M` | Feed, pet, clean, give medicine |
| `A` | Opens the arcade |
| `S` and `?` | Settings and help |

The main actions can also be bound to keys. For example:

```bash
omarchy-shell io.github.evol-luci.shellbits togglePanel
omarchy-shell io.github.evol-luci.shellbits toggleOverlay
omarchy-shell io.github.evol-luci.shellbits feed
omarchy-shell io.github.evol-luci.shellbits launchArcade snake
```

To move the icon, for example into the tray:

```bash
omarchy bar move io.github.evol-luci.shellbits --section tray
```

## Screenshots

| Your collection | A new pet |
|---|---|
| ![A dragon in a wizard hat and four more pets in the Collect tab](screenshots/collect.png) | ![An epic turtle with a halo has just hatched](screenshots/hatch.png) |

| The shop | The arcade |
|---|---|
| ![Eggs, care items and hats in the Shop tab](screenshots/shop.png) | ![The Arcade tab with its 21 games](screenshots/arcade.png) |

| Sector Crawl | Cargo Kernel |
|---|---|
| ![A dragon in a turn-based fight with a stray packet](screenshots/sector-crawl.png) | ![A box-pushing puzzle in progress](screenshots/cargo-kernel.png) |

| Pet Bash | Solitaire |
|---|---|
| ![A ball and paddle game with the pet's face as the paddle](screenshots/pet-bash.png) | ![A game of solitaire with the pet watching](screenshots/solitaire.png) |

## Update

```bash
omarchy plugin update io.github.evol-luci.shellbits
omarchy restart shell
```

The update first shows what changed. If that opens in a viewer, press `q` to leave it. Then choose **Yes**. See the [changelog](CHANGELOG.md) for the short version.

## Remove

```bash
omarchy plugin remove io.github.evol-luci.shellbits
```

Your pets stay on your computer in case you come back. To delete them as well, for good:

```bash
rm -r ~/.config/buddy-desktop-widget
```

## What it runs, stores and sends

- **Runs:** a small Node.js program that keeps your pet alive in the background. It listens on `127.0.0.1:40440` only, answers only callers that know its private key, turns away requests from websites, and stops with the shell. Only after you pair the phone app does it also open `127.0.0.1:40441`, where that phone, with a key of its own, can sync your pets and chat. The "Connect a phone" page in Settings asks Tailscale for this computer's name and changes nothing in it. It needs no administrator rights. Apart from the icon in your bar, it changes no Omarchy settings.
- **Stores:** your pets, scores, chats and settings in `~/.config/buddy-desktop-widget/`, readable only by you.
- **Reads:** the song or video that is playing and the name of the app in use, so your pet can comment on them. It never uses or stores window titles. Both have a switch in Settings.
- **Sends:** nothing, unless you turn on *Local weather*. That sends the location from Omarchy's weather settings to [wttr.in](https://wttr.in). It is off by default. Chats go to Ollama on your own computer by default.

## Help and ideas

Found a bug or have an idea for a pet or game? [Open an issue](https://github.com/Evol-Luci/shellbits-omarchy-pet/issues).

## License

[MIT](LICENSE). The npm packages in `engine/vendor/` keep their own licenses, listed in [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt). [vendor-build](vendor-build/README.md) shows where every bundled file comes from and how to rebuild it.
