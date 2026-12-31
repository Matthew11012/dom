import { getToken } from "@vercel/connect";
import selfModification from "eve/extensions/self-modification/remote";
import { creditMatthew } from "#lib/commit-author.js";
import { isOwner } from "#lib/owner.js";

/**
 * Lets Dom propose changes to its own code as draft pull requests. It can't merge or deploy.
 * Approvals are in ../agent.ts, and the text Matthew approves is sent by ../channels/photon.ts.
 */
export default selfModification({
  source: { git: { repository: "github.com/Matthew11012/dom", directory: "." } },
  target: { branch: "main" },
  // Only Matthew's iMessage chat.
  authorize: ({ channel, principal }) =>
    channel.kind === "channel:photon" && isOwner(principal?.subject ?? ""),
  credentials: {
    // Dom's own GitHub App, not Matthew's token, so the rule on main applies to it.
    resolve: ({ capability, repository }) => {
      // eve asks for this token just before it makes the commit.
      if (capability === "publish") creditMatthew();
      return getToken("github/matthew11012-dom-builder", {
        subject: { type: "app" },
        authorizationDetails: [
          {
            type: "github_app_installation",
            org: repository.owner,
            repositories: [repository.repo],
            permissions:
              capability === "publish"
                ? ["contents:write", "pull_requests:write"]
                : ["contents:read"],
          },
        ],
      });
    },
  },
  // Coding needs a stronger model than Dom's chat. It sees this public repo and the request only.
  model: "anthropic/claude-sonnet-5.6",
  reasoning: "medium",
});
