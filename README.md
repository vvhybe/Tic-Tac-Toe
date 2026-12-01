# tic-tac-toe

Noughts and crosses, in neon.

**Play it: [tictactoe.vvhybe.app](https://tictactoe.vvhybe.app)**

![tic-tac-toe's neon X over its pink O](public/og.png)

## What it does

- Two players on one screen, or you against the computer: **easy** (it wins when it can and blocks when it must)
  or **unbeatable** (it plays minimax, so the best you'll get is a tie).
- O goes first. A line of three wins, a full board is a tie, and the result comes up over the board with a way to
  go again.
- A score for each opponent (a win between two players is no win against the computer), kept with your choice of
  opponent in your browser, and nowhere else.
- Plays from the keyboard: the arrow keys move between the cells, Enter or Space plays.
- Night by default, paper when your device is in light mode. Installs to a home screen.

## What it kept, and what's new

I first built it in October 2022: three static files, a glass board, a cyan X and a pink O in neon. That's still
its signature, along with the springy pop of every mark and the "YB7 tic tac toe" start screen.

New since then: the score, the computer and its two levels, keyboard play, light mode, a rebuild in React and
TypeScript, and tests. The rules are tested on their own, and one test plays every game O can choose against the
unbeatable computer to check it never loses.

The 2022 version is still here, untouched, at the [`original`](https://github.com/vvhybe/Tic-Tac-Toe/tree/original)
tag.

## Run it

You need Node 24 and pnpm.

```sh
pnpm install
pnpm dev          # http://localhost:5173
```

Check it:

```sh
pnpm check                # lint, types, formatting
pnpm build && pnpm test   # unit tests, then Playwright against the build
```

The social card is drawn in `assets/og.svg` and rendered with [resvg](https://github.com/linebender/resvg):

```sh
resvg --skip-system-fonts --use-fonts-dir assets/fonts --resources-dir public assets/og.svg public/og.png
```

## Licence

The code is MIT. The app icon and the vvhybe name and mark are not covered, and the fonts are under the SIL Open
Font License. The 2022 version at the `original` tag keeps its Apache 2.0 licence. See [LICENSE](LICENSE) and
[NOTICE](NOTICE).

---

[a vvhybe app](https://vvhybe.com)
