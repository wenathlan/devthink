/** Proposes current stable runtimes from official registries without silently crossing a major compatibility boundary. */
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { familylanes } from "./familylanes.ts";
import { releasepublishpat } from "./release.ts";

const repoRoot = resolve(process.cwd(), "..");
const mode = process.argv[2] ?? "check";
if (!new Set(["check", "sync"]).has(mode)) throw new Error("Use check or sync.");
const allowmajors = process.argv.includes("--allow-majors");
const packagejson = JSON.parse(await readFile("package.json", "utf8"));
/* the manifestemplate law seats the engines in the root manifest alone: the
   floors the ladder reads answer one hop up, the root envelope the law owns,
   and the manager seat answers the root pnpm floor the engines carry. */
const rootmanifest = JSON.parse(await readFile(join(repoRoot, "package.json"), "utf8"));
/** One release entry of the nodejs.org distribution index the ladder walks. */
interface noderelease {
  version: string;
  lts?: string;
}
const [npmregistry, pnpmregistry, bunregistry, nodeindex] = await Promise.all([
  fetch("https://registry.npmjs.org/npm/latest").then((response) =>
    response.ok ? response.json() : Promise.reject(new Error(`npm registry returned ${response.status}`)),
  ),
  fetch("https://registry.npmjs.org/pnpm").then((response) =>
    response.ok ? response.json() : Promise.reject(new Error(`npm registry returned ${response.status}`)),
  ),
  fetch("https://registry.npmjs.org/bun/latest").then((response) =>
    response.ok ? response.json() : Promise.reject(new Error(`npm registry returned ${response.status}`)),
  ),
  fetch("https://nodejs.org/dist/index.json").then((response) =>
    response.ok ? response.json() : Promise.reject(new Error(`Node release index returned ${response.status}`)),
  ),
]);
const pnpmversion = pnpmregistry?.["dist-tags"]?.latest;
const npmversion = npmregistry?.version;
const bunversion = bunregistry?.version;
const lateststable = nodeindex.find(
  (release: noderelease) => /^v\d+\.\d+\.\d+$/.test(release.version) && !release.lts?.includes?.("Maintenance"),
);
if (![pnpmversion, npmversion, bunversion].every((version) => /^\d+\.\d+\.\d+$/.test(version ?? "")))
  throw new Error("The npm registry did not provide a stable npm, pnpm or Bun version.");
if (!lateststable) throw new Error("The Node release index did not provide a stable release.");
/* the node baseline follows the container image availability: the official node images publish
   behind the nodejs.org releases, so the ladder walks the stable line back to the newest release
   whose pinned bookworm-slim image exists — the runtime baseline the Dockerfile and the verify
   container gate build on. a hub probe that fails open falls back to the newest stable release. */
const stablecandidates = nodeindex.filter(
  (release: noderelease) => /^v\d+\.\d+\.\d+$/.test(release.version) && !release.lts?.includes?.("Maintenance"),
);
const imageavailable = await (async () => {
  for (const candidate of stablecandidates) {
    const version = candidate.version.slice(1);
    try {
      const response = await fetch(`https://hub.docker.com/v2/repositories/library/node/tags/${version}-bookworm-slim`);
      if (response.ok) return candidate;
    } catch {
      /* the hub probe falls through to the next stable candidate */
    }
  }
  return stablecandidates[0] ?? lateststable;
})();
/* the dependency union law rides the engine floors on the caret forms beside the
   bounded >= shapes and the manager seat on the pnpm rung, so the proposal reads
   the floor of either declaration and the major of either manager seat. */
const floorof = (declaration: unknown): string | undefined =>
  /^>=(\d+)\.\d+\.\d+/.exec(String(declaration ?? ""))?.[1] ??
  /^\^?(\d+)\.\d+\.\d+/.exec(String(declaration ?? "").trim())?.[1];
const declarednode = floorof(rootmanifest.engines?.node);
const declarednpm = floorof(rootmanifest.engines?.npm);
const declaredbun = floorof(rootmanifest.engines?.bun);
/* the merged repository carries the manager the union law pins (packageManager:
   bun@X of the bun era or pnpm@X of the union) while the other lane stays the
   workflow pins: the pnpm baseline reads the workflows, never the root field. */
const declaredrootpm = floorof(rootmanifest.engines?.pnpm);
const pnpmpin =
  /pnpm\/action-setup@.*\s*?\r?\n(?:.*\r?\n){0,3}?.*version: (\d+\.\d+\.\d+)/.exec(
    await readFile(join(repoRoot, ".github/workflows/ci.yml"), "utf8"),
  )?.[1] ?? "11.22.0";
