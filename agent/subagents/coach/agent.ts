import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Matthew's triathlon coach. Reads his Garmin activities and recovery data (sleep, HRV, resting heart rate, Body Battery) and gives training advice. Ask it about completed sessions, weekly load, a debrief of a session, readiness to train, or how to adapt training. Include everything relevant he said, such as symptoms, how a session felt, and his plans. Read-only: it can't store a plan or send workouts to his watch.",
  model: "zai/glm-5.3-flash",
  reasoning: "medium",
  // Health data reaches only providers that keep nothing. Without a match the call fails.
  modelOptions: { providerOptions: { gateway: { zeroDataRetention: true } } },
  // No shell, files or web: it only needs its own tools.
  defaultTools: false,
});
