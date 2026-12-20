export type { EvaluationOptions, SemanticDiagnostic } from "./core/diagnostics.ts";
export { evaluateIntegerMembership, type IntegerMembership } from "./analysis/integer-membership.ts";
export { compileExecutable } from "./scalar/compile-executable.ts";
export { evaluateExecutable } from "./scalar/evaluate-executable.ts";
export { analyzeModel, analyzeRefinementMembership, createSpecificationOracle } from "./analysis/model-analysis.ts";
export type { AnalysisOptions, ModelAnalysis, OracleProvenance, RefinementMembershipAnalysis, SpecificationOracle } from "./analysis/model-analysis.ts";
export type { Compilation, Evaluation, Executable, SemanticValue } from "./scalar/executable-model.ts";
export { validateProject, validateV8Project, type ValidationOptions } from "./frontend/validate.ts";
export { validateV8Formation } from "./runtime/v8-validation.ts";
export { compileV8Declaration, type V8FormedDeclaration, type V8ScalarPoint, type V8ScalarSort } from "./runtime/v8-scalar.ts";
export { createInterpreter, describeType, shapeOf } from "./runtime/interpret.ts";
export type { HostResult, Interpretation, Interpreter, MemberResult, Shape, SignatureResult, TypeDescriptor, TypeResult } from "./runtime/interpret.ts";
export {
  describeValue, listOf, mapOf, MapValue, productOf, ProductValue, setOf, SetValue, sumOf, SumValue, toHost, unit, UnitValue, valuesEqual,
  type HostOptions, type Value,
} from "./core/values.ts";
export { loadSpecification, loadV8Specification } from "./frontend/load.ts";
export type { LoadOptions } from "./frontend/load.ts";
export { parseSpecification, type V8Document } from "./frontend/parse.ts";
export {
  AmbiguousDeclarationError, DeclarationNotFoundError, findDeclaration, selectDeclaration,
  type DeclarationSelection, type DeclarationTarget,
} from "./frontend/resolve.ts";
export { SpecificationError, SpecificationSyntaxError, declarationId, has, nameOf, rules, tokens, tokenValue } from "./core/model.ts";
export type {
  Comment, ContractLink, Declaration, DeclarationKind, Document, Import, LoadedDocument, MemberDeclaration, MemberKind, ModuleContract, ModuleDeclaration, ModuleExport,
  Position, ResolvedReference, RuleNode, Span, Specification, Symbol, SyntaxNode, TokenNode, Trivia,
} from "./core/model.ts";