const declaredpnpm = pnpmpin.split(".")[0];
if (!declarednode || !declarednpm || !declaredbun || !declaredrootpm)
  throw new Error("Existing Node, npm, Bun and root package manager declarations must use the expected bounded or caret forms.");
const nodeversion = imageavailable.version.slice(1);
const latestnodemajor = nodeversion.split(".")[0];
const latestnpmmajor = npmversion.split(".")[0];
const latestbunmajor = bunversion.split(".")[0];
const latestpnpmmajor = pnpmversion.split(".")[0];
const nodemajor = allowmajors || latestnodemajor === declarednode ? latestnodemajor : declarednode;
const npmnext =
  allowmajors || latestnpmmajor === declarednpm ? npmversion : (floorof(rootmanifest.engines.npm) as string);
const bunnext =
  allowmajors || latestbunmajor === declaredbun ? bunversion : (floorof(rootmanifest.engines.bun) as string);
const pnpmnext = allowmajors || latestpnpmmajor === declaredpnpm ? pnpmversion : pnpmpin;
const next = {
  ...packagejson,
  engines: {
    ...packagejson.engines,
    node: `>=${allowmajors || latestnodemajor === declarednode ? nodeversion : (floorof(rootmanifest.engines.node) as string)} <${Number(nodemajor) + 1}`,
    npm: `>=${npmnext} <${Number(npmnext.split(".")[0]) + 1}`,
    bun: `>=${bunnext} <${Number(bunnext.split(".")[0]) + 1}`,
  },
  packageManager: packagejson.packageManager?.startsWith("pnpm@")
    ? `pnpm@${pnpmnext}`
    : `bun@${bunnext}`,
};
/* the workflow renders compose per file: one read, every pin replace applied in sequence — a
   second entry for the same file would resurrect the bytes the first entry retired (the duplicate
   render bug the container image gate caught: the pnpm and bun entries re-read the disk state the
   node entry had already retired, so the file kept the stale baseline the render never composed). */
const nodepin = next.engines.node.match(/^>=(\d+\.\d+\.\d+)/)[1];
/* the NODE_IMAGE digest (the 5dbe3ec1 restamp law closed on the arg pin): the
   Dockerfile arg carries the manifest-list digest of the pinned bookworm-slim
   image, so the render restamps the version and the digest together — the
   registry answer the imagedigests module fetches for the literal FROM lines,
   fetched here for the arg pin the containerpack and runtime gates read
   against the .nvmrc baseline. */
const nodedigest = await (async () => {
  const auth = await fetch(
    "https://auth.docker.io/token?service=registry.docker.io&scope=repository:library/node:pull",
  ).then((response) =>
    response.ok
      ? (response.json() as Promise<{ token?: string }>)
      : Promise.reject(new Error("The docker registry auth did not answer.")),
  );
  const response = await fetch(`https://registry-1.docker.io/v2/library/node/manifests/${nodepin}-bookworm-slim`, {
    headers: {
      Authorization: `Bearer ${auth.token}`,
      Accept: "application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.list.v2+json",
    },
  });
  const digest = response.headers.get("docker-content-digest") ?? "";
  if (!/^sha256:[0-9a-f]{64}$/.test(digest))
    throw new Error("The node image registry did not answer a manifest digest for the pinned bookworm-slim tag.");
  return digest;
})();
const pnmpattern = /(pnpm\/action-setup@.*\s*?\r?\n(?:.*\r?\n){0,3}?.*version: )\d+\.\d+\.\d+/;
const bunpattern = /bun-version: \d+\.\d+\.\d+/g;
const workflowpins: [string, [RegExp, string][]][] = [
  /* the consolidation pass: the verify and workflowlint lanes ride the merged
     ci.yml entry below (the pins the retired files carried answer the superset
     the merged file stamps) */
  [
    join(repoRoot, ".github/workflows/ci.yml"),
    [
      [pnmpattern, `$1${pnpmnext}`],
      [/node-version: \d+\.\d+\.\d+/g, `node-version: ${nodepin}`],
      [bunpattern, `bun-version: ${bunnext}`],
    ],
  ],
  /* the consolidation pass: the pages, family-desktop and family-mobile lanes
     ride the merged containers.yml seat (the pnpm+node+bun superset covers
     the pages/family/shed-job pins the three retired files carried) */
  [
    join(repoRoot, ".github/workflows/containers.yml"),
    [
      [pnmpattern, `$1${pnpmnext}`],
      [/node-version: \d+\.\d+\.\d+/g, `node-version: ${nodepin}`],
      [bunpattern, `bun-version: ${bunnext}`],
    ],
  ],
  [
    join(repoRoot, ".github/workflows/security.yml"),
    [
      [pnmpattern, `$1${pnpmnext}`],
      [/node-version: \d+\.\d+\.\d+/g, `node-version: ${nodepin}`],
    ],
  ],
  [join(repoRoot, ".github/workflows/maintenance.yml"), [[bunpattern, `bun-version: ${bunnext}`]]],
  [join(repoRoot, ".github/workflows/release.yml"), [[bunpattern, `bun-version: ${bunnext}`]]],
  /* the 2.0.128 node standardization wave: the family lanes join the pin
     surface — the desktop and mobile lanes of the family carry the same
     node pin every other lane answers (the bun and pnpm pins of those
     lanes stay deliberate: each leg installs against the lockfile its
     package manager generated, so the ladder walks the node pin alone) */
  /* the 2.0.16 grouping pass: every post-release lane (the registry publishes, the platform artifacts and the sums umbrella) rides the merged publish.yml - the pins sync the one file */
  [
    join(repoRoot, ".github/workflows/publish.yml"),
    [
      [pnmpattern, `$1${pnpmnext}`],
      [/node-version: \d+\.\d+\.\d+/g, `node-version: ${nodepin}`],
      [bunpattern, `bun-version: ${bunnext}`],
    ],
  ],
];
/* the manifestemplate law: the application manifests carry no engines and
   no packageManager — the rung stamps the floors in the root manifest
   alone (the render below), so the application manifest render the 2.0.128
   era carried retires. the .nvmrc walks the same node pin beside it. */
