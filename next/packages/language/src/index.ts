import { createHash } from "node:crypto";
import { freezeLinkedModel, type LinkedModel } from "@archeonis/unvibe-plugin-api";
import { SpecificationError, SpecificationSyntaxError, type Span, type Specification } from "./core/model.ts";
import {
    loadSpecification, loadSpecificationFromSources, SourceUnavailableError,
    type LoadOptions, type SourceResolver, type SourceSnapshot,
} from "./frontend/load.ts";

export type { LoadOptions, SourceResolver, SourceSnapshot };
export type LinkOptions = Readonly<{semanticsVersion: string}>;
export type LinkedSnapshot = Readonly<{view: LinkedModel; specification: Specification}>;
export type LinkReport =
    | Readonly<{phase: "linking"; status: "linked"; snapshot: LinkedSnapshot}>
    | Readonly<{phase: "linking"; status: "rejected"; diagnostic: Readonly<{
        kind: "syntax" | "linkage" | "source-unavailable";
        message: string;
        span: Span;
    }>}>;

const languageVersion = "8-candidate-0.3";

function freezeSpecification(specification: Specification): Specification {
    const pending: object[] = [specification];
    const seen = new WeakSet<object>();
    for (let value = pending.pop(); value; value = pending.pop()) {
        if (seen.has(value)) continue;
        seen.add(value);
        for (const child of Object.values(value)) {
            if (child !== null && typeof child === "object") pending.push(child);
        }
        Object.freeze(value);
    }
    return specification;
}

function linkedView(specification: Specification, semanticsVersion: string): LinkedModel {
    const sources = [...specification.files].sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
    const digest = createHash("sha256").update(JSON.stringify([
        languageVersion, semanticsVersion, specification.entries,
        sources.map(({path,sourceDigest,imports}) => [path,sourceDigest,imports.map(({file}) => file)]),
    ])).digest("hex");
    const snapshot = `unvibe-linked-v1:${digest}`;
    const source = (span: Span) => ({snapshot,file:span.file,start:span.start.offset,end:span.end.offset});
    const symbols = specification.symbols.map(({id,name,kind,span}) => ({kind,symbol:{id,name,source:source(span)}}));
    const refinements = sources.flatMap(({ast}) => ast.modules.flatMap(({refinements}) =>
        (refinements ?? []).map(({id,name}) => ({id,name:name.name,source:source(name.span)}))));
    return freezeLinkedModel({
        model:{snapshot,entrypoints:specification.entries,languageVersion,semanticsVersion},
        sources:sources.map(({path,sourceDigest}) => {
            if (!sourceDigest) throw new Error(`Loaded source ${path} has no content digest`);
            return {id:path,digest:sourceDigest};
        }),
        modules:symbols.filter(({kind}) => kind === "module").map(({symbol}) => symbol),
        declarations:[...symbols.filter(({kind}) => kind === "type").map(({symbol}) => symbol),...refinements],
        binders:symbols.filter(({kind}) => kind === "binding").map(({symbol}) => symbol),
        references:specification.references.map(({span,targetId}) => ({source:source(span),target:{snapshot,symbol:targetId}})),
        lexicalReferences:specification.lexicalReferences.map(({span,bindingId}) => ({source:source(span),target:{snapshot,symbol:bindingId}})),
        imports:sources.flatMap(({imports}) => imports.map(({span,file}) => ({source:source(span),target:file}))),
    });
}

async function link(load: () => Promise<Specification>, {semanticsVersion}: LinkOptions): Promise<LinkReport> {
    if (!semanticsVersion) throw new TypeError("Expected the target semantics version");
    let specification: Specification;
    try {
        specification = await load();
    } catch (error) {
        if (!(error instanceof SpecificationError)) throw error;
        const kind = error instanceof SpecificationSyntaxError ? "syntax"
            : error instanceof SourceUnavailableError ? "source-unavailable" : "linkage";
        return {phase:"linking",status:"rejected",diagnostic:{kind,message:error.message,span:error.span}};
    }
    return {phase:"linking",status:"linked",snapshot:Object.freeze({
        view:linkedView(specification,semanticsVersion), specification:freezeSpecification(specification),
    })};
}

export function linkSources(roots: readonly SourceSnapshot[], resolver: SourceResolver, options: LinkOptions): Promise<LinkReport> {
    return link(() => loadSpecificationFromSources(roots,resolver),options);
}

export function linkProject(project: LoadOptions, options: LinkOptions): Promise<LinkReport> {
    return link(() => loadSpecification(project),options);
}

/** Hand the exact linked model and AST to the selected formation service. */
export async function formLinkedSnapshot<T>(snapshot: LinkedSnapshot, form: (input: LinkedSnapshot) => T | Promise<T>) {
    return {phase:"formation" as const,model:snapshot.view.model,result:await form(snapshot)};
}
