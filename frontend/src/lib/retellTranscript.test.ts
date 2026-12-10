import { describe, expect, it } from "vitest";
import { mergeRetellTranscriptTurns } from "./retellTranscript";

describe("mergeRetellTranscriptTurns", () => {
  it("adds transcript deltas and replaces growing partial turns by stable ID", () => {
    const first = mergeRetellTranscriptTurns([], [
      { id: "agent_1", role: "agent", content: "Can you", time_sec: 1 },
    ]);

    const updated = mergeRetellTranscriptTurns(first, [
      { id: "agent_1", role: "agent", content: "Can you introduce yourself?", time_sec: 1 },
    ]);
    const complete = mergeRetellTranscriptTurns(updated, [
      { id: "user_1", role: "user", content: "I am a developer.", time_sec: 4 },
    ]);

    expect(complete).toHaveLength(2);
    expect(complete.map(({ id, text }) => ({ id, text }))).toEqual([
      { id: "agent_1", text: "Can you introduce yourself?" },
      { id: "user_1", text: "I am a developer." },
    ]);
  });
});
