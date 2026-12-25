import type { AstModule, AstRefinement, ModelRefinementScope, BinaryOperator, CallArgument, Expression, Identifier, IterationBinding, MapEntry, ModuleClause, Pattern, SourceAst } from "../core/ast.ts";
import { declarationId, rules, SpecificationSyntaxError, tokens, tokenValue, type Document, type RuleNode, type TokenNode } from "../core/model.ts";

const children = (node: RuleNode) => node.children.filter((child) => child.kind === "rule");
const child = (node: RuleNode, rule: string) => rules(node, rule)[0];
const id = (token: TokenNode): Identifier => ({ kind: "identifier", name: token.text, span: token.span });
const spanThrough = (left: Expression, right: Expression) => ({ ...left.span, end: right.span.end });
const identifiers = (node: RuleNode) => tokens(node).filter(({ type }) => type === "IDENT").map(id);
function label(node: RuleNode) {
  const token = tokens(child(node, "name") ?? node)[0];
  return { label: tokenValue(token), labelSpan: token.span };
}
function pattern(node: RuleNode): Pattern {
  const tag = tokenValue(tokens(node)[0]);
  const [payload] = identifiers(node).slice(tokens(node)[0].type === "IDENT" ? 1 : 0);
  return { kind: "variant-pattern", span: node.span, tag, ...(payload ? { payload } : {}) };
}
function binding(node: RuleNode): IterationBinding {
  const source = expression(child(node, "valueExpression"));
  const matched = child(node, "pattern");
  if (matched) return { kind: "pattern-binding", span: node.span, pattern: pattern(matched), source };
  return { kind: tokens(node)[1].text === ":" ? "domain-binding" : "collection-binding", span: node.span, name: identifiers(node)[0], source };
}
function argument(node: RuleNode): CallArgument {
  const binder = child(node, "binderBody");
  return binder ? { kind: "binder", span: binder.span, parameters: identifiers(binder), body: expression(child(binder, "expression")) }
    : expression(child(node, "expression"));
}
function entry(node: RuleNode, key: RuleNode, value: RuleNode): MapEntry {
  return { kind: "entry", span: node.span, key: expression(key), value: expression(value) };
}

