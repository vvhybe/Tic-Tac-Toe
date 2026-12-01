import { Bot, RotateCcw } from "lucide-react";
import { useEffect, useReducer, useRef } from "react";
import { flushSync } from "react-dom";
import {
  CPU,
  STORAGE_KEY,
  computerMove,
  load,
  outcome,
  reducer,
  save,
  scoreOf,
  turnOf,
  type Action,
  type Mark,
  type Opponent,
} from "./game";
import { cx } from "./lib/cx";

/*
 * tic-tac-toe, as first built in 2022: a glass board, a cyan X and a pink O in neon, the result coming up over
 * the board with a way to go again. Since then: X can be the computer, easy or unbeatable, and a score is kept
 * against each opponent.
 */

/** how long the computer takes to make up its mind */
const THINK_MS = 500;

// The marks' colours: the original's neon teal and pink, a shade deeper on paper.
const HUES =
  "[--x:oklch(0.86_0.14_190)] [--o:oklch(0.7_0.2_5)] light:[--x:oklch(0.62_0.12_192)] light:[--o:oklch(0.58_0.21_8)]";
const TINT = { O: "text-(--o)", X: "text-(--x)" };
/** the original's springy pop */
const POP = "ease-[cubic-bezier(0.68,-0.55,0.265,1.55)] duration-300";
const LINE =
  "pointer-events-none absolute rounded-full bg-fg shadow-[0_0_4px_color-mix(in_oklab,var(--color-fg)_70%,transparent)]";
const SIZE = {
  sm: { o: "w-3.5 border-[3px]", x: "w-4", stroke: "w-[3px]" },
  md: { o: "w-[56%] border-[7px]", x: "w-[66%]", stroke: "w-[7px]" },
  lg: { o: "w-28 border-[14px]", x: "w-32", stroke: "w-[14px]" },
};

/** An O or an X in neon. It pops in as it lands; the X draws its two strokes one after the other. */
function Glyph({ mark, size, className }: { mark: Mark; size: keyof typeof SIZE; className?: string }) {
  const s = SIZE[size];
  if (mark === "O")
    return (
      <span
        aria-hidden
        className={cx(
          "block aspect-square rounded-full border-(--o) shadow-[0_0_8px_var(--o),inset_0_0_6px_var(--o)]",
          "transition-[scale,opacity] delay-200 motion-safe:starting:scale-0 motion-safe:starting:opacity-0",
          POP,
          s.o,
          className,
        )}
      />
    );
  return (
    <span
      aria-hidden
      className={cx(
        "relative block aspect-square transition-[scale,opacity] delay-100 motion-safe:starting:scale-0 motion-safe:starting:opacity-0",
        POP,
        s.x,
        className,
      )}
    >
      {["rotate-45 delay-200", "-rotate-45 delay-300"].map((stroke) => (
        <span
          key={stroke}
          className={cx(
            "absolute inset-y-0 left-1/2 -translate-x-1/2 rounded-full bg-(--x) shadow-[0_0_8px_var(--x)]",
            "transition-[rotate,opacity] motion-safe:starting:rotate-0 motion-safe:starting:opacity-0",
            POP,
            s.stroke,
            stroke,
          )}
        />
      ))}
    </span>
  );
}

/** A pill like the original's buttons: outlined in the X's teal, filled and glowing when pointed at. */
const PILL =
  "rounded-full border-2 border-(--x) bg-[color-mix(in_oklab,var(--x)_22%,transparent)] px-6 py-2 text-sm font-bold tracking-wider uppercase transition-[background-color,box-shadow,color] hover:bg-(--x) hover:text-bg hover:shadow-[0_0_8px_var(--x)] focus-visible:bg-(--x) focus-visible:text-bg";

// arrow keys move between the cells, without wrapping round the edges
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };

function arrows(e: React.KeyboardEvent<HTMLDivElement>) {
  const step = STEPS[e.key];
  if (!step) return;
  const cells = Array.from(e.currentTarget.querySelectorAll("button"));
  const from = cells.findIndex((c) => c === document.activeElement);
  const to = from + step;
  if (from < 0 || to < 0 || to > 8 || (Math.abs(step) === 1 && Math.floor(to / 3) !== Math.floor(from / 3))) return;
  e.preventDefault();
  cells[to].focus();
}

/** The scores and the opponent as this browser left them; private windows and blocked storage start fresh. */
function recall() {
  try {
    return load(localStorage.getItem(STORAGE_KEY));
  } catch {
    return load(null);
  }
}

const OPPONENTS: { id: Opponent; label: string; computer: boolean }[] = [
  { id: "friend", label: "two players", computer: false },
  { id: "easy", label: "easy", computer: true },
  { id: "unbeatable", label: "unbeatable", computer: true },
];

