import { describe, expect, it } from "vitest";
import { type Cell, type State, easyMove, load, outcome, perfectMove, reducer, save, scoreOf, turnOf } from "./game";

/** A board from nine characters, row by row: "XX.OO...." */
const board = (cells: string): Cell[] => [...cells].map((c) => (c === "O" || c === "X" ? c : null));

const EMPTY = board(".........");
const ZERO = { O: 0, X: 0, tie: 0 };
const FRESH: State = {
  board: EMPTY,
  started: false,
  scores: { friend: ZERO, easy: ZERO, unbeatable: ZERO },
  opponent: "friend",
};
const playing = (cells: string, over: Partial<State> = {}): State => ({
  ...FRESH,
  started: true,
  board: board(cells),
  ...over,
});

describe("outcome", () => {
  it("finds a row, a column and a diagonal, with their line", () => {
    expect(outcome(board("OOOXX...."))).toEqual({ winner: "O", line: [0, 1, 2] });
    expect(outcome(board("XO.XO.X.O"))).toEqual({ winner: "X", line: [0, 3, 6] });
    expect(outcome(board("O.X.OX..O"))).toEqual({ winner: "O", line: [0, 4, 8] });
  });

  it("calls a full board without three a tie", () => {
    expect(outcome(board("OXOOXXXOO"))).toEqual({ winner: null });
  });

  it("is null while the game is on", () => {
    expect(outcome(board("OX......."))).toBeNull();
  });
});

describe("reducer", () => {
  it("ignores a play before the start", () => {
    expect(reducer(FRESH, { type: "play", at: 0 })).toEqual(FRESH);
  });

  it("ignores a play on a filled cell", () => {
    const s = playing("O........");
    expect(reducer(s, { type: "play", at: 0 })).toEqual(s);
  });

  it("ignores a play after a win", () => {
    const s = playing("OOOXX....");
    expect(reducer(s, { type: "play", at: 8 })).toEqual(s);
  });

  it("scores a win for the winner and a full board as a tie", () => {
    expect(scoreOf(reducer(playing("OO.XX...."), { type: "play", at: 2 }))).toEqual({ O: 1, X: 0, tie: 0 });
    expect(scoreOf(reducer(playing("OXOOXXXO."), { type: "play", at: 8 }))).toEqual({ O: 0, X: 0, tie: 1 });
  });

  it("counts a game against the opponent it was played against, and no other", () => {
    const next = reducer(playing("OO.XX....", { opponent: "easy" }), { type: "play", at: 2 });
    expect(next.scores.easy).toEqual({ O: 1, X: 0, tie: 0 });
    expect(next.scores.friend).toEqual(ZERO);
    expect(next.scores.unbeatable).toEqual(ZERO);
  });

  it("starts a new board for a new opponent, and shows that opponent's own score", () => {
    const s = playing("OX.......", { scores: { ...FRESH.scores, friend: { O: 2, X: 1, tie: 0 } } });
    const next = reducer(s, { type: "opponent", opponent: "easy" });
    expect(next.board).toEqual(EMPTY);
    expect(next.opponent).toBe("easy");
    expect(scoreOf(next)).toEqual(ZERO);
    expect(next.scores.friend).toEqual({ O: 2, X: 1, tie: 0 });
    expect(next.started).toBe(true);
  });

  it("changes nothing for the same opponent", () => {
    const s = playing("OX.......");
    expect(reducer(s, { type: "opponent", opponent: "friend" })).toBe(s);
  });

  it("clears the current opponent's score, and keeps the board and the others", () => {
    const scores = { friend: { O: 2, X: 1, tie: 3 }, easy: { O: 1, X: 0, tie: 0 }, unbeatable: ZERO };
    const s = playing("OX.......", { scores });
    const next = reducer(s, { type: "clear" });
    expect(next.scores).toEqual({ ...scores, friend: ZERO });
    expect(next.board).toEqual(s.board);
  });
});

describe("easyMove", () => {
  const first = () => 0;

  it("wins when it can, before blocking", () => {
    expect(easyMove(board("XX.OO.O.."), first)).toBe(2);
  });

  it("blocks when O threatens", () => {
    expect(easyMove(board("X..OO...."), first)).toBe(5);
  });

  it("takes the centre when it's free and nothing's at stake", () => {
    expect(easyMove(board("O........"), first)).toBe(4);
  });
});

describe("perfectMove", () => {
  it("takes a win that's there", () => {
    expect(perfectMove(board("XX.OO.O.."))).toBe(2);
  });

  it("unbeatable never loses", () => {
    let games = 0;
    const explore = (b: Cell[]) => {
      const end = outcome(b);
      if (end) {
        games++;
        expect(end.winner).not.toBe("O");
        return;
      }
      if (turnOf(b) === "O") {
        b.forEach((c, i) => {
          if (!c) explore(b.map((x, j) => (j === i ? "O" : x)));
        });
      } else {
        const at = perfectMove(b);
        expect(b[at]).toBeNull();
        explore(b.map((x, j) => (j === at ? "X" : x)));
      }
    };
    explore(EMPTY);
    expect(games).toBeGreaterThan(100);
  });
});

describe("load and save", () => {
  it.each([
    null,
    "not json",
    "[]",
    '{"scores":[]}',
    '{"scores":{"friend":{"O":-1,"X":"2"}}}',
    '{"scores":{"easy":{"O":1.5}}}',
    '{"opponent":"god"}',
    '{"score":{"O":3}}',
  ])("starts fresh from %s", (raw) => {
    expect(load(raw)).toEqual(FRESH);
  });

  it("keeps every opponent's score and the opponent, and nothing else", () => {
    const scores = { friend: { O: 3, X: 1, tie: 2 }, easy: { O: 4, X: 0, tie: 1 }, unbeatable: { O: 0, X: 2, tie: 5 } };
    const s = playing("OX.......", { scores, opponent: "unbeatable" });
    expect(JSON.parse(save(s))).toEqual({ scores, opponent: "unbeatable" });
    expect(load(save(s))).toEqual({ ...FRESH, scores, opponent: "unbeatable" });
  });
});
