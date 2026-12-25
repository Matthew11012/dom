import { defineAgent } from "eve";
import { readEmail } from "#lib/taint.js";

export default defineAgent({
  model: "zai/glm-5.3-flash",
  reasoning: "medium",
  // A fetched URL can carry private data out, so after reading email Matthew approves each one.
  approval: ({ toolName }) =>
    toolName === "web_fetch" && readEmail.get() ? "user-approval" : undefined,
  // No copies of Dom: a copy starts with empty state, which would skip the approval above.
  tool: false,
  modelOptions: {
    providerOptions: {
      gateway: {
        // Email answers pass through this model too. The AI Gateway catalog lists these providers
        // as zero retention and no training. Enforced `zeroDataRetention` needs purchased credits
        // on the Hobby plan, and without them every reply would fail.
        only: ["baseten", "digitalocean", "fireworks", "modal", "togetherai"],
      },
    },
  },
});
