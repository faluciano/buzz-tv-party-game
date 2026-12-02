import { describe, expect, test } from "bun:test";
import { createGameReducer, InternalActionTypes } from "@couch-kit/core";
import { gameReducer, initialState, type GameAction } from "../index";

describe("gameReducer", () => {
  test("BUZZ adds one to the score", () => {
    const next = gameReducer(initialState, { type: "BUZZ" });
    expect(next.score).toBe(1);
    expect(gameReducer(next, { type: "BUZZ" }).score).toBe(2);
  });

  test("RESET returns the score to zero", () => {
    const buzzed = gameReducer(initialState, { type: "BUZZ" });
    expect(gameReducer(buzzed, { type: "RESET" }).score).toBe(0);
  });

  test("RESET at zero keeps the same state, so the host broadcasts nothing", () => {
    expect(gameReducer(initialState, { type: "RESET" })).toBe(initialState);
  });

  test("unknown actions leave state untouched", () => {
    const bogus = { type: "NOPE" } as unknown as GameAction;
    expect(gameReducer(initialState, bogus)).toBe(initialState);
  });

  test("does not mutate the previous state", () => {
    const before = structuredClone(initialState);
    gameReducer(initialState, { type: "BUZZ" });
    expect(initialState).toEqual(before);
  });
});

describe("wrapped by createGameReducer (as the host runs it)", () => {
  const reducer = createGameReducer(gameReducer);

  test("tracks players through couch-kit's internal actions", () => {
    let state = reducer(initialState, {
      type: InternalActionTypes.PLAYER_JOINED,
      payload: { id: "p1", name: "Ada", avatar: "🐝" },
    });
    expect(state.players.p1).toMatchObject({ name: "Ada", connected: true });

    state = reducer(state, {
      type: InternalActionTypes.PLAYER_LEFT,
      payload: { playerId: "p1" },
    });
    expect(state.players.p1?.connected).toBe(false);
  });

  test("a player-sent PLAYER_JOINED cannot add players", () => {
    const forged = {
      type: "PLAYER_JOINED",
      payload: { id: "ghost", name: "Ghost" },
    } as unknown as GameAction;
    expect(reducer(initialState, forged).players).toEqual({});
  });

  test("game actions pass through and keep players", () => {
    const joined = reducer(initialState, {
      type: InternalActionTypes.PLAYER_JOINED,
      payload: { id: "p1", name: "Ada" },
    });
    const buzzed = reducer(joined, { type: "BUZZ" });
    expect(buzzed.score).toBe(1);
    expect(buzzed.players.p1).toBeDefined();
  });
});
