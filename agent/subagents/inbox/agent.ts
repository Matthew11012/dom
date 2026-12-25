import { defineAgent } from "eve";

export default defineAgent({
  description: "Reads Matthew's Gmail and answers one question about it.",
  model: "zai/glm-5.3-flash",
  reasoning: "low",
  // Email reaches only providers that keep nothing. Without a match the call fails, so nothing leaks.
  modelOptions: { providerOptions: { gateway: { zeroDataRetention: true } } },
  // Only the ask_inbox tool can call it, and it gets no shell, files or web.
  tool: false,
  defaultTools: false,
});
