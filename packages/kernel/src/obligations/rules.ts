import type { DeclarationName, DerivedJudgment, ObligationSurface, Premise } from "./config.ts";

export type Rule = Readonly<{ judgment: DerivedJudgment; slot?: string; prerequisites?: readonly DerivedJudgment[] }>;
const independence = (premise: Premise): Rule => ({ judgment:"independence",slot:premise.id });
export type RuleTarget = Readonly<{ role: string; declaration: DeclarationName }>;

export function targets(surface: ObligationSurface, rule: Rule): readonly RuleTarget[] {
  switch (surface.kind) {
    case "premises": return surface.premises.map(premise=>({ declaration:premise.declaration,
      role:premise.id === rule.slot ? "selected-premise" : "premise" }));
    case "initializer": return [{role:"domain",declaration:surface.declaration}];
    case "operation": return [{role:"contract",declaration:surface.declaration}];
    case "behavior": return [{role:"graph",declaration:surface.declaration},{role:"target",declaration:surface.target},
      ...(rule.judgment === "liveness" && surface.trigger ? [{role:"trigger",declaration:surface.trigger}] : [])];
    case "preservation": return [{role:"mapping",declaration:surface.declaration}];
    case "composition": return [{role:"guarantee",declaration:surface.declaration},{role:"assumption",declaration:surface.assumption}];
  }
}

/** Planning rules select judgments. The linked language or model checker supplies their semantics. */
export function rules(surface: ObligationSurface): readonly Rule[] {
  switch (surface.kind) {
    case "premises":
      return [{ judgment:"consistency" },...surface.premises.map(independence)];
    case "initializer":
      return [{ judgment:"inhabitation" }];
    case "operation":
      return [{ judgment:"non-vacuity" },{ judgment:"constructivity",prerequisites:["non-vacuity"] }];
    case "behavior":
      return [{ judgment:"reachability" },...(surface.trigger ? [{ judgment:"liveness" } as const] : [])];
    case "preservation":
      return [{ judgment:"preservation" }];
    case "composition":
      return [{ judgment:"compatibility" }];
  }
}
