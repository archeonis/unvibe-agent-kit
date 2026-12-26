# Candidate packaging

`next/` has a private npm workspace root and its own lockfile. Install and run its tooling from that directory. The repository's current-version release workflow continues to operate on its root workspace until cutover.

| Release package | Contents |
| --- | --- |
| `@archeonis/unvibe-plugin-api` | Shared types, protocol and SDK for separately installed plugins. |
| `@archeonis/unvibe-sut-api` | Public SUT lifecycle and observation types and hooks. |
| `@archeonis/unvibe-cli` | Executable CLI, LSP and MCP entry points, the built kernel and language/stdlib, and built-in plugin modules and manifests. |

Kernel, language and all built-in plugin workspaces are private. Their workspace build outputs are staged into the CLI distribution under `dist/`; built-in providers belong under `dist/builtin-plugins/`. At install time the CLI ships its own compiled implementation and resolves the API packages as normal published dependencies. It has no runtime npm dependency on a private candidate workspace. An external plugin compiles against the packed plugin API and any applicable public SUT API in a clean consumer. Their emitted declarations resolve there without access to the private workspace or kernel internals. Engine binaries or external tools follow their provider's documented installation contract.

H03 owns candidate pack infrastructure and scoped CI. U01 stages the actual entry points and built-in code and tests installed discovery and commands. Q02 checks the packed filenames and runtime paths from a clean consumer without a workspace checkout. A pack of either API must contain its standalone contract and no built-in code. D05 governs activation and a separately authorized publication of the three allowed packages.

To check the scaffold without installing the current version's dependencies:

```sh
cd next
npm ci --ignore-scripts
npm run check:layout
```

The `0.0.0-next.0` coordinates mark planning workspaces. This scaffold establishes isolation, identities and the intended tarball boundaries. Implemented CLI entry points and built-in pack contents are added in their .uv-driven successor tasks.
