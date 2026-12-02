import { useEffect, useState, useSyncExternalStore } from "react";
import QRCode from "react-qr-code";
import {
  gameReducer,
  initialState,
  type GameState,
  type GameAction,
} from "@my-game/shared";
import {
  RelayDisplayHost,
  RelayError,
  type RelayDisplayStatus,
} from "@couch-kit/display";

const RELAY_URL =
  import.meta.env.VITE_RELAY_URL ??
  "wss://couch-kit-relay.faluciano.workers.dev";

// Base URL of the deployed controller. The join link appends `?room=CODE`.
const CONTROLLER_URL = import.meta.env.VITE_CONTROLLER_URL ?? "";

/**
 * A closed room cannot be reopened: phones need a new code. Each "new room"
 * mounts a fresh `Display`, which owns a fresh `RelayDisplayHost`.
 */
export default function App() {
  const [session, setSession] = useState(0);
  return <Display key={session} onNewRoom={() => setSession((n) => n + 1)} />;
}

function describeError(error: Error): string {
  if (error instanceof RelayError) {
    switch (error.code) {
      case "SERVER_BUSY":
        return "The game server is busy. Try again in a moment.";
      case "RATE_LIMITED":
        return "Too many messages were sent, so the game server closed the room.";
      default:
        return error.message;
    }
  }
  return error.message || "The connection to the game server was lost.";
}

function Display({ onNewRoom }: { readonly onNewRoom: () => void }) {
  // The relay assigns the code — it is the only party that can tell whether a
  // code is already taken — so it arrives a round trip after connecting.
  const [roomId, setRoomId] = useState<string | null>(null);
  const [status, setStatus] = useState<RelayDisplayStatus>("connecting");
  const [lastError, setLastError] = useState<string | null>(null);
  const [display] = useState(
    () =>
      new RelayDisplayHost<GameState, GameAction>({
        url: RELAY_URL,
        onRoomCode: setRoomId,
        onStatusChange: setStatus,
        onError: (error) => {
          console.error("[Buzz] display error:", error);
          setLastError(describeError(error));
        },
        reducer: gameReducer,
        initialState,
      }),
  );

  useEffect(() => () => display.stop(), [display]);

  const state = useSyncExternalStore(display.subscribe, display.getState);
  const players = Object.values(state.players).filter((p) => p.connected);
  const joinUrl =
    CONTROLLER_URL && roomId
      ? `${CONTROLLER_URL}${CONTROLLER_URL.includes("?") ? "&" : "?"}room=${roomId}`
      : null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        backgroundColor: "#0f172a",
        color: "white",
        fontFamily: "system-ui, sans-serif",
        gap: "1.5rem",
        padding: "2rem",
        boxSizing: "border-box",
      }}
    >
      <h1 style={{ margin: 0, fontSize: "3rem" }}>Buzz</h1>

      {status === "reconnecting" && (
        <div role="status" style={{ color: "#fbbf24", fontSize: "1.1rem" }}>
          Connection lost — reconnecting… Players stay in the game.
        </div>
      )}

      {status === "closed" ? (
        <div role="alert" style={{ textAlign: "center", maxWidth: "32rem" }}>
          <div
            style={{
              fontSize: "1.75rem",
              fontWeight: 700,
              marginBottom: "0.5rem",
            }}
          >
            {roomId ? "This room has closed" : "Couldn't reach the game server"}
          </div>
          {lastError && (
            <div style={{ opacity: 0.7, marginBottom: "1rem" }}>
              {lastError}
            </div>
          )}
          <button
            onClick={onNewRoom}
            style={{
              fontSize: "1.25rem",
              fontWeight: 700,
              padding: "0.75rem 1.5rem",
              borderRadius: "0.75rem",
              border: "none",
              backgroundColor: "#38bdf8",
              color: "#0f172a",
              cursor: "pointer",
            }}
          >
            {roomId ? "Start a new room" : "Try again"}
          </button>
        </div>
      ) : (
        <div style={{ textAlign: "center" }}>
          {joinUrl && (
            <div
              style={{
                fontSize: "1rem",
                opacity: 0.7,
                marginBottom: "0.75rem",
              }}
            >
              Scan to join
            </div>
          )}
          {joinUrl && (
            <div
              style={{
                display: "inline-block",
                padding: "1rem",
                backgroundColor: "white",
                borderRadius: "0.75rem",
                marginBottom: "1.25rem",
              }}
            >
              <QRCode value={joinUrl} size={200} />
            </div>
          )}
          <div style={{ fontSize: "1rem", opacity: 0.7 }}>
            {!roomId
              ? "Getting a room code…"
              : joinUrl
                ? "or enter room code"
                : "Join with room code"}
          </div>
          <div
            style={{
              fontSize: "5rem",
              fontWeight: 800,
              letterSpacing: "0.5rem",
            }}
          >
            {roomId ?? "······"}
          </div>
          {joinUrl ? (
            <a href={joinUrl} style={{ color: "#38bdf8", fontSize: "0.9rem" }}>
              {joinUrl}
            </a>
          ) : (
            <div style={{ fontSize: "0.85rem", opacity: 0.6 }}>
              Open the controller with <code>?room={roomId ?? "CODE"}</code>
            </div>
          )}
        </div>
      )}

      <div style={{ fontSize: "2.5rem", fontWeight: 700 }}>
        Score: {state.score}
      </div>

      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: "1rem", opacity: 0.7, marginBottom: "0.5rem" }}>
          Players ({players.length})
        </div>
        <div
          style={{
            display: "flex",
            gap: "0.75rem",
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          {players.length === 0 ? (
            <span style={{ opacity: 0.5 }}>Waiting for players…</span>
          ) : (
            players.map((p) => (
              <span
                key={p.id}
                style={{
                  padding: "0.4rem 0.8rem",
                  borderRadius: "999px",
                  backgroundColor: "#1e293b",
                }}
              >
                {p.avatar ?? "🙂"} {p.name}
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