const transparent = new Set(["expression", "valueExpression", "letValue", "iffExpression", "implication", "disjunction", "conjunction", "negation", "comparison", "collectionExpression", "additive", "multiplicative", "unary", "postfix"]);
function expression(start: RuleNode): Expression {
  let node = start;
  while (transparent.has(node.rule) && node.children.length === 1 && node.children[0].kind === "rule") node = node.children[0];
  const { span } = node;
  const parts = children(node);
  const words = tokens(node);
  switch (node.rule) {
    case "primary": {
      if (parts[0]?.rule === "expression") return { kind: "group", span, expression: expression(parts[0]) };
      if (parts[0]) return expression(parts[0]);
      const token = words[0];
      if (token.type === "INTEGER") return { kind: "integer", span, digits: token.text };
      if (token.type === "STRING") return { kind: "string", span, value: tokenValue(token) };
      if (token.text === "true" || token.text === "false") return { kind: "boolean", span, value: token.text === "true" };
      if (token.text === "null" || token.text === "unit") return { kind: token.text, span };
      break;
    }
    case "name": return id(words[0]);
    case "letExpression": return { kind: "let", span, name: id(tokens(parts[0])[0]), value: expression(parts[1]), body: expression(parts[2]) };
    case "ifExpression": case "letValue":
      return { kind: "if", span, condition: expression(parts[0]), consequent: expression(parts[1]), alternative: expression(parts[2]) };
    case "recursiveType": return { kind: "recursive", span, name: identifiers(node)[0], body: expression(parts[0]) };
    case "unary": case "negation": return { kind: "unary", span, operator: node.rule === "unary" ? "-" : "not", operand: expression(parts[0]) };
    case "comparison": {
      const operator = tokens(parts[1]).map(({ text }) => text).join(" ") as BinaryOperator;
      return { kind: "binary", span, operator, left: expression(parts[0]), right: expression(parts[2]) };
    }
    case "iffExpression": case "implication": case "disjunction": case "conjunction": case "collectionExpression": case "additive": case "multiplicative":
      return parts.slice(1).reduce<Expression>((left, operand, index) => {
        const right = expression(operand);
        return { kind: "binary", span: spanThrough(left, right), operator: words[index].text as BinaryOperator, left, right };
      }, expression(parts[0]));
    case "postfix": return parts.slice(1).reduce<Expression>((base, suffix) => {
      const span = { ...base.span, end: suffix.span.end };
      switch (tokens(suffix)[0].text) {
        case "(": return { kind: "call", span, callee: base, arguments: rules(suffix, "argument").map(argument) };
        case ".": return { kind: "projection", span, base, ...label(child(suffix, "fieldName")) };
        default: return { kind: "index", span, base, index: expression(child(suffix, "expression")) };
      }
    }, expression(parts[0]));
    case "productBlock": case "recordBlock": case "sumBlock":
      return { kind: node.rule === "productBlock" ? "product" : node.rule === "recordBlock" ? "record" : "sum", span,
        fields: parts.map((field) => ({ kind: "field", span: field.span, ...label(child(field, "fieldName")), value: expression(child(field, "expression")) })) };
    case "listLiteral": case "setLiteral": return { kind: node.rule === "listLiteral" ? "list" : "set", span, items: parts.map(expression) };
    case "mapBlock": return { kind: "map", span, entries: parts.map((item) => {
      const [key, value] = children(item);
      return entry(item, key, value);
    }) };
    case "forallBlock": case "existsBlock":
      return { kind: node.rule === "forallBlock" ? "forall" : "exists", span, bindings: children(parts[0]).map(binding), body: expression(parts[1]) };
    case "collectBlock": {
      const kind = words[1].text;
      const hasWhere = words.some(({ text }) => text === "where");
      const [first, second] = parts.slice(hasWhere ? 2 : 1);
      return { kind: "collect", span, bindings: children(parts[0]).map(binding), ...(hasWhere ? { where: expression(parts[1]) } : {}),
        yield: kind === "map" ? { kind, key: expression(first), value: expression(second) }
          : { kind: kind === "list" ? "list" : "set", value: expression(first) } };
    }
    case "matchBlock": return { kind: "match", span, subject: expression(parts[0]), cases: parts.slice(1).map((branch) => ({
      kind: "case", span: branch.span, pattern: pattern(child(branch, "pattern")), body: expression(child(branch, "expression")),
    })) };
  }
  throw new Error(`Missing AST projection for grammar rule ${node.rule}`);
}

