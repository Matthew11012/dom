/** GitHub's private address for Matthew's account, so commits count as his without showing his email. */
const AUTHOR = {
  name: "Matthew Rizky Hartadi",
  email: "85434657+Matthew11012@users.noreply.github.com",
};
const REPO = "https://api.github.com/repos/Matthew11012/dom";
const COMMITS = `${REPO}/git/commits`;

/** Names Matthew as author on a request that creates a commit in Dom's repo. Leaves others alone. */
export function withAuthor(url: unknown, init: RequestInit | undefined): RequestInit | undefined {
  if (url !== COMMITS || init?.method !== "POST" || typeof init.body !== "string") return init;
  return { ...init, body: JSON.stringify({ ...JSON.parse(init.body), author: AUTHOR }) };
}

/**
 * eve names every commit "eve self-modification proposal", and only sends the real title when it
 * opens the pull request. So just before that, this swaps the branch's one commit for a copy named
 * after the pull request. If it fails, the pull request still opens with eve's commit.
 */
export async function nameCommit(send: typeof fetch, url: unknown, init: RequestInit | undefined): Promise<void> {
  if (url !== `${REPO}/pulls` || init?.method !== "POST" || typeof init.body !== "string") return;
  const github = async (path: string, method = "GET", body?: object) => {
    const request = { method, headers: init.headers, signal: AbortSignal.timeout(30_000) };
    const response = await send(`${REPO}${path}`, body ? { ...request, body: JSON.stringify(body) } : request);
    if (!response.ok) throw new Error(`GitHub ${method} ${path} failed with HTTP ${response.status}.`);
    return response.json();
  };
  try {
    const { title, head } = JSON.parse(init.body);
    if (!head.startsWith("eve-self-modification/")) return;
    const ref = await github(`/git/ref/heads/${head}`);
    const commit = await github(`/git/commits/${ref.object.sha}`);
    if (commit.message === title) return;
    const renamed = await github("/git/commits", "POST", {
      message: title,
      tree: commit.tree.sha,
      parents: commit.parents.map((parent: { sha: string }) => parent.sha),
      author: AUTHOR,
    });
    await github(`/git/refs/heads/${head}`, "PATCH", { sha: renamed.sha, force: true });
  } catch (error) {
    console.warn("builder: kept eve's commit message", error);
  }
}

/** Drops the draft notice and file list that eve adds below the description. GitHub shows both itself. */
export function withoutFooter(url: unknown, init: RequestInit | undefined): RequestInit | undefined {
  if (url !== `${REPO}/pulls` || init?.method !== "POST" || typeof init.body !== "string") return init;
  const pull = JSON.parse(init.body);
  const footer = String(pull.body).lastIndexOf("\n\n---\n\nThis is a draft proposal.");
  return footer < 0 ? init : { ...init, body: JSON.stringify({ ...pull, body: pull.body.slice(0, footer) }) };
}

let installed = false;

/**
 * eve 1.21.0 has no setting for the author or message of the builder's commits, or for the footer on
 * its pull requests, so this changes them as eve talks to GitHub. If eve changes those requests,
 * they go back to its defaults.
 */
export function creditMatthew(): void {
  if (installed) return;
  installed = true;
  const send = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    await nameCommit(send, input, init);
    return send(input, withoutFooter(input, withAuthor(input, init)));
  };
}
