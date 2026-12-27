import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const revision = /^[0-9a-f]{40}$/;
const protectedPaths = new Set([
    ".github/candidate-inventory.json",
    ".github/workflows/candidate.yml",
    ".github/workflows/candidate-evidence.yml",
    ".github/scripts/candidate-inventory.mjs",
    ".github/scripts/candidate-provenance.mjs",
]);
const runner = /\.(?:[cm]?[jt]sx?|sh|bash|py|rb|pl|ps1|exe|cmd|bat|lean)$/i;
const manifest = /(?:^|\/)(?:package(?:-lock)?\.json|npm-shrinkwrap\.json|tsconfig(?:\.[^/]+)?\.json|(?:[^/]+[.-])?manifest\.json|pnpm-(?:lock\.yaml|workspace\.yaml)|yarn\.lock)$/i;

function git(root, ...args) {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" });
}

export function checkInventory(root) {
    root = realpathSync(root);
    const config = JSON.parse(readFileSync(join(root, ".github/candidate-inventory.json"), "utf8"));
    const paths = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "next").split("\0").filter(Boolean);
    const actual = {runners: [], manifests: []};
    for (const path of new Set(paths)) {
        const absolute = join(root, path);
        const info = lstatSync(absolute);
        assert(info.isFile() && realpathSync(absolute) === absolute, "Non-regular candidate entry: " + path);
        if (manifest.test(path)) actual.manifests.push(path);
        else if (runner.test(path) || (info.mode & 0o111)) actual.runners.push(path);
    }
    for (const kind of Object.keys(actual)) {
        assert.deepEqual(actual[kind].sort(), [...config[kind]].sort(), "Unlisted or missing candidate " + kind);
    }
    return config;
}

export function candidateScope(paths) {
    if (paths.some(path => protectedPaths.has(path) || (path.startsWith("next/") && !path.endsWith(".md")) || path === "next")) {
        return "candidate";
    }
    return paths.some(path => path.startsWith("next/")) ? "candidate-prose" : "legacy";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const [base, candidate] = process.argv.slice(2);
    const root = process.cwd();
    checkInventory(root);
    if (base || candidate) {
        assert(revision.test(base) && revision.test(candidate), "Both diff commits must be exact SHAs");
        assert.equal(git(root, "rev-parse", "HEAD").trim(), candidate);
        const paths = git(root, "diff", "--name-only", "--no-renames", "-z", base, candidate, "--").split("\0").filter(Boolean);
        console.log(candidateScope(paths));
    } else {
        console.log("Candidate runner and manifest inventory verified.");
    }
}