function refinement(moduleName: string, node: RuleNode): AstRefinement {
  const alternatives = children(node).filter(({rule}) => rule !== "refinementBound");
  const [abstract, concrete, firstClause] = alternatives;
  // A claim's optional gluing clause and a named bound have the same token shape.
  const firstIsBound = firstClause && abstract.rule === "refinementClaim" &&
    ["carrier","scope","coverage","sampling"].includes(tokens(firstClause)[0].text);
  const gluing = firstIsBound ? undefined : firstClause;
  const bounds = [...(firstIsBound ? [firstClause] : []),...rules(node,"refinementBound")];
  function expect(token: TokenNode, text: string) {
    if (token.text !== text) throw new SpecificationSyntaxError(`Expected «${text}» in refinement declaration`,token.span);
  }
  const [opening, selected, , closing] = tokens(node);
  expect(opening,"refinement");
  expect(closing,"refinement");
  function reference(target: RuleNode) {
    const [module, member] = identifiers(target);
    return { kind:"refinement-reference" as const, span:target.span, segments:[module.name,member.name] as const };
  }
  const identity = {kind:"refinement" as const,id:declarationId([moduleName,selected.text]),name:id(selected),span:node.span};
  const targets = rules(abstract,"qualifiedSymbol");
  if (abstract.rule === "refinementClaim") {
    const mode = tokens(abstract)[1].text;
    const count = ["leadsTo","precedence","neverAfter"].includes(mode) ? 3
      : ["reachability","atMostOnce"].includes(mode) ? 2 : 1;
    if (targets.length !== count) throw new SpecificationSyntaxError(`Expected ${count} claim reference(s) for ${mode}`,abstract.span);
  }
  function boundReferences(allowed: readonly string[]) {
    const references = new Map<string,ReturnType<typeof reference>>();
    for (const bound of bounds) {
      const [keyword] = tokens(bound);
      if (!allowed.includes(keyword.text)) throw new SpecificationSyntaxError(`Unexpected «${keyword.text}» clause`,keyword.span);
      if (references.has(keyword.text)) throw new SpecificationSyntaxError(`Duplicate «${keyword.text}» clause`,keyword.span);
      references.set(keyword.text,reference(child(bound,"qualifiedSymbol")));
    }
    return references;
  }
  function modelRefinement(scope: ModelRefinementScope): AstRefinement {
    const [opening, mode, , closing] = tokens(abstract);
    expect(opening,"abstract");
    expect(closing,"abstract");
    if (scope.symbolic && !["safety","deadlock","reachability","leadsTo"].includes(mode.text)) {
      throw new SpecificationSyntaxError("The selected claim does not support a symbolic state relation",mode.span);
    }
    const scoped = {...identity,claim:reference(targets[0]),scope};
    if (!gluing && mode.text === "leadsTo" && targets.length === 3) {
      return {...scoped,mode:"leadsTo",trigger:reference(targets[1]),response:reference(targets[2])};
    }
    if (!gluing && mode.text === "reachability") {
      return {...scoped,mode:"reachability",target:reference(targets[1])};
    }
    if (!gluing && (mode.text === "precedence" || mode.text === "neverAfter")) {
      return {...scoped,mode:mode.text,first:reference(targets[1]),second:reference(targets[2])};
    }
    if (!gluing && mode.text === "atMostOnce") return {...scoped,mode:mode.text,first:reference(targets[1])};
    if (!gluing && (mode.text === "truth" || mode.text === "safety" || mode.text === "simulation" || mode.text === "deadlock" || mode.text === "inhabitation" || mode.text === "constructive" || mode.text === "inclusion")) {
      return {...scoped,mode:mode.text};
    }
    throw new SpecificationSyntaxError("Unknown scoped model claim: " + mode.text,mode.span);
  }
  if (!concrete && abstract.rule === "refinementClaim") {
    if (bounds.length && tokens(abstract)[1].text === "predicate") {
      const [opening,,,closing] = tokens(abstract);
      expect(opening,"abstract");
      expect(closing,"abstract");
      const references = boundReferences(["observation","scope","carrier"]);
      const observation = references.get("observation"), scope = references.get("scope");
      if (!observation || !scope) {
        throw new SpecificationSyntaxError("An observation refinement requires «observation» and «scope» declarations",bounds[0].span);
      }
      return {...identity,mode:"predicate",claim:reference(targets[0]),concrete:{
        kind:"observation-refinement",span:observation.span,observation,scope,carrier:references.get("carrier"),
      }};
    }
    if (bounds.length) {
      const references = boundReferences(["scope","carrier","invariant","witness","cases","key","initial","next","terminal","sampling"]);
      const settings = references.get("scope");
      if (!settings) throw new SpecificationSyntaxError("A model refinement requires a «scope» declaration",bounds[0].span);
      const initial = references.get("initial"), next = references.get("next"), terminal = references.get("terminal");
      if ((initial || next || terminal) && (!initial || !next || !references.has("carrier") && tokens(abstract)[1].text !== "safety")) {
        throw new SpecificationSyntaxError("A symbolic model requires «initial» and «next» plus a «carrier» for finite checks",settings.span);
      }
      return modelRefinement({kind:"model-scope",span:settings.span,settings,carrier:references.get("carrier"),
        sampling:references.get("sampling"),invariant:references.get("invariant"),witness:references.get("witness"),cases:references.get("cases"),key:references.get("key"),
        ...(initial && next ? {symbolic:{initial,next,terminal}} : {})});
    }
    const [opening,mode,,ending] = tokens(abstract);
    expect(opening,"abstract");
    expect(mode,"truth");
    expect(ending,"abstract");
    return {...identity,mode:"truth",claim:reference(child(abstract,"qualifiedSymbol"))};
  }
  const [concreteKeyword,path] = tokens(concrete);
  expect(concreteKeyword,"concrete");
  const source = tokenValue(path);
  const declaredBounds = boundReferences(["carrier","scope","coverage","sampling"]);
  const carrier = declaredBounds.get("carrier"), scope = declaredBounds.get("scope");
  const modeName = tokens(abstract)[1].text;
  if (!/\.[cm]?[jt]s$/u.test(source)) throw new SpecificationSyntaxError("Expected a concrete Node artifact",path.span);
  if (abstract.rule !== "refinementAbstract" && modeName !== "operation" && modeName !== "behavior") {
    throw new SpecificationSyntaxError("Only initial/step, operation, and behavior refinements bind a concrete artifact",path.span);
  }
  if (!carrier || !scope) throw new SpecificationSyntaxError("A concrete artifact requires «carrier» and «scope» declarations",path.span);
  const binding = {...identity,concrete:{kind:"concrete-artifact" as const,path:source,span:path.span,carrier,scope,coverage:declaredBounds.get("coverage"),sampling:declaredBounds.get("sampling")}};
  if (abstract.rule === "refinementClaim") {
    const [opening, mode, , closing] = tokens(abstract);
    expect(opening,"abstract");
    expect(closing,"abstract");
    const claim = reference(child(abstract,"qualifiedSymbol"));
    if (mode.text === "behavior" && gluing) {
      expect(tokens(gluing)[0],"gluing");
      return {...binding,mode:"behavior",claim,gluing:reference(child(gluing,"qualifiedSymbol"))};
    }
    if (gluing) throw new SpecificationSyntaxError("Only a behavioral claim accepts a gluing clause",gluing.span);
    if (mode.text !== "operation") {
      throw new SpecificationSyntaxError("Expected «operation» or «behavior» with gluing",mode.span);
    }
    return {...binding,mode:mode.text,claim};
  }
  const [abstractKeyword, initialKeyword, stepKeyword, , endAbstract] = tokens(abstract);
  expect(abstractKeyword,"abstract");
  expect(initialKeyword,"initial");
  expect(stepKeyword,"step");
  expect(endAbstract,"abstract");
  if (!gluing) throw new SpecificationSyntaxError("Expected «gluing» in an initial/step refinement",node.span);
  expect(tokens(gluing)[0],"gluing");
  const [initial,step] = rules(abstract,"qualifiedSymbol");
  return { ...binding,mode:"traces",initial:reference(initial),step:reference(step),
    gluing:reference(child(gluing,"qualifiedSymbol")) };
}

