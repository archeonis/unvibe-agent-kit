export type { SemanticDiagnostic } from "./core/diagnostics.ts";
export { validateProject, type ValidationOptions } from "./frontend/validate.ts";
export { findAstDeclaration, findAstTarget } from "./core/specification-index.ts";
export { semanticEvaluatorRevision, verifySelection, type VerificationSelection, type VerificationReport } from "./runtime/verify.ts";
export { validateFormation } from "./runtime/formation.ts";
export { compileDeclaration, identifyScope, type FormedDeclaration, type ScalarPoint, type ScalarSort, type PointSort, type PointShape, type EvaluationScope, type EvaluationOptions, type AnnotationPrerequisite, type ScopeEvidence } from "./runtime/scalar.ts";
export { CollectionPoint, type QuotedPoint, MapPoint, VariantPoint, mapPoint, variantPoint, RecordPoint, recordPoint, describeValue, isPoint, listPoint, pointKey, pointsEqual, semanticIdentityVersion, setPoint, unit, UnitValue, type Point } from "./core/values.ts";
export { loadSpecification, parseSpecificationFile } from "./frontend/load.ts";
export type { LoadOptions, ParseFileOptions } from "./frontend/load.ts";
export type { AstNode, AstModule, AstDeclaration, SourceAst, Expression, Identifier, BinaryOperator, CallArgument, Field, IterationBinding, Literal, MapEntry, ModuleClause, Pattern } from "./core/ast.ts";
export { parseSpecification } from "./frontend/parse.ts";
export {
  AmbiguousDeclarationError, DeclarationNotFoundError, findDeclaration, selectDeclaration,
  type DeclarationSelection, type DeclarationTarget,
} from "./frontend/resolve.ts";
export { SpecificationError, SpecificationSyntaxError, declarationId, nameOf, rules, tokens, tokenValue } from "./core/model.ts";
export type {
  Comment, ContractLink, Declaration, DeclarationKind, Document, Import, LoadedDocument, MemberDeclaration, MemberKind, ModuleContract, ModuleDeclaration, ModuleExport,
  Position, ResolvedReference, RuleNode, Span, Specification, Symbol, SyntaxNode, TokenNode, Trivia,
} from "./core/model.ts";
