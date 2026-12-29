import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Researches a question across several web sources and returns a short comparison with source links. Use it to compare options or prices, to find a few places or products that fit, or when Matthew asks for research. Not for a quick fact or a link he sent. Takes a minute or more. It has no access to his email, training data or files.",
  model: "zai/glm-5.3-flash",
  reasoning: "medium",
  // The same zero-retention providers as Dom's own model. See ../../agent.ts.
  modelOptions: {
    providerOptions: {
      gateway: { only: ["baseten", "digitalocean", "fireworks", "modal", "togetherai"] },
    },
  },
  // It reads untrusted pages, so it gets search and page reading and nothing else.
  defaultTools: false,
});
