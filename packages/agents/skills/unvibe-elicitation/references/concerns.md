# Quality and environmental concern discovery

Identify which concerns materially change; use existing project documents and constraints. Ask only for unresolved, user-owned decisions that affect required outcomes or the conditions under which they are observable. Treat other concerns as review prompts, not speculative requirements or questions about tools.

| Concern | Decisions to discover | Typical evidence later |
|---|---|---|
| Security | assets, actor permissions, trust boundaries, data integrity, relevant assurance requirements | defensive access-control tests, configuration and static review |
| Privacy | data classification, retention, access, deletion, consent responsibilities | data lifecycle checks, policy review |
| Performance | workload, concurrency, latency metric and percentile, resource budget | measured workloads |
| Scalability | growth assumptions, capacity limits, scaling objectives | capacity experiments |
| Availability | service objectives, downtime windows, dependency failure assumptions | fault and recovery observations |
| Reliability | durability, duplication, retry behavior, consistency, recovery guarantees | model/stateful checks |
| Modifiability | stable boundaries, dependency directions, permissible coupling | architecture fitness checks |
| Usability | users, tasks, contexts, success criteria | task evaluation |
| Accessibility | interaction needs and applicable target standard | automated and human checks |
| Operability | observability, diagnosis, recovery, service ownership | operational exercises |
| Distribution and policy | deployment targets, integration limits, licensing and compliance obligations | manifest/configuration checks, authorized review |

For an applicable concern distinguish known, proposed, unresolved and explicitly excluded. Convert confirmed requirements to measurable predicates with scope and conditions where practical. Do not claim an empirical result from a proxy. Discuss applicable security assurance standards such as OWASP ASVS at requirement level; avoid introducing unapproved policies.

## Targeted follow-up lenses

Use these as question generators, not a mandatory questionnaire. Ask only about applicable unresolved decisions; propose options when the user can reasonably choose between them.

### Domain and data privacy
- Which entities have stable identities, ownership or retention requirements? What data must never be collected or exposed?
- What deletion, correction, export or retention behavior is expected, including derived records and backups?
- Which actors and external services need access, for which purposes and lifecycle states?

### Security and integrity
- Which actors may perform each operation, on which resources and under which business conditions?
- What trust assumptions apply to external services and identities? What should happen when authorization cannot be established?
- What audit or accountability evidence is expected, and who may read it? Which approved assurance requirements apply?

### Reliability and availability
- Which failures must be recoverable, which may be reported to the user, and what are the acceptable recovery objectives?
- Are duplicate requests, delayed responses or partial operations allowed? What externally observable result should follow?
- Which business invariants must survive retries, crashes or concurrent work? What data loss, if any, is acceptable?

### Performance and scalability
- What workload (arrival rate, concurrency, data sizes and burst profile) should the system support?
- What observed latency or resource threshold is important, for which operation, population, percentile and environment?
- What growth assumptions, budgets or degradation behavior should govern design?

### Modifiability and distribution
- Which component contracts and dependency directions are required? Which deployment boundaries are fixed versus delegated?
- What compatible platform, library, licensing or release constraints are established?
- Which future changes should be local rather than cross-cutting? Which existing consumers must remain compatible?

### Usability and accessibility
- Which user groups and real tasks matter, and what is an acceptable task outcome?
- Which interaction contexts, input methods, assistive technologies or accessibility targets must be supported?
- What should feedback, validation and recovery communicate when a task cannot complete?

### Operability
- Who operates the system, what must be observable, and which incidents require alerts or recovery procedures?
- What diagnostic data must be retained, and what sensitive information must be excluded?
- What environments and maintenance procedures constrain deployment or rollback?

Capture each confirmed answer at its proper abstraction level. Do not prescribe a technology to compensate for an unknown requirement. Reassess related concerns after an answer.
