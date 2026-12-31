import { defineAgent } from "eve";
import { codeChangeApproval } from "#lib/builder.js";
import { fetchNeedsApproval } from "#lib/web-access.js";

export default defineAgent({
  model: "zai/glm-5.3-flash",
  reasoning: "medium",
  approval: ({ toolName, toolInput, session }) =>
    toolName === "web_fetch" && fetchNeedsApproval(toolInput?.url)
      ? "user-approval"
      : codeChangeApproval(toolName, toolInput, !!session.schedule),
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
