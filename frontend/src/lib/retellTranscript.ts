export type BridgeTranscriptItem = {
  id: string;
  sender: "ai" | "candidate";
  text: string;
  timestamp: string;
  isQuestion?: boolean;
  time_sec?: number;
};

export type RetellTranscriptTurn = {
  id?: string;
  role?: string;
  content?: string;
  time_sec?: number;
};

export function mergeRetellTranscriptTurns(
  existing: BridgeTranscriptItem[],
  updates: RetellTranscriptTurn[]
): BridgeTranscriptItem[] {
  const turns = new Map(existing.map((turn) => [turn.id, turn]));

  updates.forEach((turn, index) => {
    const role = (turn.role || "").toLowerCase();
    const text = (turn.content || "").trim();
    if (!text || (role !== "agent" && role !== "user")) return;

    const sender: BridgeTranscriptItem["sender"] = role === "agent" ? "ai" : "candidate";
    const timeSec = typeof turn.time_sec === "number" ? turn.time_sec : index;
    const mins = Math.floor(timeSec / 60);
    const rem = Math.floor(timeSec % 60);
    const id = turn.id || `retell-live-${sender}-${timeSec}-${index + 1}`;

    turns.set(id, {
      id,
      sender,
      text,
      timestamp: `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`,
      isQuestion: sender === "ai",
      time_sec: timeSec,
    });
  });

  return Array.from(turns.values()).sort(
    (left, right) => (left.time_sec ?? 0) - (right.time_sec ?? 0)
  );
}
