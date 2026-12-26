export type { SemanticDiagnostic } from "./core/diagnostics.ts";
export { validateProject, type ValidationOptions } from "./frontend/validate.ts";
export { findAstDeclaration, findAstTarget } from "./core/specification-index.ts";
export { semanticEvaluatorRevision, verifySelection, type VerificationSelection, type VerificationReport } from "./runtime/verify.ts";
export { formRefinement } from "./runtime/refinement.ts";
export { validateFormation } from "./runtime/formation.ts";
export { compileDeclaration, identifyScope, withAnnotationPrerequisites, type FormedDeclaration, type ScalarPoint, type ScalarSort, type PointSort, type PointShape, type EvaluationScope, type QuoteCatalog, type EvaluationOptions, type AnnotationPrerequisite, type ScopeEvidence } from "./runtime/scalar.ts";
export { CollectionPoint, type QuotedPoint, MapPoint, VariantPoint, mapPoint, variantPoint, RecordPoint, recordPoint, describeValue, isPoint, listPoint, pointKey, pointsEqual, semanticIdentityVersion, setPoint, unit, UnitValue, type Point } from "./core/values.ts";
export { encodePoint, decodePoint, pointTransportVersion, type PointTransportOptions } from "./runtime/point-codec.ts";
export { languageRevision, loadModel, resolveModelDescriptor, type DescriptorRef, type DescriptorHandle, type ResolvedModel, type ModelObligation, type ModelLoadRequest, type ModelLoadResult } from "./runtime/model.ts";
export { loadSpecification, loadSpecificationFromSources, parseSpecificationFile, SourceUnavailableError } from "./frontend/load.ts";
export type { LoadOptions, ParseFileOptions, SourceResolver, SourceSnapshot } from "./frontend/load.ts";
export type { AstNode, AstModule, AstDeclaration, AstRefinement, RefinementReference, SourceAst, Expression, Identifier, BinaryOperator, CallArgument, Field, IterationBinding, Literal, MapEntry, ModuleClause, Pattern } from "./core/ast.ts";
export { parseSpecification } from "./frontend/parse.ts";
export { highlightSyntax, type SyntaxHighlight } from "./frontend/highlight.ts";
export {
  AmbiguousDeclarationError, DeclarationNotFoundError, findDeclaration, selectDeclaration,
  type DeclarationSelection, type DeclarationTarget,
} from "./frontend/resolve.ts";
export { SpecificationError, SpecificationSyntaxError, declarationId, nameOf, rules, tokens, tokenValue } from "./core/model.ts";
export type {
  Comment, ContractLink, Declaration, DeclarationKind, Document, Import, LoadedDocument, MemberDeclaration, MemberKind, ModuleContract, ModuleDeclaration, ModuleExport,
  Position, ResolvedReference, RuleNode, Span, Specification, Symbol, SyntaxNode, TokenNode, Trivia,
} from "./core/model.ts";

export { compareScopedDescriptors, type ScopedComparison, type ScopedComparisonResult } from "./runtime/equivalence.ts";
