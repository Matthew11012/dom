/** GitHub's private address for Matthew's account, so commits count as his without showing his email. */
const AUTHOR = {
  name: "Matthew Rizky Hartadi",
  email: "85434657+Matthew11012@users.noreply.github.com",
};
const COMMITS = "https://api.github.com/repos/Matthew11012/dom/git/commits";

/** Names Matthew as author on a request that creates a commit in Dom's repo. Leaves others alone. */
export function withAuthor(url: unknown, init: RequestInit | undefined): RequestInit | undefined {
  if (url !== COMMITS || init?.method !== "POST" || typeof init.body !== "string") return init;
  return { ...init, body: JSON.stringify({ ...JSON.parse(init.body), author: AUTHOR }) };
}

let installed = false;

/**
 * eve 1.21.0 has no setting for the author of the builder's commits, so this adds it as eve sends
 * them. If eve changes how it makes commits, they go back to showing Dom's GitHub App.
 */
export function creditMatthew(): void {
  if (installed) return;
  installed = true;
  const send = globalThis.fetch;
  globalThis.fetch = (input, init) => send(input, withAuthor(input, init));
}
