/*
 * tic-tac-toe's rules, apart from how it looks. O opens (it did in the original too), a line of three wins, a
 * full board is a tie. The score and the opponent are kept; the computer is X, easy or unbeatable.
 */

export type Mark = "O" | "X";
export type Cell = Mark | null;
/** who plays X: a friend on the same screen, or the computer, easy or unbeatable */
export type Opponent = "friend" | "easy" | "unbeatable";
export type Score = Record<Mark | "tie", number>;
/** a score for each opponent: a win between two players is no win against the computer */
export type Scores = Record<Opponent, Score>;
export type Outcome = { winner: Mark; line: readonly number[] } | { winner: null };

export type State = { board: Cell[]; started: boolean; scores: Scores; opponent: Opponent };
export type Action =
  | { type: "start" }
  | { type: "play"; at: number }
  | { type: "restart" }
  | { type: "opponent"; opponent: Opponent }
  | { type: "clear" };

/** against the computer, you're O and it's X */
export const YOU: Mark = "O";
export const CPU: Mark = "X";
export const STORAGE_KEY = "tictactoe";

const EMPTY: Cell[] = Array(9).fill(null);
const NONE: Score = { O: 0, X: 0, tie: 0 };
const OPPONENTS: readonly Opponent[] = ["friend", "easy", "unbeatable"];
const NO_SCORES: Scores = { friend: NONE, easy: NONE, unbeatable: NONE };

/** the score against the opponent being played */
export const scoreOf = (s: State): Score => s.scores[s.opponent];

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

/** A win (and its line), a tie, or null while the game is still on. */
export function outcome(board: Cell[]): Outcome | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    const m = board[a];
    if (m && m === board[b] && m === board[c]) return { winner: m, line };
  }
  return board.every(Boolean) ? { winner: null } : null;
}

export const turnOf = (board: Cell[]): Mark => (board.filter(Boolean).length % 2 === 0 ? "O" : "X");

const place = (board: Cell[], at: number, mark: Mark) => board.map((c, i) => (i === at ? mark : c));

const free = (board: Cell[]) => board.flatMap((c, i) => (c ? [] : [i]));

/**
 * The easy computer: win if it can, block if it must, else the centre, a corner, anything. Good enough to
 * punish a slip, not so good that a fork can't beat it.
 */
export function easyMove(board: Cell[], random: () => number = Math.random): number {
  const open = free(board);
  const completing = (m: Mark) => open.find((i) => outcome(place(board, i, m))?.winner === m);
  const any = (cells: number[]) => cells[Math.floor(random() * cells.length)];
  const corners = [0, 2, 6, 8].filter((i) => open.includes(i));
  return (
    completing(CPU) ?? completing(YOU) ?? (open.includes(4) ? 4 : undefined) ?? any(corners.length ? corners : open)
  );
}

// when two moves are as good as each other, the centre first, then the corners, then the edges
const PREFERENCE = [4, 0, 2, 6, 8, 1, 3, 5, 7];

/** How good a board is for the computer, played out perfectly by both: a quick win best, a slow loss least bad. */
function minimax(board: Cell[], depth: number): number {
  const end = outcome(board);
  if (end) return end.winner === CPU ? 10 - depth : end.winner === YOU ? depth - 10 : 0;
  const mark = turnOf(board);
  const scores = free(board).map((i) => minimax(place(board, i, mark), depth + 1));
  return mark === CPU ? Math.max(...scores) : Math.min(...scores);
}

/** The unbeatable computer: the move minimax rates best. A tie is the most it ever gives away. */
export function perfectMove(board: Cell[]): number {
  let best = -Infinity;
  let at = -1;
  for (const i of PREFERENCE) {
    if (board[i]) continue;
    const score = minimax(place(board, i, CPU), 1);
    if (score > best) [best, at] = [score, i];
  }
  return at;
}

export const computerMove = (board: Cell[], opponent: Exclude<Opponent, "friend">) =>
  opponent === "unbeatable" ? perfectMove(board) : easyMove(board);

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "start":
      return { ...s, started: true };
    case "restart":
      return { ...s, board: EMPTY };
    case "opponent":
      // a new opponent starts a new game
      return a.opponent === s.opponent ? s : { ...s, opponent: a.opponent, board: EMPTY };
    case "clear":
      return { ...s, scores: { ...s.scores, [s.opponent]: NONE } };
    case "play": {
      if (!s.started || s.board[a.at] || outcome(s.board)) return s;
      const board = place(s.board, a.at, turnOf(s.board));
      const end = outcome(board);
      if (!end) return { ...s, board };
      const won = end.winner ?? "tie";
      const score = scoreOf(s);
      return { ...s, board, scores: { ...s.scores, [s.opponent]: { ...score, [won]: score[won] + 1 } } };
    }
  }
}

const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** One saved score, each count a whole number from 0, anything else 0. */
function tally(v: unknown): Score {
  const t = record(v);
  return { O: count(t.O), X: count(t.X), tie: count(t.tie) };
}

/** The scores and the opponent as this browser last left them; a fresh game from anything else. */
export function load(raw: string | null): State {
  const fresh: State = { board: EMPTY, started: false, scores: NO_SCORES, opponent: "friend" };
  let saved: unknown;
  try {
    saved = JSON.parse(raw ?? "null");
  } catch {
    return fresh;
  }
  const { scores, opponent } = record(saved);
  const kept = record(scores);
  return {
    ...fresh,
    opponent: OPPONENTS.find((o) => o === opponent) ?? "friend",
    scores: { friend: tally(kept.friend), easy: tally(kept.easy), unbeatable: tally(kept.unbeatable) },
  };
}

export const save = (s: State) => JSON.stringify({ scores: s.scores, opponent: s.opponent });
