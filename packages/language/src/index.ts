export type { EvaluationOptions, SemanticDiagnostic } from "./core/diagnostics.ts";
export { validateProject, type ValidationOptions } from "./frontend/validate.ts";
export { findAstDeclaration, findAstTarget } from "./core/specification-index.ts";
export { validateV8Formation } from "./runtime/v8-validation.ts";
export { compileV8Declaration, type V8FormedDeclaration, type V8ScalarPoint, type V8ScalarSort } from "./runtime/v8-scalar.ts";
export {
  describeValue, listOf, mapOf, MapValue, productOf, ProductValue, setOf, SetValue, sumOf, SumValue, toHost, unit, UnitValue, valuesEqual,
  type HostOptions, type Value,
} from "./core/values.ts";
export { loadSpecification, parseSpecificationFile } from "./frontend/load.ts";
export type { LoadOptions, ParseFileOptions } from "./frontend/load.ts";
export type { AstNode, AstModule, AstDeclaration, SourceAst, Expression, Identifier, BinaryOperator, CallArgument, Field, IterationBinding, Literal, MapEntry, ModuleClause, Pattern } from "./core/ast.ts";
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
