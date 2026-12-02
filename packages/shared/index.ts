import type { IGameState } from "@couch-kit/core";

export interface GameState extends IGameState {
  score: number;
}

/**
 * Actions players (and the host screen) can send.
 *
 * Player bookkeeping is not here on purpose: couch-kit wraps this reducer with
 * `createGameReducer`, which handles joins, leaves, reconnects and removals
 * through its own internal actions. Anything listed in this union is an action
 * a phone may send, so a `PLAYER_JOINED` here would let any player add fake
 * players.
 */
export type GameAction = { type: "BUZZ" } | { type: "RESET" };

export const initialState: GameState = {
  status: "lobby",
  players: {},
  score: 0,
};

export const gameReducer = (
  state: GameState,
  action: GameAction,
): GameState => {
  switch (action.type) {
    case "BUZZ":
      return { ...state, score: state.score + 1 };
    case "RESET":
      return state.score === 0 ? state : { ...state, score: 0 };
    default:
      return state;
  }
};