/** tic-tac-toe: two players on one screen, or one against the computer. */
export function TicTacToe() {
  const [state, dispatch] = useReducer(reducer, null, recall);
  const { board, started, opponent } = state;
  // each opponent keeps its own score: the board shows the one being played
  const score = scoreOf(state);
  const cells = useRef<HTMLDivElement>(null);
  const end = outcome(board);
  const turn = turnOf(board);
  const cpu = opponent !== "friend";
  const thinking = started && cpu && turn === CPU && !end;
  // what's kept between visits: every opponent's score and the opponent, nothing of the board
  const kept = save(state);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, kept);
    } catch {
      // blocked storage: the game plays on, it just won't be remembered
    }
  }, [kept]);

  useEffect(() => {
    // (thinking implies a computer opponent, which TypeScript follows through `cpu`)
    if (!thinking) return;
    const t = setTimeout(() => dispatch({ type: "play", at: computerMove(board, opponent) }), THINK_MS);
    return () => clearTimeout(t);
  }, [thinking, board, opponent]);

  // a fresh board takes the focus, so the keyboard can play straight away
  const fresh = (action: Action) => {
    flushSync(() => dispatch(action));
    cells.current?.querySelector("button")?.focus();
  };

  const status = !started ? (
    <>
      <b className={TINT.O}>O</b> goes first
    </>
  ) : end?.winner ? (
    <>
      <b className={TINT[end.winner]}>{end.winner}</b> wins
    </>
  ) : end ? (
    "a tie"
  ) : (
    <>
      <b className={TINT[turn]}>{turn}</b> {thinking ? "is thinking…" : "to play"}
    </>
  );

  const tallies = [
    { id: "O" as const, label: cpu ? "you" : "O", active: started && (end ? end.winner === "O" : turn === "O") },
    { id: "tie" as const, label: "ties", active: started && end?.winner === null },
    { id: "X" as const, label: cpu ? "computer" : "X", active: started && (end ? end.winner === "X" : turn === "X") },
  ];

  return (
    <div className={cx("flex w-full flex-col items-center font-ui", HUES)}>
      <div className="grid w-full max-w-[360px] gap-3">
        <dl aria-label="score" className="grid grid-cols-3 text-center">
          {tallies.map((t) => (
            <div
              key={t.id}
              className={cx("grid justify-items-center rounded-xl py-1.5 transition-colors", t.active && "bg-fg/8")}
            >
              <dt className="flex h-5 items-center gap-1.5 text-xs text-dim">
                {t.id !== "tie" && <Glyph mark={t.id} size="sm" />}
                <span className={cx(t.id !== "tie" && !cpu && "sr-only")}>{t.label}</span>
              </dt>
              <dd className="text-lg leading-tight font-semibold tabular-nums">{score[t.id]}</dd>
            </div>
          ))}
        </dl>

        <div className="relative">
          {/* the board's shadow on the desk, as in the original (first, so the board paints over it) */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-[8%] -bottom-3 h-4 rounded-[50%] bg-black/35 blur-lg"
          />
          {started ? (
            <div
              className={cx(
                "rounded-2xl p-2.5 glass transition-[scale,opacity] motion-safe:starting:scale-0 motion-safe:starting:opacity-0",
                POP,
              )}
            >
              <div
                ref={cells}
                role="group"
                aria-label="board"
                inert={!!end}
                onKeyDown={arrows}
                className="relative grid aspect-square grid-cols-3 grid-rows-3"
              >
                {board.map((cell, i) => {
                  const dimmed = end?.winner && !end.line.includes(i);
                  const locked = !!cell || thinking;
                  return (
                    <button
                      key={i}
                      aria-label={`row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}, ${cell ?? "empty"}`}
                      aria-disabled={locked || undefined}
                      onClick={() => !locked && dispatch({ type: "play", at: i })}
                      className={cx(
                        "flex items-center justify-center rounded-xl transition-[background-color,opacity] duration-300",
                        locked ? "cursor-default" : "hover:bg-fg/5",
                        dimmed && "opacity-30",
                      )}
                    >
                      {cell && <Glyph mark={cell} size="md" />}
                    </button>
                  );
                })}
                {/* the lines of the grid, glowing a little */}
                {["top-1/3", "top-2/3"].map((at) => (
                  <span key={at} aria-hidden className={cx(LINE, "inset-x-[4%] h-[5px] -translate-y-1/2", at)} />
                ))}
                {["left-1/3", "left-2/3"].map((at) => (
                  <span key={at} aria-hidden className={cx(LINE, "inset-y-[4%] w-[5px] -translate-x-1/2", at)} />
                ))}
              </div>

              {end && (
                <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 rounded-2xl bg-bg/55 backdrop-blur-[3px] transition-opacity delay-500 duration-300 motion-safe:starting:opacity-0">
                  {end.winner ? (
                    <Glyph mark={end.winner} size="lg" />
                  ) : (
                    // a tie shows both marks, one over the other
                    <span className="grid place-items-center *:[grid-area:1/1]">
                      <Glyph mark="O" size="lg" />
                      <Glyph mark="X" size="lg" />
                    </span>
                  )}
                  <p className="text-lg font-semibold">{end.winner ? "winner" : "tie..!"}</p>
                  <button autoFocus className={PILL} onClick={() => fresh({ type: "restart" })}>
                    restart
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid aspect-square place-content-center justify-items-center gap-6 rounded-2xl p-6 glass">
              <p className="text-lg font-semibold">
                <span className={TINT.O}>YB</span>
                <sub className="text-sm text-dim">7</sub> tic tac toe
              </p>
              <button className={PILL} onClick={() => fresh({ type: "start" })}>
                start
              </button>
            </div>
          )}
        </div>

        <p role="status" className="text-center text-sm">
          {status}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <div role="group" aria-label="opponent" className="flex rounded-full border border-edge p-0.5 text-xs">
            {OPPONENTS.map((o) => (
              <button
                key={o.id}
                aria-pressed={o.id === opponent}
                onClick={() => dispatch({ type: "opponent", opponent: o.id })}
                className={cx(
                  "flex items-center gap-1 rounded-full px-2.5 py-1",
                  o.id === opponent ? "bg-fg text-bg" : "text-dim hover:text-fg",
                )}
              >
                {o.computer && <Bot aria-hidden className="size-3.5" />}
                {o.label}
                {o.computer && <span className="sr-only"> computer</span>}
              </button>
            ))}
          </div>
          <button
            aria-label="clear the score"
            title="clear the score"
            disabled={!score.O && !score.X && !score.tie}
            onClick={() => dispatch({ type: "clear" })}
            className="grid size-7 place-items-center rounded-full text-dim hover:bg-fg/10 hover:text-fg disabled:opacity-40"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
