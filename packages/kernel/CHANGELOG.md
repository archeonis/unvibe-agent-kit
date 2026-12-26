# Changelog

## [0.2.0](https://github.com/archeonis/unvibe-agent-kit/compare/unvibe-kernel-v0.1.0...unvibe-kernel-v0.2.0) (2026-12-26)


### ⚠ BREAKING CHANGES

* **kernel:** remove the verification workspace

### Features

* **challenge:** find and replay bounded paired trace witnesses ([9e34c14](https://github.com/archeonis/unvibe-agent-kit/commit/9e34c144e4ebd8a7bb32980c2ac8776fbeb5e80e))
* **challenge:** link finite queries to intent decisions ([52a40a3](https://github.com/archeonis/unvibe-agent-kit/commit/52a40a36c77edc06cb5a05494887928bd1cd3f45))
* **challenge:** present traces without altering user approvals ([05228a7](https://github.com/archeonis/unvibe-agent-kit/commit/05228a76ef539b49434270bfb2d9a124b9f08d49))
* **challenge:** recheck traces against clarified models ([d74b4d9](https://github.com/archeonis/unvibe-agent-kit/commit/d74b4d9090835390f1606c86145d00c5341896f9))
* **intent:** define a versioned decision register ([830ba49](https://github.com/archeonis/unvibe-agent-kit/commit/830ba4918d07ba2a4975bf8eae8f34263c939b10))
* **intent:** expose intent evidence and reviewed alignment ([c405dc8](https://github.com/archeonis/unvibe-agent-kit/commit/c405dc89ebf4c2bb3e16504f38123e52117cb1b8))
* **intent:** trace decisions to current scoped evidence ([f420daa](https://github.com/archeonis/unvibe-agent-kit/commit/f420daa39f40e7fd3b3d678248571230e64fea3a))
* **kernel:** host plugins and generate UV artifacts ([3a6704f](https://github.com/archeonis/unvibe-agent-kit/commit/3a6704faa2ebbf59e7195434cd32e835336c90b2))
* **kernel:** manage isolated SUT sessions and tracked environments ([7f1a5a1](https://github.com/archeonis/unvibe-agent-kit/commit/7f1a5a12796185e6f44c6b288fddf2d304228afe))
* **kernel:** monitor safety over captured Behavior prefixes ([3e8ef8f](https://github.com/archeonis/unvibe-agent-kit/commit/3e8ef8f51cd1558c37ad3f231298b8b94d094bc9))
* **kernel:** replay controlled SUT environment decisions ([465e1ff](https://github.com/archeonis/unvibe-agent-kit/commit/465e1ffe301f23e5436e03bf4789ea3de2f8fdf9))
* **kernel:** rerun only changed verification checks ([04640c2](https://github.com/archeonis/unvibe-agent-kit/commit/04640c2935e2d321421767e85631dbcfaf532c82))
* **verification:** define unbounded scalar model-check queries ([4c9a176](https://github.com/archeonis/unvibe-agent-kit/commit/4c9a176df7cd91ca775613afb0c5de032b8b74ce))
* **verification:** derive model and premise relationship checks ([1236739](https://github.com/archeonis/unvibe-agent-kit/commit/12367394a9f7ac02290b91ef65ddf31123e65114))
* **verification:** evaluate derived finite semantic obligations ([f2833a8](https://github.com/archeonis/unvibe-agent-kit/commit/f2833a82021363cf8a259958b123c6ab71fa01fb))
* **verification:** join derived checks to current intent evidence ([deb2f97](https://github.com/archeonis/unvibe-agent-kit/commit/deb2f9702db0fc365691b4428c2dbdec46acc10d))
* **verification:** plan decision-linked derived obligations ([4ca0a95](https://github.com/archeonis/unvibe-agent-kit/commit/4ca0a95456f830cb1bbe8a58275a9b62c626a2f6))
* **verification:** route unbounded safety to checked induction ([4bf4d4d](https://github.com/archeonis/unvibe-agent-kit/commit/4bf4d4d0c42d519efea4bc6f73bc4ec57b2dc11f))
* **verification:** run scalar checks with the Z3 model plugin ([f6ff56f](https://github.com/archeonis/unvibe-agent-kit/commit/f6ff56f35df49265d65edda1b996fa7cc29d6bcc))
* **verification:** share model scopes with initialized SUT sampling ([c0dc7fc](https://github.com/archeonis/unvibe-agent-kit/commit/c0dc7fc525e34c2f2ceec8205e3b1df12ef9a30b))


### Bug Fixes

* **kernel:** export the public point observer type ([8109a6f](https://github.com/archeonis/unvibe-agent-kit/commit/8109a6fe86734cf314ae7c4ace97ebf4b32650be))
* **kernel:** keep backend APIs behind the compatibility entry ([a3867c7](https://github.com/archeonis/unvibe-agent-kit/commit/a3867c748948ad33a46f280fdd176ee72a5a91f9))
* **verification:** evaluate sampling and model checks in the same scope ([04b4491](https://github.com/archeonis/unvibe-agent-kit/commit/04b4491641aad43ab5b4c218a4179f6467edfccb))
* **verification:** preserve mixed model scope diagnostic ([ae8825a](https://github.com/archeonis/unvibe-agent-kit/commit/ae8825ab5588c615d2f5c056ea2efa2ca2fcffe5))


### Code Refactoring

* **kernel:** remove the verification workspace ([0f5a95f](https://github.com/archeonis/unvibe-agent-kit/commit/0f5a95f2cc5e4fc6f21ee151d384f6caa403d358))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @archeonis/unvibe-plugin-api bumped from 0.3.0 to 0.4.0
    * @archeonis/unvibe-language bumped from 0.12.0 to 0.13.0
    * @archeonis/unvibe-sut-api bumped from 0.1.0 to 0.2.0
  * devDependencies
    * @archeonis/unvibe-plugin-fast-check bumped from 0.2.0 to 0.3.0
