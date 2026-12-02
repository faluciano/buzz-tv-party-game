import { useMemo, useState } from "react";
import {
  useGameClient,
  createAutoTransport,
  useRelayRoom,
  useDebugPanel,
  describeRelayError,
  type AutoTransport,
} from "@couch-kit/client";
import { DebugOverlay } from "@couch-kit/devtools";
import { gameReducer, initialState } from "@my-game/shared";
import { JoinScreen } from "./JoinScreen";

// Relay endpoint for cross-network play, from build config only. A relay named
// in the page URL would be one anyone can name, and the phone would send its
// session to it.
const RELAY_URL =
  (import.meta.env.VITE_RELAY_URL as string | undefined) ??
  "wss://couch-kit-relay.faluciano.workers.dev";

// TV WebSocket for dev mode, when Vite on a laptop serves the controller to
// phones and the TV runs the game: e.g. `ws://192.168.1.20:8082`. Unset, a page
// served by the TV itself finds the TV's socket on its own.
const HOST_WS_URL = import.meta.env.VITE_HOST_WS_URL as string | undefined;

// Verbose logs and the debug overlay: on in dev, or with `?debug` on the page.
const DEBUG =
  import.meta.env.DEV ||
  (typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("debug"));

/**
 * One controller for both ways to play:
 *
 * - **LAN (Android TV):** the TV serves this page over `http://<lan-ip>:8080`,
 *   so there is no room code and the controller talks to the TV's WebSocket.
 * - **Relay (browser display):** a room code — `?room=CODE` from the display's
 *   QR, or typed on the join screen — selects the relay.
 *
 * Anything else (the hosted controller opened without a code) shows the join
 * screen instead of trying a LAN socket that cannot exist and would only hang.
 */
export default function App() {
  const { roomId, setRoomId } = useRelayRoom();
  // Bumped on every join so that submitting the *same* code again (after a
  // "room isn't open" error, say) still starts a fresh connection.
  const [attempt, setAttempt] = useState(0);

  const transport = useMemo(
    () =>
      createAutoTransport({
        relayUrl: RELAY_URL,
        roomId: roomId ?? null,
        url: HOST_WS_URL,
      }),
    [roomId],
  );

  const join = (code: string) => {
    setRoomId(code);
    setAttempt((n) => n + 1);
  };

  if (transport.kind === "none") return <JoinScreen onJoin={join} />;

  return (
    <Controller
      key={`${transport.connectionKey}#${attempt}`}
      transport={transport}
      onJoin={join}
    />
  );
}

const STATUS_TEXT = {
  connecting: "Connecting…",
  connected: "Connected",
  disconnected: "Disconnected",
  error: "Connection problem — retrying…",
} as const;

function Controller({
  transport,
  onJoin,
}: {
  readonly transport: Exclude<AutoTransport, { kind: "none" }>;
  readonly onJoin: (code: string) => void;
}) {
  const client = useGameClient({
    reducer: gameReducer,
    initialState,
    debug: DEBUG,
    createTransport: transport.createTransport,
    connectionKey: transport.connectionKey,
  });
  const { state, sendAction, status, disconnectReason, reconnect } = client;
  const debugData = useDebugPanel({ ...client, enabled: DEBUG });

  // A terminal relay failure (wrong or expired code, full room, the display
  // closed) is worth explaining; an ordinary drop is retried and needs no screen.
  const joinError =
    transport.kind === "relay" ? describeRelayError(disconnectReason) : null;
  if (joinError && transport.kind === "relay") {
    return (
      <JoinScreen
        onJoin={onJoin}
        error={joinError}
        initialCode={transport.roomId}
      />
    );
  }

  // On LAN, a full game (`ROOM_FULL`) is a final close from the TV host;
  // explain why instead of showing a generic "Disconnected".
  const lanError =
    transport.kind === "lan" && disconnectReason === "ROOM_FULL"
      ? "This game is full."
      : null;

  const connected = status === "connected";
  const where =
    transport.kind === "relay" ? `Room ${transport.roomId}` : "Local";

  const handleBuzz = () => {
    const action = { type: "BUZZ" } as const;
    if (sendAction(action)) debugData.logAction(action);
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100dvh",
        backgroundColor: "#1a1a1a",
        color: "white",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <h1 style={{ marginBottom: "2rem" }}>Buzz Controller</h1>

      <button
        onClick={handleBuzz}
        disabled={!connected}
        aria-label="Buzz"
        style={{
          width: "200px",
          height: "200px",
          borderRadius: "50%",
          border: "none",
          backgroundColor: "#ef4444",
          color: "white",
          fontSize: "2rem",
          fontWeight: "bold",
          cursor: connected ? "pointer" : "not-allowed",
          opacity: connected ? 1 : 0.4,
          boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.5)",
          transition: "transform 0.1s, opacity 0.2s",
          touchAction: "manipulation",
        }}
        onPointerDown={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
        onPointerUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
        onPointerLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
      >
        PRESS ME
      </button>

      <div style={{ marginTop: "2rem", fontSize: "1.5rem" }}>
        Current Score: {state.score}
      </div>

      <div
        role={lanError ? "alert" : "status"}
        style={{
          marginTop: "1rem",
          fontSize: "0.875rem",
          color: connected ? "#4ade80" : "#ef4444",
        }}
      >
        {lanError ?? `${where}: ${STATUS_TEXT[status]}`}
      </div>

      {status === "disconnected" && (
        <button
          onClick={reconnect}
          style={{
            marginTop: "1rem",
            padding: "0.5rem 1.25rem",
            fontSize: "1rem",
            borderRadius: "0.5rem",
            border: "1px solid #4b5563",
            backgroundColor: "transparent",
            color: "white",
            cursor: "pointer",
          }}
        >
          {lanError ? "Try again" : "Reconnect"}
        </button>
      )}

      {DEBUG && <DebugOverlay data={debugData} defaultCollapsed />}
    </div>
  );
}