const edits = [
  [".nvmrc", `${nodepin}\n`],
  /* the 2.0.128 node standardization wave: the member .nvmrc files carry the
     same pin the os .nvmrc carries, so no application of the repository ever
     answers a node the os retired. The engines walk the family envelopes once
     carried retired with the PR5 engines law (the eleven member manifests own
     no engines block — the root envelope the law owns answers the floors one
     hop up), and the first-node replace the walk rode proved destructive the
     day the vault node faces landed (the exports conditions `"node": "./build/<face>.js"`
     are the first node keys of the member manifests, so the walk rewrote the
     runtime face the nodeface law pins into a version range and reddened the
     gate with its own render). The member manifests stay untouched: the root
     walk below owns the engines floors alone. */
  /* the twelfth-module closure (the 2026-12-01 parity cure): cobaia and
     pulse carry .nvmrc seats the render list never walked — the parity
     gate reddened the day the node floor answered 26.14.0 for ten of the
     family while the two stragglers kept the retired pin. every member
     walks the same pin the os .nvmrc carries. */
  ...["argan", "cadria", "cobaia", "debonair", "stealthhead", "forge", "foundry", "pulse", "vault", "getry", "saddle"].map((app) => [
    join(repoRoot, app, ".nvmrc"),
    `${nodepin}\n`,
  ]),
  [
    join(repoRoot, "package.json"),
    (await readFile(join(repoRoot, "package.json"), "utf8"))
      .replace(/"node": "[^"]+"/, `"node": "${next.engines.node}"`)
      .replace(/"npm": "[^"]+"/, `"npm": "${next.engines.npm}"`)
      .replace(/"bun": "[^"]+"/, `"bun": "${next.engines.bun}"`),
  ],
  /* the 2.0.133 publish regression lane: the saddle engineversions anchor
     (the nodecurrent the dumpstate probe advertises) walked nowhere — the
     rung stamped the pins and the engine kept answering a node the
     repository retired, so the publish gate of the saddle extension went
     red on the strict-equality assertion. the anchor now rides the pin
     lane: every future rung walks it with the .nvmrc, and the test suite
     derives both sides from the pin so drift answers red in the gate,
     never in the publish lane again */
  [
    join(repoRoot, "saddle", "orchestrator.ts"),
    (await readFile(join(repoRoot, "saddle", "orchestrator.ts"), "utf8")).replace(
      /nodecurrent: '\d+(?:\.\d+){0,2}'/,
      `nodecurrent: '${nodepin}'`,
    ),
  ],
  /* the saddle ledger twin: index.ts exports the same engineversions map
     the orchestrator cites (every module reads the one ledger), so the
     nodecurrent anchor walks both carriers — a rung that stamps only one
     leaves the suite's strict-equality assertion red on the twin */
  [
    join(repoRoot, "saddle", "index.ts"),
    (await readFile(join(repoRoot, "saddle", "index.ts"), "utf8")).replace(
      /nodecurrent: '\d+(?:\.\d+){0,2}'/,
      `nodecurrent: '${nodepin}'`,
    ),
  ],
  [
    "Dockerfile",
    (await readFile("Dockerfile", "utf8"))
      .replace(/FROM node:\d+(?:\.\d+){0,2}-bookworm-slim/, `FROM node:${nodepin}-bookworm-slim`)
      /* the merged Dockerfile pins the baseline through the NODE_IMAGE arg the
         stages share — the arg carries the manifest-list digest the 5dbe3ec1
         restamp pinned, so the render walks the version and the digest
         together (the bare-form grammar the render carried was a silent no-op
         the day the digest landed: the pin stayed behind while the .nvmrc
         walked and the containerpack gate reddened on the split) */
      .replace(
        /ARG NODE_IMAGE="node:\d+(?:\.\d+){0,2}-bookworm-slim(?:@sha256:[0-9a-f]{64})?"/,
        `ARG NODE_IMAGE="node:${nodepin}-bookworm-slim@${nodedigest}"`,
      )
      /* the runtime version arg walks with the same pin: the nodefetch stage
         extracts the tarball of the exact baseline the .nvmrc carries, and the
         containerpack and runtime gates read the arg against it — the
         2.0.133 rung exposed the lane was missing (the arg stayed 26.12.0
         while every other pin walked to 26.12.1 and the validation refused
         the rung) */
      .replace(/ARG NODE_RUNTIME_VERSION="\d+(?:\.\d+){0,2}"/, `ARG NODE_RUNTIME_VERSION="${nodepin}"`),
  ],
  ...(await Promise.all(
    workflowpins.map(async ([file, replaces]) => {
      let content = await readFile(file, "utf8");
      for (const [pattern, replacement] of replaces) content = content.replace(pattern, replacement);
      return [file, content];
    }),
  )),
];
let drift = false;
for (const [path, rendered] of edits) {
  const current = await readFile(path, "utf8");
  if (current !== rendered) {
    drift = true;
    if (mode === "sync") await writeFile(path, rendered);
  }
}
/* The 2.0.128 family lane migration rides the same vehicle (the 300+ assets
   doctrine): the lane walk runs AFTER the pin renders above so the canonical
   body the migration writes never meets a stale render re-writing over it,
   and only the sync mode walks it — the check gate answers the pins and the
   engines floors it owns (the one-shot structural migration carries its own
   standalone check beside this module), so a push that ships the vehicle
   never reddens the gate waiting for the rung that lands the lanes. The
   workflow files it touches answer the maintenance sync the same way — the
   GH013 wall refuses any workflow file through the repository token, so the
   ladder's owner PAT landing is the only door the release doctrine walks
   through. The migration is one-shot: once the lane markers answer, this
   walk reports no drift ever again and the mutable pins answer to the render
   passes above alone. */
