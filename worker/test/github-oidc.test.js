// The owner's routes by GitHub Actions OIDC, with no stored token (docs/research/SECRETS-PLAN.md; owner 2026-11-22:
// "I do not want to set or keep track of keys and passwords for this repo."). A token must be GitHub's, for this
// Worker's origin, from this repository on main, from exactly the one workflow the route names, on its events.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { call, githubClaims, githubToken, installProviderKeys, keys, mint, signIn } from "./helpers.js";

const GITHUB_JWKS = "https://token.actions.githubusercontent.com/.well-known/jwks";
let spy;
beforeEach(() => {
  spy = installProviderKeys();
});
afterEach(() => vi.restoreAllMocks());

const operator = async (token, extra = {}) => (await call("GET", "/v1/operator/classes?reference=no-such-school", { token, ...extra })).status;
const takedown = async (token, extra = {}) => (await call("GET", "/v1/takedown/cases", { token, ...extra })).status;
const count = async (token, extra = {}) => (await call("GET", "/v1/operator/reports/count", { token, ...extra })).status;
const nowS = () => Math.floor(Date.now() / 1000);

describe("GitHub OIDC on the operator route", () => {
  it("operator.yml's token, dispatched on main, is let in", async () => {
    expect(await operator(await githubToken("operator.yml"))).toBe(200);
  });

  const refused = {
    "another repository": { repository: "someone/Ear-Drama" },
    "a recreated namesake (another repository id)": { repository_id: "999" },
    "another branch": { ref: "refs/heads/feature", job_workflow_ref: "bhwilkoff/Ear-Drama/.github/workflows/operator.yml@refs/heads/feature" },
    "the workflow file at another ref": { job_workflow_ref: "bhwilkoff/Ear-Drama/.github/workflows/operator.yml@refs/heads/feature" },
    "another workflow": { job_workflow_ref: "bhwilkoff/Ear-Drama/.github/workflows/pulse.yml@refs/heads/main" },
    "another repository's reusable workflow": { job_workflow_ref: "someone/tools/.github/workflows/operator.yml@refs/heads/main" },
    "a push event": { event_name: "push" },
    "a scheduled run (the operator is dispatched by a person)": { event_name: "schedule" },
    "another audience": { aud: "https://eardrama-api.example.workers.dev" },
    "another issuer": { iss: "https://token.actions.example.com" },
    "an expired token": { iat: nowS() - 3600, exp: nowS() - 600 },
  };
  for (const [name, over] of Object.entries(refused)) {
    it(`refuses ${name}`, async () => {
      expect(await operator(await githubToken("operator.yml", over))).toBe(403);
    });
  }

  it("refuses a token signed by any key GitHub did not publish, even with GitHub's key id", async () => {
    expect(await operator(await mint(githubClaims("operator.yml"), { key: keys.forger, header: { kid: "github-test-1" } }))).toBe(403);
  });

  it("fetches GitHub's published keys once and caches them", async () => {
    expect(await operator(await githubToken("operator.yml"))).toBe(200);
    expect(await operator(await githubToken("operator.yml"))).toBe(200);
    expect(spy.mock.calls.filter(([u]) => String(u) === GITHUB_JWKS).length).toBe(1);
  });
});

describe("GitHub OIDC on the take-down check's routes", () => {
  it("takedown-check.yml's scheduled and dispatched runs are let in", async () => {
    expect(await takedown(await githubToken("takedown-check.yml", { event_name: "schedule" }))).toBe(200);
    expect(await takedown(await githubToken("takedown-check.yml", { event_name: "workflow_dispatch" }))).toBe(200);
  });

  it("refuses another event or workflow", async () => {
    expect(await takedown(await githubToken("takedown-check.yml", { event_name: "push" }))).toBe(403);
    expect(await takedown(await githubToken("operator.yml"))).toBe(403);
  });

  it("an old stored TAKEDOWN_TOKEN is no longer a key", async () => {
    const old = "an-old-takedown-token-value";
    expect(await takedown(old, { envOverride: { TAKEDOWN_TOKEN: old } })).toBe(403);
    expect(await operator(old, { envOverride: { OPERATOR_TOKEN: old } })).toBe(403);
  });
});

describe("GitHub OIDC on the reports count (Decision 088.6)", () => {
  it("reports.yml's scheduled and dispatched runs on main are let in", async () => {
    expect(await count(await githubToken("reports.yml", { event_name: "schedule" }))).toBe(200);
    expect(await count(await githubToken("reports.yml", { event_name: "workflow_dispatch" }))).toBe(200);
  });

  it("refuses another workflow or event", async () => {
    expect(await count(await githubToken("operator.yml"))).toBe(403);
    expect(await count(await githubToken("reports.yml", { event_name: "push" }))).toBe(403);
    const elsewhere = "bhwilkoff/Ear-Drama/.github/workflows/reports.yml@refs/heads/feature";
    expect(await count(await githubToken("reports.yml", { event_name: "schedule", job_workflow_ref: elsewhere }))).toBe(403);
  });

  it("refuses no token, and a signed-in person's", async () => {
    expect(await count(undefined)).toBe(403);
    expect(await count((await signIn("reports-count")).access_token)).toBe(403);
  });

  it("its token opens nothing else of the owner's", async () => {
    const token = await githubToken("reports.yml");
    expect(await operator(token)).toBe(403);
    expect(await takedown(token)).toBe(403);
    expect((await call("DELETE", "/v1/operator/classes/any", { token })).status).toBe(403);
  });
});

describe("the bench's test keys (the only test seam)", () => {
  const bench = { LOCAL_TEST_JWKS: JSON.stringify({ keys: [keys.forger.publicJwk] }) };
  const benchToken = (aud) => mint(githubClaims("operator.yml", { aud }), { key: keys.forger });

  it("on this machine, a token signed by the bench's key is let in, and GitHub is never asked", async () => {
    vi.restoreAllMocks();
    const none = vi.spyOn(globalThis, "fetch").mockImplementation(async (u) => { throw new Error(`fetched ${u}`); });
    const base = "http://127.0.0.1:8787";
    expect(await operator(await benchToken(base), { envOverride: bench, base })).toBe(200);
    expect(none).not.toHaveBeenCalled();
  });
});