export function buildAst(document: Pick<Document, "syntax" | "declarations" | "imports">): SourceAst {
  const owners = new Map<string, Extract<Document["declarations"][number], { kind: "type" }>[] >();
  for (const declaration of document.declarations) {
    if (declaration.kind === "module") continue;
    const group = owners.get(declaration.ownerId) ?? [];
    group.push(declaration);
    owners.set(declaration.ownerId, group);
  }
  const modules: AstModule[] = document.declarations.flatMap((module) => {
    if (module.kind !== "module") return [];
    const clauses = rules(module.syntax, "moduleMember").flatMap<ModuleClause>((wrapper) => {
      const [node] = children(wrapper);
      if (node.rule === "providesBlock") return [{ kind: "provides", span: node.span, names: identifiers(node) }];
      if (node.rule === "requiresBlock") return [{ kind: "requires", span: node.span, selectors: children(node).map((selector) => {
        const [module, member] = identifiers(selector);
        return member ? { kind: "qualified", span: selector.span, module, member } : { kind: "wildcard", span: selector.span, module };
      }) }];
      return [];
    });
    const refinements = rules(module.syntax,"moduleMember").flatMap((wrapper) =>
      rules(wrapper,"refinementDecl").map((node)=>refinement(module.name,node)));
    return [{ kind: "module", ...(refinements.length ? { refinements } : {}), id: module.id, name: id(tokens(module.syntax)[1]), span: module.syntax.span, description: module.description, clauses,
      declarations: (owners.get(module.id) ?? []).map((declaration) => {
        const { syntax } = declaration;
        const parameters = child(syntax, "parameters");
        const result = child(syntax, "valueExpression");
        const colon = tokens(syntax).find(({ text }) => text === ":");
        const resultKind = tokens(syntax).some(({ text }) => text === "point") ? "point" : "inclusion";
        return { kind: "type", id: declaration.id, name: id(tokens(syntax)[1]), span: syntax.span, description: declaration.description,
          parameters: (parameters ? children(parameters) : []).map((param) => ({ kind: "parameter", span: param.span, name: identifiers(param)[0], domain: expression(child(param, "valueExpression")) })),
          ...(result && colon ? { result: { kind: resultKind, domain: expression(result), span: { ...colon.span, end: result.span.end } } } : {}), body: expression(child(syntax, "expression")) };
      }) }];
  });
  return { kind: "source", span: document.syntax.span, imports: document.imports, modules };
}