const lanes = mode === "sync" ? await familylanes(mode) : { drift: false, desktop: "unchecked", mobile: "unchecked" };
if (lanes.drift) drift = true;
/* the release publish doctrine walks the same one-shot door: the owner pat
   rides the release create and the publish flip (the family artifact lanes
   answer the published event a repository token never fires), the sync
   renders the forms over the old ones, and the standing checks never
   redden waiting for the rung that lands them — the walk answers sync only,
   the familylanes pattern, and once both markers answer the pat form the
   walk reports no drift ever again. */
const patwalk = mode === "sync" ? await releasepublishpat(mode) : { drift: false, create: "unchecked", flip: "unchecked" };
if (patwalk.drift) drift = true;
if (drift && mode === "check")
  throw new Error("Maintenance metadata is outdated. Run pnpm sync:maintenance in a review branch.");
console.log(
  JSON.stringify(
    {
      mode,
      allowmajors,
      node: next.engines.node,
      npm: next.engines.npm,
      bun: next.engines.bun,
      pnpm: pnpmnext,
      skippedMajors: {
        node: latestnodemajor !== declarednode && !allowmajors,
        npm: latestnpmmajor !== declarednpm && !allowmajors,
        bun: latestbunmajor !== declaredbun && !allowmajors,
        pnpm: latestpnpmmajor !== declaredpnpm && !allowmajors,
      },
      familylanes: { desktop: lanes.desktop, mobile: lanes.mobile },
      releasepublishpat: { create: patwalk.create, flip: patwalk.flip },
      drift,
    },
    null,
    2,
  ),
);
