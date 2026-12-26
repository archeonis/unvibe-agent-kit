# Changelog

## [0.10.0](https://github.com/archeonis/unvibe-agent-kit/compare/unvibe-cli-v0.9.0...unvibe-cli-v0.10.0) (2026-12-26)


### ⚠ BREAKING CHANGES

* **kernel:** remove the verification workspace

### Features

* **challenge:** present traces without altering user approvals ([05228a7](https://github.com/archeonis/unvibe-agent-kit/commit/05228a76ef539b49434270bfb2d9a124b9f08d49))
* **challenge:** recheck traces against clarified models ([d74b4d9](https://github.com/archeonis/unvibe-agent-kit/commit/d74b4d9090835390f1606c86145d00c5341896f9))
* **cli:** highlight Unvibe syntax through LSP semantic tokens ([cd23a31](https://github.com/archeonis/unvibe-agent-kit/commit/cd23a31a5a265fcf2081501c16a7bb956f00d38d))
* **intent:** expose intent evidence and reviewed alignment ([c405dc8](https://github.com/archeonis/unvibe-agent-kit/commit/c405dc89ebf4c2bb3e16504f38123e52117cb1b8))
* **kernel:** host plugins and generate UV artifacts ([3a6704f](https://github.com/archeonis/unvibe-agent-kit/commit/3a6704faa2ebbf59e7195434cd32e835336c90b2))
* **kernel:** manage isolated SUT sessions and tracked environments ([7f1a5a1](https://github.com/archeonis/unvibe-agent-kit/commit/7f1a5a12796185e6f44c6b288fddf2d304228afe))
* **kernel:** rerun only changed verification checks ([04640c2](https://github.com/archeonis/unvibe-agent-kit/commit/04640c2935e2d321421767e85631dbcfaf532c82))
* **verification:** derive concrete cases from rechecked model paths ([cda9bb7](https://github.com/archeonis/unvibe-agent-kit/commit/cda9bb78402b7d4c6a3be4dfe7b11fc30e73e09a))
* **verification:** derive sampling coverage from specifications ([8ff067f](https://github.com/archeonis/unvibe-agent-kit/commit/8ff067f07267823c60657273d48fcb1accb723e6))
* **verification:** join derived checks to current intent evidence ([deb2f97](https://github.com/archeonis/unvibe-agent-kit/commit/deb2f9702db0fc365691b4428c2dbdec46acc10d))
* **verification:** route unbounded safety to checked induction ([4bf4d4d](https://github.com/archeonis/unvibe-agent-kit/commit/4bf4d4d0c42d519efea4bc6f73bc4ec57b2dc11f))
* **verification:** share model scopes with initialized SUT sampling ([c0dc7fc](https://github.com/archeonis/unvibe-agent-kit/commit/c0dc7fc525e34c2f2ceec8205e3b1df12ef9a30b))


### Bug Fixes

* **kernel:** keep backend APIs behind the compatibility entry ([a3867c7](https://github.com/archeonis/unvibe-agent-kit/commit/a3867c748948ad33a46f280fdd176ee72a5a91f9))
* **verification:** hide backend identities in check reports ([11b35d6](https://github.com/archeonis/unvibe-agent-kit/commit/11b35d6f214b9b488a318b211ef842cf18b46fb5))


### Code Refactoring

* **kernel:** remove the verification workspace ([0f5a95f](https://github.com/archeonis/unvibe-agent-kit/commit/0f5a95f2cc5e4fc6f21ee151d384f6caa403d358))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @archeonis/unvibe-language bumped from 0.12.0 to 0.13.0
    * @archeonis/unvibe-kernel bumped from 0.1.0 to 0.2.0
