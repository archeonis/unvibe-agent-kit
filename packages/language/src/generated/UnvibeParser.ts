
import * as antlr from "antlr4ng";
import { Token } from "antlr4ng";

// for running tests with parameters, TODO: discuss strategy for typed parameters in CI
// eslint-disable-next-line no-unused-vars
type int = number;


export class UnvibeParser extends antlr.Parser {
    public static readonly DESCRIPTION = 1;
    public static readonly PREDICATE = 2;
    public static readonly TRANSITIVE_CLOSURE = 3;
    public static readonly BEHAVIOR_GRAPH = 4;
    public static readonly FILTER = 5;
    public static readonly SELF = 6;
    public static readonly NULL = 7;
    public static readonly FROM = 8;
    public static readonly IMPORT = 9;
    public static readonly TYPE = 10;
    public static readonly WHERE = 11;
    public static readonly END = 12;
    public static readonly OPERATION = 13;
    public static readonly CONTEXT = 14;
    public static readonly STATE = 15;
    public static readonly REQUIRES = 16;
    public static readonly EQUATION = 17;
    public static readonly TYPESTATE = 18;
    public static readonly STATES = 19;
    public static readonly INITIAL = 20;
    public static readonly TERMINAL = 21;
    public static readonly OPERATIONS = 22;
    public static readonly INVARIANT = 23;
    public static readonly SESSION = 24;
    public static readonly PARTICIPANTS = 25;
    public static readonly SEND = 26;
    public static readonly SEQ = 27;
    public static readonly BRANCH = 28;
    public static readonly LOOP = 29;
    public static readonly CONTINUE = 30;
    public static readonly DONE = 31;
    public static readonly CASE = 32;
    public static readonly ROLE = 33;
    public static readonly RECV = 34;
    public static readonly SELECT = 35;
    public static readonly OFFER = 36;
    public static readonly CONJUGATE = 37;
    public static readonly PROJECT = 38;
    public static readonly FOR = 39;
    public static readonly AS = 40;
    public static readonly COMPOSITION = 41;
    public static readonly REFINEMENT = 42;
    public static readonly ABSTRACT = 43;
    public static readonly CONCRETE = 44;
    public static readonly ABSTRACTION = 45;
    public static readonly GLUING = 46;
    public static readonly INPUTS = 47;
    public static readonly ACTIONS = 48;
    public static readonly SILENT = 49;
    public static readonly ADAPTER = 50;
    public static readonly MODULE = 51;
    public static readonly PROVIDES = 52;
    public static readonly EXTERNAL = 53;
    public static readonly CONSTRAINT = 54;
    public static readonly SATISFIES = 55;
    public static readonly VARIABLES = 56;
    public static readonly IMPLIES = 57;
    public static readonly OR = 58;
    public static readonly AND = 59;
    public static readonly NOT = 60;
    public static readonly TRUE = 61;
    public static readonly FALSE = 62;
    public static readonly IN = 63;
    public static readonly IS = 64;
    public static readonly BELONGS = 65;
    public static readonly TO = 66;
    public static readonly DISTINCT = 67;
    public static readonly EMPTY = 68;
    public static readonly NONEMPTY = 69;
    public static readonly STARTS_WITH = 70;
    public static readonly MATCHES = 71;
    public static readonly REACHABLE = 72;
    public static readonly DEADLOCK_FREE = 73;
    public static readonly PROGRESS = 74;
    public static readonly TERMINATES = 75;
    public static readonly FORALL = 76;
    public static readonly EXISTS = 77;
    public static readonly MATCH = 78;
    public static readonly ELSE = 79;
    public static readonly INPUT = 80;
    public static readonly NEXT = 81;
    public static readonly OUTPUT = 82;
    public static readonly SIZE = 83;
    public static readonly LENGTH = 84;
    public static readonly CONCAT = 85;
    public static readonly YIELD = 86;
    public static readonly CONST = 87;
    public static readonly PICK = 88;
    public static readonly NEVER = 89;
    public static readonly UNIT = 90;
    public static readonly BOOL = 91;
    public static readonly INT = 92;
    public static readonly STRING_TYPE = 93;
    public static readonly LITERAL = 94;
    public static readonly REF = 95;
    public static readonly PRODUCT = 96;
    public static readonly SUM = 97;
    public static readonly INTERSECT = 98;
    public static readonly RELATION = 99;
    public static readonly LIST = 100;
    public static readonly SET = 101;
    public static readonly MAP = 102;
    public static readonly RECORD = 103;
    public static readonly RESULT = 104;
    public static readonly MIN_LENGTH = 105;
    public static readonly MAX_LENGTH = 106;
    public static readonly MIN_SIZE = 107;
    public static readonly MAX_SIZE = 108;
    public static readonly ARROW = 109;
    public static readonly NEQ = 110;
    public static readonly LTE = 111;
    public static readonly GTE = 112;
    public static readonly DOT = 113;
    public static readonly COMMA = 114;
    public static readonly COLON = 115;
    public static readonly EQ = 116;
    public static readonly LT = 117;
    public static readonly GT = 118;
    public static readonly PLUS = 119;
    public static readonly MINUS = 120;
    public static readonly STAR = 121;
    public static readonly LPAREN = 122;
    public static readonly RPAREN = 123;
    public static readonly LBRACK = 124;
    public static readonly RBRACK = 125;
    public static readonly LBRACE = 126;
    public static readonly RBRACE = 127;
    public static readonly STRING = 128;
    public static readonly UINT = 129;
    public static readonly IDENT = 130;
    public static readonly HASH_COMMENT = 131;
    public static readonly BLOCK_COMMENT = 132;
    public static readonly WS = 133;
    public static readonly RULE_program = 0;
    public static readonly RULE_importDecl = 1;
    public static readonly RULE_wildcardReference = 2;
    public static readonly RULE_declaration = 3;
    public static readonly RULE_metadata = 4;
    public static readonly RULE_name = 5;
    public static readonly RULE_reference = 6;
    public static readonly RULE_typeDecl = 7;
    public static readonly RULE_parameter = 8;
    public static readonly RULE_typeExpr = 9;
    public static readonly RULE_typeAtom = 10;
    public static readonly RULE_field = 11;
    public static readonly RULE_names = 12;
    public static readonly RULE_terms = 13;
    public static readonly RULE_lengthBounds = 14;
    public static readonly RULE_sizeBounds = 15;
    public static readonly RULE_operation = 16;
    public static readonly RULE_context = 17;
    public static readonly RULE_namedRef = 18;
    public static readonly RULE_equation = 19;
    public static readonly RULE_typestate = 20;
    public static readonly RULE_session = 21;
    public static readonly RULE_globalSteps = 22;
    public static readonly RULE_globalStep = 23;
    public static readonly RULE_globalCase = 24;
    public static readonly RULE_role = 25;
    public static readonly RULE_localSteps = 26;
    public static readonly RULE_localStep = 27;
    public static readonly RULE_localCase = 28;
    public static readonly RULE_composition = 29;
    public static readonly RULE_refinement = 30;
    public static readonly RULE_gluing = 31;
    public static readonly RULE_inputGluing = 32;
    public static readonly RULE_actions = 33;
    public static readonly RULE_moduleDecl = 34;
    public static readonly RULE_moduleMember = 35;
    public static readonly RULE_moduleRequires = 36;
    public static readonly RULE_moduleProvides = 37;
    public static readonly RULE_externalModule = 38;
    public static readonly RULE_constraint = 39;
    public static readonly RULE_predicateDecl = 40;
    public static readonly RULE_satisfiesClause = 41;
    public static readonly RULE_predicateCall = 42;
    public static readonly RULE_predicate = 43;
    public static readonly RULE_disjunction = 44;
    public static readonly RULE_conjunction = 45;
    public static readonly RULE_negation = 46;
    public static readonly RULE_predicateAtom = 47;
    public static readonly RULE_comparison = 48;
    public static readonly RULE_quantifier = 49;
    public static readonly RULE_binder = 50;
    public static readonly RULE_matchExpr = 51;
    public static readonly RULE_matchCase = 52;
    public static readonly RULE_requiresCall = 53;
    public static readonly RULE_binding = 54;
    public static readonly RULE_bindingValue = 55;
    public static readonly RULE_term = 56;
    public static readonly RULE_additive = 57;
    public static readonly RULE_multiplicative = 58;
    public static readonly RULE_unary = 59;
    public static readonly RULE_termAtom = 60;
    public static readonly RULE_projection = 61;
    public static readonly RULE_encodedValue = 62;
    public static readonly RULE_values = 63;
    public static readonly RULE_scalar = 64;
    public static readonly RULE_signedScalar = 65;
    public static readonly RULE_integer = 66;

    public static readonly literalNames = [
        null, "'description'", "'predicate'", "'transitive_closure'", "'behavior_graph'", 
        "'filter'", "'self'", "'null'", "'from'", "'import'", "'type'", 
        "'where'", "'end'", "'operation'", "'context'", "'state'", "'requires'", 
        "'equation'", "'typestate'", "'states'", "'initial'", "'terminal'", 
        "'operations'", "'invariant'", "'session'", "'participants'", "'send'", 
        "'seq'", "'branch'", "'loop'", "'continue'", "'done'", "'case'", 
        "'role'", "'recv'", "'select'", "'offer'", "'conjugate'", "'project'", 
        "'for'", "'as'", "'composition'", "'refinement'", "'abstract'", 
        "'concrete'", "'abstraction'", "'gluing'", "'inputs'", "'actions'", 
        "'silent'", "'adapter'", "'module'", "'provides'", "'external'", 
        "'constraint'", "'satisfies'", "'variables'", "'implies'", "'or'", 
        "'and'", "'not'", "'true'", "'false'", "'in'", "'is'", "'belongs'", 
        "'to'", "'distinct'", "'empty'", "'nonempty'", "'starts_with'", 
        "'matches'", "'reachable'", "'deadlock_free'", "'progress'", "'terminates'", 
        "'forall'", "'exists'", "'match'", "'else'", "'input'", "'next'", 
        "'output'", "'size'", "'length'", "'concat'", "'yield'", "'const'", 
        "'pick'", "'never'", "'unit'", "'bool'", "'int'", "'string'", "'literal'", 
        "'ref'", "'product'", "'sum'", "'intersect'", "'relation'", "'list'", 
        "'set'", "'map'", "'record'", "'result'", "'minLength'", "'maxLength'", 
        "'minSize'", "'maxSize'", "'->'", "'!='", "'<='", "'>='", "'.'", 
        "','", "':'", "'='", "'<'", "'>'", "'+'", "'-'", "'*'", "'('", "')'", 
        "'['", "']'", "'{'", "'}'"
    ];

    public static readonly symbolicNames = [
        null, "DESCRIPTION", "PREDICATE", "TRANSITIVE_CLOSURE", "BEHAVIOR_GRAPH", 
        "FILTER", "SELF", "NULL", "FROM", "IMPORT", "TYPE", "WHERE", "END", 
        "OPERATION", "CONTEXT", "STATE", "REQUIRES", "EQUATION", "TYPESTATE", 
        "STATES", "INITIAL", "TERMINAL", "OPERATIONS", "INVARIANT", "SESSION", 
        "PARTICIPANTS", "SEND", "SEQ", "BRANCH", "LOOP", "CONTINUE", "DONE", 
        "CASE", "ROLE", "RECV", "SELECT", "OFFER", "CONJUGATE", "PROJECT", 
        "FOR", "AS", "COMPOSITION", "REFINEMENT", "ABSTRACT", "CONCRETE", 
        "ABSTRACTION", "GLUING", "INPUTS", "ACTIONS", "SILENT", "ADAPTER", 
        "MODULE", "PROVIDES", "EXTERNAL", "CONSTRAINT", "SATISFIES", "VARIABLES", 
        "IMPLIES", "OR", "AND", "NOT", "TRUE", "FALSE", "IN", "IS", "BELONGS", 
        "TO", "DISTINCT", "EMPTY", "NONEMPTY", "STARTS_WITH", "MATCHES", 
        "REACHABLE", "DEADLOCK_FREE", "PROGRESS", "TERMINATES", "FORALL", 
        "EXISTS", "MATCH", "ELSE", "INPUT", "NEXT", "OUTPUT", "SIZE", "LENGTH", 
        "CONCAT", "YIELD", "CONST", "PICK", "NEVER", "UNIT", "BOOL", "INT", 
        "STRING_TYPE", "LITERAL", "REF", "PRODUCT", "SUM", "INTERSECT", 
        "RELATION", "LIST", "SET", "MAP", "RECORD", "RESULT", "MIN_LENGTH", 
        "MAX_LENGTH", "MIN_SIZE", "MAX_SIZE", "ARROW", "NEQ", "LTE", "GTE", 
        "DOT", "COMMA", "COLON", "EQ", "LT", "GT", "PLUS", "MINUS", "STAR", 
        "LPAREN", "RPAREN", "LBRACK", "RBRACK", "LBRACE", "RBRACE", "STRING", 
        "UINT", "IDENT", "HASH_COMMENT", "BLOCK_COMMENT", "WS"
    ];
    public static readonly ruleNames = [
        "program", "importDecl", "wildcardReference", "declaration", "metadata", 
        "name", "reference", "typeDecl", "parameter", "typeExpr", "typeAtom", 
        "field", "names", "terms", "lengthBounds", "sizeBounds", "operation", 
        "context", "namedRef", "equation", "typestate", "session", "globalSteps", 
        "globalStep", "globalCase", "role", "localSteps", "localStep", "localCase", 
        "composition", "refinement", "gluing", "inputGluing", "actions", 
        "moduleDecl", "moduleMember", "moduleRequires", "moduleProvides", 
        "externalModule", "constraint", "predicateDecl", "satisfiesClause", 
        "predicateCall", "predicate", "disjunction", "conjunction", "negation", 
        "predicateAtom", "comparison", "quantifier", "binder", "matchExpr", 
        "matchCase", "requiresCall", "binding", "bindingValue", "term", 
        "additive", "multiplicative", "unary", "termAtom", "projection", 
        "encodedValue", "values", "scalar", "signedScalar", "integer",
    ];

    public get grammarFileName(): string { return "Unvibe.g4"; }
    public get literalNames(): (string | null)[] { return UnvibeParser.literalNames; }
    public get symbolicNames(): (string | null)[] { return UnvibeParser.symbolicNames; }
    public get ruleNames(): string[] { return UnvibeParser.ruleNames; }
    public get serializedATN(): number[] { return UnvibeParser._serializedATN; }

    protected createFailedPredicateException(predicate?: string, message?: string): antlr.FailedPredicateException {
        return new antlr.FailedPredicateException(this, predicate, message);
    }

    public constructor(input: antlr.TokenStream) {
        super(input);
        this.interpreter = new antlr.ParserATNSimulator(this, UnvibeParser._ATN, UnvibeParser.decisionsToDFA, new antlr.PredictionContextCache());
    }
    public program(): ProgramContext {
        let localContext = new ProgramContext(this.context, this.state);
        this.enterRule(localContext, 0, UnvibeParser.RULE_program);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 144;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 1 || _la === 9 || _la === 51 || _la === 53) {
                {
                this.state = 142;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.IMPORT:
                    {
                    this.state = 134;
                    this.importDecl();
                    }
                    break;
                case UnvibeParser.DESCRIPTION:
                case UnvibeParser.MODULE:
                case UnvibeParser.EXTERNAL:
                    {
                    this.state = 136;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 1) {
                        {
                        this.state = 135;
                        this.metadata();
                        }
                    }

                    this.state = 140;
                    this.errorHandler.sync(this);
                    switch (this.tokenStream.LA(1)) {
                    case UnvibeParser.MODULE:
                        {
                        this.state = 138;
                        this.moduleDecl();
                        }
                        break;
                    case UnvibeParser.EXTERNAL:
                        {
                        this.state = 139;
                        this.externalModule();
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                this.state = 146;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 147;
            this.match(UnvibeParser.EOF);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public importDecl(): ImportDeclContext {
        let localContext = new ImportDeclContext(this.context, this.state);
        this.enterRule(localContext, 2, UnvibeParser.RULE_importDecl);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 149;
            this.match(UnvibeParser.IMPORT);
            this.state = 152;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 4, this.context) ) {
            case 1:
                {
                this.state = 150;
                this.match(UnvibeParser.STRING);
                }
                break;
            case 2:
                {
                this.state = 151;
                this.wildcardReference();
                }
                break;
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public wildcardReference(): WildcardReferenceContext {
        let localContext = new WildcardReferenceContext(this.context, this.state);
        this.enterRule(localContext, 4, UnvibeParser.RULE_wildcardReference);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 154;
            this.name();
            this.state = 155;
            this.match(UnvibeParser.DOT);
            this.state = 156;
            this.match(UnvibeParser.STAR);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public declaration(): DeclarationContext {
        let localContext = new DeclarationContext(this.context, this.state);
        this.enterRule(localContext, 6, UnvibeParser.RULE_declaration);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 159;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 1) {
                {
                this.state = 158;
                this.metadata();
                }
            }

            this.state = 170;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.TYPE:
                {
                this.state = 161;
                this.typeDecl();
                }
                break;
            case UnvibeParser.OPERATION:
                {
                this.state = 162;
                this.operation();
                }
                break;
            case UnvibeParser.TYPESTATE:
                {
                this.state = 163;
                this.typestate();
                }
                break;
            case UnvibeParser.SESSION:
                {
                this.state = 164;
                this.session();
                }
                break;
            case UnvibeParser.ROLE:
                {
                this.state = 165;
                this.role();
                }
                break;
            case UnvibeParser.COMPOSITION:
                {
                this.state = 166;
                this.composition();
                }
                break;
            case UnvibeParser.REFINEMENT:
                {
                this.state = 167;
                this.refinement();
                }
                break;
            case UnvibeParser.CONSTRAINT:
                {
                this.state = 168;
                this.constraint();
                }
                break;
            case UnvibeParser.PREDICATE:
                {
                this.state = 169;
                this.predicateDecl();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public metadata(): MetadataContext {
        let localContext = new MetadataContext(this.context, this.state);
        this.enterRule(localContext, 8, UnvibeParser.RULE_metadata);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 172;
            this.match(UnvibeParser.DESCRIPTION);
            this.state = 173;
            this.match(UnvibeParser.STRING);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public name(): NameContext {
        let localContext = new NameContext(this.context, this.state);
        this.enterRule(localContext, 10, UnvibeParser.RULE_name);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 175;
            _la = this.tokenStream.LA(1);
            if(!(_la === 128 || _la === 130)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public reference(): ReferenceContext {
        let localContext = new ReferenceContext(this.context, this.state);
        this.enterRule(localContext, 12, UnvibeParser.RULE_reference);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 177;
            this.name();
            this.state = 182;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 7, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 178;
                    this.match(UnvibeParser.DOT);
                    this.state = 179;
                    this.name();
                    }
                    }
                }
                this.state = 184;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 7, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeDecl(): TypeDeclContext {
        let localContext = new TypeDeclContext(this.context, this.state);
        this.enterRule(localContext, 14, UnvibeParser.RULE_typeDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 185;
            this.match(UnvibeParser.TYPE);
            this.state = 186;
            this.name();
            this.state = 198;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 9, this.context) ) {
            case 1:
                {
                this.state = 187;
                this.match(UnvibeParser.LPAREN);
                this.state = 188;
                this.parameter();
                this.state = 193;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 114) {
                    {
                    {
                    this.state = 189;
                    this.match(UnvibeParser.COMMA);
                    this.state = 190;
                    this.parameter();
                    }
                    }
                    this.state = 195;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 196;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            }
            this.state = 200;
            this.typeExpr();
            this.state = 203;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 11) {
                {
                this.state = 201;
                this.match(UnvibeParser.WHERE);
                this.state = 202;
                this.predicate();
                }
            }

            this.state = 208;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 55) {
                {
                {
                this.state = 205;
                this.satisfiesClause();
                }
                }
                this.state = 210;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 211;
            this.match(UnvibeParser.END);
            this.state = 212;
            this.match(UnvibeParser.TYPE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public parameter(): ParameterContext {
        let localContext = new ParameterContext(this.context, this.state);
        this.enterRule(localContext, 16, UnvibeParser.RULE_parameter);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 214;
            this.match(UnvibeParser.IDENT);
            this.state = 215;
            this.match(UnvibeParser.COLON);
            this.state = 216;
            this.typeExpr();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeExpr(): TypeExprContext {
        let localContext = new TypeExprContext(this.context, this.state);
        this.enterRule(localContext, 18, UnvibeParser.RULE_typeExpr);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 218;
            this.typeAtom();
            this.state = 225;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 113) {
                {
                this.state = 219;
                this.match(UnvibeParser.DOT);
                this.state = 220;
                this.match(UnvibeParser.PICK);
                this.state = 221;
                this.match(UnvibeParser.LPAREN);
                this.state = 222;
                this.names();
                this.state = 223;
                this.match(UnvibeParser.RPAREN);
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typeAtom(): TypeAtomContext {
        let localContext = new TypeAtomContext(this.context, this.state);
        this.enterRule(localContext, 20, UnvibeParser.RULE_typeAtom);
        let _la: number;
        try {
            this.state = 330;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.NEVER:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 227;
                this.match(UnvibeParser.NEVER);
                }
                break;
            case UnvibeParser.UNIT:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 228;
                this.match(UnvibeParser.UNIT);
                }
                break;
            case UnvibeParser.BOOL:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 229;
                this.match(UnvibeParser.BOOL);
                }
                break;
            case UnvibeParser.INT:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 230;
                this.match(UnvibeParser.INT);
                }
                break;
            case UnvibeParser.STRING_TYPE:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 231;
                this.match(UnvibeParser.STRING_TYPE);
                }
                break;
            case UnvibeParser.LITERAL:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 232;
                this.match(UnvibeParser.LITERAL);
                this.state = 233;
                this.signedScalar();
                }
                break;
            case UnvibeParser.REF:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 234;
                this.match(UnvibeParser.REF);
                this.state = 235;
                this.reference();
                }
                break;
            case UnvibeParser.STRING:
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 236;
                this.reference();
                this.state = 241;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 13, this.context) ) {
                case 1:
                    {
                    this.state = 237;
                    this.match(UnvibeParser.LPAREN);
                    this.state = 238;
                    this.terms();
                    this.state = 239;
                    this.match(UnvibeParser.RPAREN);
                    }
                    break;
                }
                }
                break;
            case UnvibeParser.PRODUCT:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 243;
                this.match(UnvibeParser.PRODUCT);
                this.state = 247;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 128 || _la === 130) {
                    {
                    {
                    this.state = 244;
                    this.field();
                    }
                    }
                    this.state = 249;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 250;
                this.match(UnvibeParser.END);
                this.state = 251;
                this.match(UnvibeParser.PRODUCT);
                }
                break;
            case UnvibeParser.SUM:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 252;
                this.match(UnvibeParser.SUM);
                this.state = 254;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 253;
                    this.field();
                    }
                    }
                    this.state = 256;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 128 || _la === 130);
                this.state = 258;
                this.match(UnvibeParser.END);
                this.state = 259;
                this.match(UnvibeParser.SUM);
                }
                break;
            case UnvibeParser.INTERSECT:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 261;
                this.match(UnvibeParser.INTERSECT);
                this.state = 262;
                this.typeExpr();
                this.state = 265;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 263;
                    this.match(UnvibeParser.COMMA);
                    this.state = 264;
                    this.typeExpr();
                    }
                    }
                    this.state = 267;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 114);
                this.state = 269;
                this.match(UnvibeParser.END);
                this.state = 270;
                this.match(UnvibeParser.INTERSECT);
                }
                break;
            case UnvibeParser.RELATION:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 272;
                this.match(UnvibeParser.RELATION);
                this.state = 273;
                this.typeExpr();
                this.state = 274;
                this.match(UnvibeParser.WHERE);
                this.state = 275;
                this.predicate();
                this.state = 276;
                this.match(UnvibeParser.END);
                this.state = 277;
                this.match(UnvibeParser.RELATION);
                }
                break;
            case UnvibeParser.LIST:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 279;
                this.match(UnvibeParser.LIST);
                this.state = 280;
                this.match(UnvibeParser.LBRACK);
                this.state = 281;
                this.typeExpr();
                this.state = 284;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 114) {
                    {
                    this.state = 282;
                    this.match(UnvibeParser.COMMA);
                    this.state = 283;
                    this.lengthBounds();
                    }
                }

                this.state = 286;
                this.match(UnvibeParser.RBRACK);
                }
                break;
            case UnvibeParser.SET:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 288;
                this.match(UnvibeParser.SET);
                this.state = 289;
                this.match(UnvibeParser.LBRACK);
                this.state = 290;
                this.typeExpr();
                this.state = 293;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 114) {
                    {
                    this.state = 291;
                    this.match(UnvibeParser.COMMA);
                    this.state = 292;
                    this.sizeBounds();
                    }
                }

                this.state = 295;
                this.match(UnvibeParser.RBRACK);
                }
                break;
            case UnvibeParser.MAP:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 297;
                this.match(UnvibeParser.MAP);
                this.state = 298;
                this.match(UnvibeParser.LBRACK);
                this.state = 299;
                this.typeExpr();
                this.state = 300;
                this.match(UnvibeParser.COMMA);
                this.state = 301;
                this.typeExpr();
                this.state = 304;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 114) {
                    {
                    this.state = 302;
                    this.match(UnvibeParser.COMMA);
                    this.state = 303;
                    this.sizeBounds();
                    }
                }

                this.state = 306;
                this.match(UnvibeParser.RBRACK);
                }
                break;
            case UnvibeParser.RECORD:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 308;
                this.match(UnvibeParser.RECORD);
                this.state = 309;
                this.match(UnvibeParser.LBRACK);
                this.state = 310;
                this.typeExpr();
                this.state = 311;
                this.match(UnvibeParser.COMMA);
                this.state = 312;
                this.typeExpr();
                this.state = 315;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 114) {
                    {
                    this.state = 313;
                    this.match(UnvibeParser.COMMA);
                    this.state = 314;
                    this.sizeBounds();
                    }
                }

                this.state = 317;
                this.match(UnvibeParser.RBRACK);
                }
                break;
            case UnvibeParser.RESULT:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 319;
                this.match(UnvibeParser.RESULT);
                this.state = 320;
                this.match(UnvibeParser.LBRACK);
                this.state = 321;
                this.typeExpr();
                this.state = 322;
                this.match(UnvibeParser.COMMA);
                this.state = 323;
                this.typeExpr();
                this.state = 324;
                this.match(UnvibeParser.RBRACK);
                }
                break;
            case UnvibeParser.LPAREN:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 326;
                this.match(UnvibeParser.LPAREN);
                this.state = 327;
                this.typeExpr();
                this.state = 328;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public field(): FieldContext {
        let localContext = new FieldContext(this.context, this.state);
        this.enterRule(localContext, 22, UnvibeParser.RULE_field);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 332;
            this.name();
            this.state = 333;
            this.match(UnvibeParser.COLON);
            this.state = 334;
            this.typeExpr();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public names(): NamesContext {
        let localContext = new NamesContext(this.context, this.state);
        this.enterRule(localContext, 24, UnvibeParser.RULE_names);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 336;
            this.name();
            this.state = 341;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 114) {
                {
                {
                this.state = 337;
                this.match(UnvibeParser.COMMA);
                this.state = 338;
                this.name();
                }
                }
                this.state = 343;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public terms(): TermsContext {
        let localContext = new TermsContext(this.context, this.state);
        this.enterRule(localContext, 26, UnvibeParser.RULE_terms);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 344;
            this.term();
            this.state = 349;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 114) {
                {
                {
                this.state = 345;
                this.match(UnvibeParser.COMMA);
                this.state = 346;
                this.term();
                }
                }
                this.state = 351;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public lengthBounds(): LengthBoundsContext {
        let localContext = new LengthBoundsContext(this.context, this.state);
        this.enterRule(localContext, 28, UnvibeParser.RULE_lengthBounds);
        let _la: number;
        try {
            this.state = 364;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.MIN_LENGTH:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 352;
                this.match(UnvibeParser.MIN_LENGTH);
                this.state = 353;
                this.match(UnvibeParser.EQ);
                this.state = 354;
                this.match(UnvibeParser.UINT);
                this.state = 359;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 114) {
                    {
                    this.state = 355;
                    this.match(UnvibeParser.COMMA);
                    this.state = 356;
                    this.match(UnvibeParser.MAX_LENGTH);
                    this.state = 357;
                    this.match(UnvibeParser.EQ);
                    this.state = 358;
                    this.match(UnvibeParser.UINT);
                    }
                }

                }
                break;
            case UnvibeParser.MAX_LENGTH:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 361;
                this.match(UnvibeParser.MAX_LENGTH);
                this.state = 362;
                this.match(UnvibeParser.EQ);
                this.state = 363;
                this.match(UnvibeParser.UINT);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public sizeBounds(): SizeBoundsContext {
        let localContext = new SizeBoundsContext(this.context, this.state);
        this.enterRule(localContext, 30, UnvibeParser.RULE_sizeBounds);
        let _la: number;
        try {
            this.state = 378;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.MIN_SIZE:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 366;
                this.match(UnvibeParser.MIN_SIZE);
                this.state = 367;
                this.match(UnvibeParser.EQ);
                this.state = 368;
                this.match(UnvibeParser.UINT);
                this.state = 373;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 114) {
                    {
                    this.state = 369;
                    this.match(UnvibeParser.COMMA);
                    this.state = 370;
                    this.match(UnvibeParser.MAX_SIZE);
                    this.state = 371;
                    this.match(UnvibeParser.EQ);
                    this.state = 372;
                    this.match(UnvibeParser.UINT);
                    }
                }

                }
                break;
            case UnvibeParser.MAX_SIZE:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 375;
                this.match(UnvibeParser.MAX_SIZE);
                this.state = 376;
                this.match(UnvibeParser.EQ);
                this.state = 377;
                this.match(UnvibeParser.UINT);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public operation(): OperationContext {
        let localContext = new OperationContext(this.context, this.state);
        this.enterRule(localContext, 32, UnvibeParser.RULE_operation);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 380;
            this.match(UnvibeParser.OPERATION);
            this.state = 381;
            this.name();
            this.state = 383;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 14) {
                {
                this.state = 382;
                this.parseContext();
                }
            }

            this.state = 388;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 80) {
                {
                this.state = 385;
                this.match(UnvibeParser.INPUT);
                this.state = 386;
                this.match(UnvibeParser.COLON);
                this.state = 387;
                this.typeExpr();
                }
            }

            this.state = 393;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 81) {
                {
                this.state = 390;
                this.match(UnvibeParser.NEXT);
                this.state = 391;
                this.match(UnvibeParser.COLON);
                this.state = 392;
                this.typeExpr();
                }
            }

            this.state = 398;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 82) {
                {
                this.state = 395;
                this.match(UnvibeParser.OUTPUT);
                this.state = 396;
                this.match(UnvibeParser.COLON);
                this.state = 397;
                this.typeExpr();
                }
            }

            this.state = 401;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 17) {
                {
                this.state = 400;
                this.equation();
                }
            }

            this.state = 406;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 55) {
                {
                {
                this.state = 403;
                this.satisfiesClause();
                }
                }
                this.state = 408;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 409;
            this.match(UnvibeParser.END);
            this.state = 410;
            this.match(UnvibeParser.OPERATION);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public parseContext(): ContextContext {
        let localContext = new ContextContext(this.context, this.state);
        this.enterRule(localContext, 34, UnvibeParser.RULE_context);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 412;
            this.match(UnvibeParser.CONTEXT);
            this.state = 416;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 15) {
                {
                this.state = 413;
                this.match(UnvibeParser.STATE);
                this.state = 414;
                this.match(UnvibeParser.COLON);
                this.state = 415;
                this.typeExpr();
                }
            }

            this.state = 421;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 128 || _la === 130) {
                {
                {
                this.state = 418;
                this.field();
                }
                }
                this.state = 423;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 433;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 16) {
                {
                this.state = 424;
                this.match(UnvibeParser.REQUIRES);
                this.state = 428;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 128 || _la === 130) {
                    {
                    {
                    this.state = 425;
                    this.namedRef();
                    }
                    }
                    this.state = 430;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                this.state = 431;
                this.match(UnvibeParser.END);
                this.state = 432;
                this.match(UnvibeParser.REQUIRES);
                }
            }

            this.state = 435;
            this.match(UnvibeParser.END);
            this.state = 436;
            this.match(UnvibeParser.CONTEXT);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public namedRef(): NamedRefContext {
        let localContext = new NamedRefContext(this.context, this.state);
        this.enterRule(localContext, 36, UnvibeParser.RULE_namedRef);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 438;
            this.name();
            this.state = 439;
            this.match(UnvibeParser.COLON);
            this.state = 440;
            this.reference();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public equation(): EquationContext {
        let localContext = new EquationContext(this.context, this.state);
        this.enterRule(localContext, 38, UnvibeParser.RULE_equation);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 442;
            this.match(UnvibeParser.EQUATION);
            this.state = 443;
            this.predicate();
            this.state = 444;
            this.match(UnvibeParser.END);
            this.state = 445;
            this.match(UnvibeParser.EQUATION);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public typestate(): TypestateContext {
        let localContext = new TypestateContext(this.context, this.state);
        this.enterRule(localContext, 40, UnvibeParser.RULE_typestate);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 447;
            this.match(UnvibeParser.TYPESTATE);
            this.state = 448;
            this.name();
            this.state = 449;
            this.match(UnvibeParser.STATES);
            this.state = 450;
            this.match(UnvibeParser.COLON);
            this.state = 451;
            this.typeExpr();
            this.state = 452;
            this.match(UnvibeParser.INITIAL);
            this.state = 453;
            this.match(UnvibeParser.COLON);
            this.state = 454;
            this.typeExpr();
            this.state = 458;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 21) {
                {
                this.state = 455;
                this.match(UnvibeParser.TERMINAL);
                this.state = 456;
                this.match(UnvibeParser.COLON);
                this.state = 457;
                this.typeExpr();
                }
            }

            this.state = 460;
            this.match(UnvibeParser.OPERATIONS);
            this.state = 464;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 128 || _la === 130) {
                {
                {
                this.state = 461;
                this.namedRef();
                }
                }
                this.state = 466;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 467;
            this.match(UnvibeParser.END);
            this.state = 468;
            this.match(UnvibeParser.OPERATIONS);
            this.state = 474;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 23) {
                {
                this.state = 469;
                this.match(UnvibeParser.INVARIANT);
                this.state = 470;
                this.predicate();
                this.state = 471;
                this.match(UnvibeParser.END);
                this.state = 472;
                this.match(UnvibeParser.INVARIANT);
                }
            }

            this.state = 479;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 55) {
                {
                {
                this.state = 476;
                this.satisfiesClause();
                }
                }
                this.state = 481;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 482;
            this.match(UnvibeParser.END);
            this.state = 483;
            this.match(UnvibeParser.TYPESTATE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public session(): SessionContext {
        let localContext = new SessionContext(this.context, this.state);
        this.enterRule(localContext, 42, UnvibeParser.RULE_session);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 485;
            this.match(UnvibeParser.SESSION);
            this.state = 486;
            this.name();
            this.state = 487;
            this.match(UnvibeParser.PARTICIPANTS);
            this.state = 488;
            this.names();
            this.state = 489;
            this.globalSteps();
            this.state = 493;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 55) {
                {
                {
                this.state = 490;
                this.satisfiesClause();
                }
                }
                this.state = 495;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 496;
            this.match(UnvibeParser.END);
            this.state = 497;
            this.match(UnvibeParser.SESSION);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public globalSteps(): GlobalStepsContext {
        let localContext = new GlobalStepsContext(this.context, this.state);
        this.enterRule(localContext, 44, UnvibeParser.RULE_globalSteps);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 500;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 499;
                this.globalStep();
                }
                }
                this.state = 502;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4227858432) !== 0));
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public globalStep(): GlobalStepContext {
        let localContext = new GlobalStepContext(this.context, this.state);
        this.enterRule(localContext, 46, UnvibeParser.RULE_globalStep);
        let _la: number;
        try {
            this.state = 534;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.SEND:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 504;
                this.match(UnvibeParser.SEND);
                this.state = 505;
                this.name();
                this.state = 506;
                this.match(UnvibeParser.ARROW);
                this.state = 507;
                this.name();
                this.state = 508;
                this.match(UnvibeParser.COLON);
                this.state = 509;
                this.reference();
                }
                break;
            case UnvibeParser.SEQ:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 511;
                this.match(UnvibeParser.SEQ);
                this.state = 512;
                this.globalSteps();
                this.state = 513;
                this.match(UnvibeParser.END);
                this.state = 514;
                this.match(UnvibeParser.SEQ);
                }
                break;
            case UnvibeParser.BRANCH:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 516;
                this.match(UnvibeParser.BRANCH);
                this.state = 517;
                this.name();
                this.state = 519;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 518;
                    this.globalCase();
                    }
                    }
                    this.state = 521;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 32);
                this.state = 523;
                this.match(UnvibeParser.END);
                this.state = 524;
                this.match(UnvibeParser.BRANCH);
                }
                break;
            case UnvibeParser.LOOP:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 526;
                this.match(UnvibeParser.LOOP);
                this.state = 527;
                this.name();
                this.state = 528;
                this.globalSteps();
                this.state = 529;
                this.match(UnvibeParser.END);
                this.state = 530;
                this.match(UnvibeParser.LOOP);
                }
                break;
            case UnvibeParser.CONTINUE:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 532;
                this.match(UnvibeParser.CONTINUE);
                }
                break;
            case UnvibeParser.DONE:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 533;
                this.match(UnvibeParser.DONE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public globalCase(): GlobalCaseContext {
        let localContext = new GlobalCaseContext(this.context, this.state);
        this.enterRule(localContext, 48, UnvibeParser.RULE_globalCase);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 536;
            this.match(UnvibeParser.CASE);
            this.state = 537;
            this.name();
            this.state = 538;
            this.globalSteps();
            this.state = 539;
            this.match(UnvibeParser.END);
            this.state = 540;
            this.match(UnvibeParser.CASE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public role(): RoleContext {
        let localContext = new RoleContext(this.context, this.state);
        this.enterRule(localContext, 50, UnvibeParser.RULE_role);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 542;
            this.match(UnvibeParser.ROLE);
            this.state = 543;
            this.name();
            this.state = 552;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.SEND:
            case UnvibeParser.SEQ:
            case UnvibeParser.LOOP:
            case UnvibeParser.CONTINUE:
            case UnvibeParser.DONE:
            case UnvibeParser.RECV:
            case UnvibeParser.SELECT:
            case UnvibeParser.OFFER:
                {
                this.state = 544;
                this.localSteps();
                }
                break;
            case UnvibeParser.CONJUGATE:
                {
                this.state = 545;
                this.match(UnvibeParser.CONJUGATE);
                this.state = 546;
                this.reference();
                }
                break;
            case UnvibeParser.PROJECT:
                {
                this.state = 547;
                this.match(UnvibeParser.PROJECT);
                this.state = 548;
                this.reference();
                this.state = 549;
                this.match(UnvibeParser.FOR);
                this.state = 550;
                this.name();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 557;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 55) {
                {
                {
                this.state = 554;
                this.satisfiesClause();
                }
                }
                this.state = 559;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 560;
            this.match(UnvibeParser.END);
            this.state = 561;
            this.match(UnvibeParser.ROLE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public localSteps(): LocalStepsContext {
        let localContext = new LocalStepsContext(this.context, this.state);
        this.enterRule(localContext, 52, UnvibeParser.RULE_localSteps);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 564;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 563;
                this.localStep();
                }
                }
                this.state = 566;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (((((_la - 26)) & ~0x1F) === 0 && ((1 << (_la - 26)) & 1851) !== 0));
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public localStep(): LocalStepContext {
        let localContext = new LocalStepContext(this.context, this.state);
        this.enterRule(localContext, 54, UnvibeParser.RULE_localStep);
        let _la: number;
        try {
            this.state = 603;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.SEND:
            case UnvibeParser.RECV:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 568;
                _la = this.tokenStream.LA(1);
                if(!(_la === 26 || _la === 34)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 569;
                this.name();
                this.state = 570;
                this.match(UnvibeParser.COLON);
                this.state = 571;
                this.reference();
                }
                break;
            case UnvibeParser.SEQ:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 573;
                this.match(UnvibeParser.SEQ);
                this.state = 574;
                this.localSteps();
                this.state = 575;
                this.match(UnvibeParser.END);
                this.state = 576;
                this.match(UnvibeParser.SEQ);
                }
                break;
            case UnvibeParser.SELECT:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 578;
                this.match(UnvibeParser.SELECT);
                this.state = 580;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 579;
                    this.localCase();
                    }
                    }
                    this.state = 582;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 32);
                this.state = 584;
                this.match(UnvibeParser.END);
                this.state = 585;
                this.match(UnvibeParser.SELECT);
                }
                break;
            case UnvibeParser.OFFER:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 587;
                this.match(UnvibeParser.OFFER);
                this.state = 589;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 588;
                    this.localCase();
                    }
                    }
                    this.state = 591;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 32);
                this.state = 593;
                this.match(UnvibeParser.END);
                this.state = 594;
                this.match(UnvibeParser.OFFER);
                }
                break;
            case UnvibeParser.LOOP:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 596;
                this.match(UnvibeParser.LOOP);
                this.state = 597;
                this.localSteps();
                this.state = 598;
                this.match(UnvibeParser.END);
                this.state = 599;
                this.match(UnvibeParser.LOOP);
                }
                break;
            case UnvibeParser.CONTINUE:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 601;
                this.match(UnvibeParser.CONTINUE);
                }
                break;
            case UnvibeParser.DONE:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 602;
                this.match(UnvibeParser.DONE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public localCase(): LocalCaseContext {
        let localContext = new LocalCaseContext(this.context, this.state);
        this.enterRule(localContext, 56, UnvibeParser.RULE_localCase);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 605;
            this.match(UnvibeParser.CASE);
            this.state = 606;
            this.name();
            this.state = 607;
            this.localSteps();
            this.state = 608;
            this.match(UnvibeParser.END);
            this.state = 609;
            this.match(UnvibeParser.CASE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public composition(): CompositionContext {
        let localContext = new CompositionContext(this.context, this.state);
        this.enterRule(localContext, 58, UnvibeParser.RULE_composition);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 611;
            this.match(UnvibeParser.COMPOSITION);
            this.state = 612;
            this.name();
            this.state = 613;
            this.match(UnvibeParser.SESSION);
            this.state = 614;
            this.match(UnvibeParser.COLON);
            this.state = 615;
            this.reference();
            this.state = 616;
            this.match(UnvibeParser.PARTICIPANTS);
            this.state = 618;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 617;
                this.namedRef();
                }
                }
                this.state = 620;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 128 || _la === 130);
            this.state = 622;
            this.match(UnvibeParser.END);
            this.state = 623;
            this.match(UnvibeParser.PARTICIPANTS);
            this.state = 627;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 55) {
                {
                {
                this.state = 624;
                this.satisfiesClause();
                }
                }
                this.state = 629;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 630;
            this.match(UnvibeParser.END);
            this.state = 631;
            this.match(UnvibeParser.COMPOSITION);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public refinement(): RefinementContext {
        let localContext = new RefinementContext(this.context, this.state);
        this.enterRule(localContext, 60, UnvibeParser.RULE_refinement);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 633;
            this.match(UnvibeParser.REFINEMENT);
            this.state = 634;
            this.name();
            this.state = 635;
            this.match(UnvibeParser.ABSTRACT);
            this.state = 636;
            this.match(UnvibeParser.COLON);
            this.state = 637;
            this.reference();
            this.state = 638;
            this.match(UnvibeParser.CONCRETE);
            this.state = 639;
            this.match(UnvibeParser.COLON);
            this.state = 640;
            this.reference();
            this.state = 641;
            this.gluing();
            this.state = 643;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 47) {
                {
                this.state = 642;
                this.inputGluing();
                }
            }

            this.state = 646;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 48) {
                {
                this.state = 645;
                this.actions();
                }
            }

            this.state = 651;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 55) {
                {
                {
                this.state = 648;
                this.satisfiesClause();
                }
                }
                this.state = 653;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 654;
            this.match(UnvibeParser.END);
            this.state = 655;
            this.match(UnvibeParser.REFINEMENT);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public gluing(): GluingContext {
        let localContext = new GluingContext(this.context, this.state);
        this.enterRule(localContext, 62, UnvibeParser.RULE_gluing);
        try {
            this.state = 667;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.ABSTRACTION:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 657;
                this.match(UnvibeParser.ABSTRACTION);
                this.state = 658;
                this.term();
                this.state = 659;
                this.match(UnvibeParser.END);
                this.state = 660;
                this.match(UnvibeParser.ABSTRACTION);
                }
                break;
            case UnvibeParser.GLUING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 662;
                this.match(UnvibeParser.GLUING);
                this.state = 663;
                this.predicate();
                this.state = 664;
                this.match(UnvibeParser.END);
                this.state = 665;
                this.match(UnvibeParser.GLUING);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public inputGluing(): InputGluingContext {
        let localContext = new InputGluingContext(this.context, this.state);
        this.enterRule(localContext, 64, UnvibeParser.RULE_inputGluing);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 669;
            this.match(UnvibeParser.INPUTS);
            this.state = 670;
            this.predicate();
            this.state = 671;
            this.match(UnvibeParser.END);
            this.state = 672;
            this.match(UnvibeParser.INPUTS);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public actions(): ActionsContext {
        let localContext = new ActionsContext(this.context, this.state);
        this.enterRule(localContext, 66, UnvibeParser.RULE_actions);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 674;
            this.match(UnvibeParser.ACTIONS);
            this.state = 683;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 128 || _la === 130) {
                {
                {
                this.state = 675;
                this.name();
                this.state = 676;
                this.match(UnvibeParser.COLON);
                this.state = 679;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.STRING:
                case UnvibeParser.IDENT:
                    {
                    this.state = 677;
                    this.name();
                    }
                    break;
                case UnvibeParser.SILENT:
                    {
                    this.state = 678;
                    this.match(UnvibeParser.SILENT);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                }
                this.state = 685;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 686;
            this.match(UnvibeParser.END);
            this.state = 687;
            this.match(UnvibeParser.ACTIONS);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public moduleDecl(): ModuleDeclContext {
        let localContext = new ModuleDeclContext(this.context, this.state);
        this.enterRule(localContext, 68, UnvibeParser.RULE_moduleDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 689;
            this.match(UnvibeParser.MODULE);
            this.state = 690;
            this.name();
            this.state = 694;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 17114118) !== 0) || ((((_la - 33)) & ~0x1F) === 0 && ((1 << (_la - 33)) & 6816513) !== 0)) {
                {
                {
                this.state = 691;
                this.moduleMember();
                }
                }
                this.state = 696;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 697;
            this.match(UnvibeParser.END);
            this.state = 698;
            this.match(UnvibeParser.MODULE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public moduleMember(): ModuleMemberContext {
        let localContext = new ModuleMemberContext(this.context, this.state);
        this.enterRule(localContext, 70, UnvibeParser.RULE_moduleMember);
        try {
            this.state = 704;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.DESCRIPTION:
            case UnvibeParser.PREDICATE:
            case UnvibeParser.TYPE:
            case UnvibeParser.OPERATION:
            case UnvibeParser.TYPESTATE:
            case UnvibeParser.SESSION:
            case UnvibeParser.ROLE:
            case UnvibeParser.COMPOSITION:
            case UnvibeParser.REFINEMENT:
            case UnvibeParser.CONSTRAINT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 700;
                this.declaration();
                }
                break;
            case UnvibeParser.REQUIRES:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 701;
                this.moduleRequires();
                }
                break;
            case UnvibeParser.PROVIDES:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 702;
                this.moduleProvides();
                }
                break;
            case UnvibeParser.SATISFIES:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 703;
                this.satisfiesClause();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public moduleRequires(): ModuleRequiresContext {
        let localContext = new ModuleRequiresContext(this.context, this.state);
        this.enterRule(localContext, 72, UnvibeParser.RULE_moduleRequires);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 706;
            this.match(UnvibeParser.REQUIRES);
            this.state = 712;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 712;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 62, this.context) ) {
                case 1:
                    {
                    this.state = 707;
                    this.name();
                    this.state = 708;
                    this.match(UnvibeParser.DOT);
                    this.state = 709;
                    this.name();
                    }
                    break;
                case 2:
                    {
                    this.state = 711;
                    this.wildcardReference();
                    }
                    break;
                }
                }
                this.state = 714;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 128 || _la === 130);
            this.state = 716;
            this.match(UnvibeParser.END);
            this.state = 717;
            this.match(UnvibeParser.REQUIRES);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public moduleProvides(): ModuleProvidesContext {
        let localContext = new ModuleProvidesContext(this.context, this.state);
        this.enterRule(localContext, 74, UnvibeParser.RULE_moduleProvides);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 719;
            this.match(UnvibeParser.PROVIDES);
            this.state = 721;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 720;
                this.name();
                }
                }
                this.state = 723;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 128 || _la === 130);
            this.state = 725;
            this.match(UnvibeParser.END);
            this.state = 726;
            this.match(UnvibeParser.PROVIDES);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public externalModule(): ExternalModuleContext {
        let localContext = new ExternalModuleContext(this.context, this.state);
        this.enterRule(localContext, 76, UnvibeParser.RULE_externalModule);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 728;
            this.match(UnvibeParser.EXTERNAL);
            this.state = 729;
            this.match(UnvibeParser.MODULE);
            this.state = 730;
            this.name();
            this.state = 734;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 17114118) !== 0) || ((((_la - 33)) & ~0x1F) === 0 && ((1 << (_la - 33)) & 6816513) !== 0)) {
                {
                {
                this.state = 731;
                this.moduleMember();
                }
                }
                this.state = 736;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 737;
            this.match(UnvibeParser.ADAPTER);
            this.state = 738;
            this.match(UnvibeParser.COLON);
            this.state = 739;
            this.match(UnvibeParser.STRING);
            this.state = 740;
            this.match(UnvibeParser.END);
            this.state = 741;
            this.match(UnvibeParser.EXTERNAL);
            this.state = 742;
            this.match(UnvibeParser.MODULE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public constraint(): ConstraintContext {
        let localContext = new ConstraintContext(this.context, this.state);
        this.enterRule(localContext, 78, UnvibeParser.RULE_constraint);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 744;
            this.match(UnvibeParser.CONSTRAINT);
            this.state = 745;
            this.name();
            this.state = 746;
            this.match(UnvibeParser.VARIABLES);
            this.state = 750;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 128 || _la === 130) {
                {
                {
                this.state = 747;
                this.field();
                }
                }
                this.state = 752;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 753;
            this.match(UnvibeParser.END);
            this.state = 754;
            this.match(UnvibeParser.VARIABLES);
            this.state = 755;
            this.equation();
            this.state = 756;
            this.match(UnvibeParser.END);
            this.state = 757;
            this.match(UnvibeParser.CONSTRAINT);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public predicateDecl(): PredicateDeclContext {
        let localContext = new PredicateDeclContext(this.context, this.state);
        this.enterRule(localContext, 80, UnvibeParser.RULE_predicateDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 759;
            this.match(UnvibeParser.PREDICATE);
            this.state = 760;
            this.name();
            this.state = 761;
            this.match(UnvibeParser.LPAREN);
            this.state = 770;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 130) {
                {
                this.state = 762;
                this.parameter();
                this.state = 767;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 114) {
                    {
                    {
                    this.state = 763;
                    this.match(UnvibeParser.COMMA);
                    this.state = 764;
                    this.parameter();
                    }
                    }
                    this.state = 769;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 772;
            this.match(UnvibeParser.RPAREN);
            this.state = 773;
            this.predicate();
            this.state = 777;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 55) {
                {
                {
                this.state = 774;
                this.satisfiesClause();
                }
                }
                this.state = 779;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 780;
            this.match(UnvibeParser.END);
            this.state = 781;
            this.match(UnvibeParser.PREDICATE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public satisfiesClause(): SatisfiesClauseContext {
        let localContext = new SatisfiesClauseContext(this.context, this.state);
        this.enterRule(localContext, 82, UnvibeParser.RULE_satisfiesClause);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 783;
            this.match(UnvibeParser.SATISFIES);
            this.state = 784;
            this.reference();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public predicateCall(): PredicateCallContext {
        let localContext = new PredicateCallContext(this.context, this.state);
        this.enterRule(localContext, 84, UnvibeParser.RULE_predicateCall);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 786;
            this.reference();
            this.state = 787;
            this.match(UnvibeParser.LPAREN);
            this.state = 789;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 16632) !== 0) || ((((_la - 43)) & ~0x1F) === 0 && ((1 << (_la - 43)) & 786435) !== 0) || ((((_la - 80)) & ~0x1F) === 0 && ((1 << (_la - 80)) & 4195519) !== 0) || ((((_la - 120)) & ~0x1F) === 0 && ((1 << (_la - 120)) & 1797) !== 0)) {
                {
                this.state = 788;
                this.terms();
                }
            }

            this.state = 791;
            this.match(UnvibeParser.RPAREN);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public predicate(): PredicateContext {
        let localContext = new PredicateContext(this.context, this.state);
        this.enterRule(localContext, 86, UnvibeParser.RULE_predicate);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 793;
            this.disjunction();
            this.state = 796;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 57) {
                {
                this.state = 794;
                this.match(UnvibeParser.IMPLIES);
                this.state = 795;
                this.predicate();
                }
            }

            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public disjunction(): DisjunctionContext {
        let localContext = new DisjunctionContext(this.context, this.state);
        this.enterRule(localContext, 88, UnvibeParser.RULE_disjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 798;
            this.conjunction();
            this.state = 803;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 58) {
                {
                {
                this.state = 799;
                this.match(UnvibeParser.OR);
                this.state = 800;
                this.conjunction();
                }
                }
                this.state = 805;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public conjunction(): ConjunctionContext {
        let localContext = new ConjunctionContext(this.context, this.state);
        this.enterRule(localContext, 90, UnvibeParser.RULE_conjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 806;
            this.negation();
            this.state = 811;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 59) {
                {
                {
                this.state = 807;
                this.match(UnvibeParser.AND);
                this.state = 808;
                this.negation();
                }
                }
                this.state = 813;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public negation(): NegationContext {
        let localContext = new NegationContext(this.context, this.state);
        this.enterRule(localContext, 92, UnvibeParser.RULE_negation);
        try {
            this.state = 817;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.NOT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 814;
                this.match(UnvibeParser.NOT);
                this.state = 815;
                this.negation();
                }
                break;
            case UnvibeParser.TRANSITIVE_CLOSURE:
            case UnvibeParser.BEHAVIOR_GRAPH:
            case UnvibeParser.FILTER:
            case UnvibeParser.SELF:
            case UnvibeParser.NULL:
            case UnvibeParser.CONTEXT:
            case UnvibeParser.ABSTRACT:
            case UnvibeParser.CONCRETE:
            case UnvibeParser.TRUE:
            case UnvibeParser.FALSE:
            case UnvibeParser.DISTINCT:
            case UnvibeParser.EMPTY:
            case UnvibeParser.NONEMPTY:
            case UnvibeParser.STARTS_WITH:
            case UnvibeParser.MATCHES:
            case UnvibeParser.REACHABLE:
            case UnvibeParser.DEADLOCK_FREE:
            case UnvibeParser.PROGRESS:
            case UnvibeParser.TERMINATES:
            case UnvibeParser.FORALL:
            case UnvibeParser.EXISTS:
            case UnvibeParser.MATCH:
            case UnvibeParser.INPUT:
            case UnvibeParser.NEXT:
            case UnvibeParser.OUTPUT:
            case UnvibeParser.SIZE:
            case UnvibeParser.LENGTH:
            case UnvibeParser.CONCAT:
            case UnvibeParser.CONST:
            case UnvibeParser.UNIT:
            case UnvibeParser.MAP:
            case UnvibeParser.MINUS:
            case UnvibeParser.LPAREN:
            case UnvibeParser.STRING:
            case UnvibeParser.UINT:
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 816;
                this.predicateAtom();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public predicateAtom(): PredicateAtomContext {
        let localContext = new PredicateAtomContext(this.context, this.state);
        this.enterRule(localContext, 94, UnvibeParser.RULE_predicateAtom);
        let _la: number;
        try {
            this.state = 873;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 76, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 819;
                this.match(UnvibeParser.TRUE);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 820;
                this.match(UnvibeParser.FALSE);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 821;
                this.match(UnvibeParser.LPAREN);
                this.state = 822;
                this.predicate();
                this.state = 823;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 825;
                this.quantifier();
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 826;
                this.matchExpr();
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 827;
                this.requiresCall();
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 828;
                this.predicateCall();
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 829;
                this.term();
                this.state = 843;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.NEQ:
                case UnvibeParser.LTE:
                case UnvibeParser.GTE:
                case UnvibeParser.EQ:
                case UnvibeParser.LT:
                case UnvibeParser.GT:
                    {
                    this.state = 830;
                    this.comparison();
                    this.state = 831;
                    this.term();
                    }
                    break;
                case UnvibeParser.IN:
                    {
                    this.state = 833;
                    this.match(UnvibeParser.IN);
                    this.state = 834;
                    this.term();
                    }
                    break;
                case UnvibeParser.NOT:
                    {
                    this.state = 835;
                    this.match(UnvibeParser.NOT);
                    this.state = 836;
                    this.match(UnvibeParser.IN);
                    this.state = 837;
                    this.term();
                    }
                    break;
                case UnvibeParser.IS:
                    {
                    this.state = 838;
                    this.match(UnvibeParser.IS);
                    this.state = 839;
                    this.name();
                    }
                    break;
                case UnvibeParser.BELONGS:
                    {
                    this.state = 840;
                    this.match(UnvibeParser.BELONGS);
                    this.state = 841;
                    this.match(UnvibeParser.TO);
                    this.state = 842;
                    this.typeExpr();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 845;
                _la = this.tokenStream.LA(1);
                if(!(((((_la - 67)) & ~0x1F) === 0 && ((1 << (_la - 67)) & 7) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 846;
                this.match(UnvibeParser.LPAREN);
                this.state = 847;
                this.term();
                this.state = 848;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 850;
                this.match(UnvibeParser.STARTS_WITH);
                this.state = 851;
                this.match(UnvibeParser.LPAREN);
                this.state = 852;
                this.term();
                this.state = 853;
                this.match(UnvibeParser.COMMA);
                this.state = 854;
                this.term();
                this.state = 855;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case 11:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 857;
                this.match(UnvibeParser.MATCHES);
                this.state = 858;
                this.match(UnvibeParser.LPAREN);
                this.state = 859;
                this.term();
                this.state = 860;
                this.match(UnvibeParser.COMMA);
                this.state = 861;
                this.match(UnvibeParser.STRING);
                this.state = 862;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case 12:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 864;
                this.match(UnvibeParser.REACHABLE);
                this.state = 865;
                this.reference();
                this.state = 866;
                this.match(UnvibeParser.FROM);
                this.state = 867;
                this.term();
                this.state = 868;
                this.match(UnvibeParser.TO);
                this.state = 869;
                this.term();
                }
                break;
            case 13:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 871;
                _la = this.tokenStream.LA(1);
                if(!(((((_la - 73)) & ~0x1F) === 0 && ((1 << (_la - 73)) & 7) !== 0))) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 872;
                this.reference();
                }
                break;
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public comparison(): ComparisonContext {
        let localContext = new ComparisonContext(this.context, this.state);
        this.enterRule(localContext, 96, UnvibeParser.RULE_comparison);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 875;
            _la = this.tokenStream.LA(1);
            if(!(((((_la - 110)) & ~0x1F) === 0 && ((1 << (_la - 110)) & 455) !== 0))) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public quantifier(): QuantifierContext {
        let localContext = new QuantifierContext(this.context, this.state);
        this.enterRule(localContext, 98, UnvibeParser.RULE_quantifier);
        try {
            this.state = 889;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.FORALL:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 877;
                this.match(UnvibeParser.FORALL);
                this.state = 878;
                this.binder();
                this.state = 879;
                this.predicate();
                this.state = 880;
                this.match(UnvibeParser.END);
                this.state = 881;
                this.match(UnvibeParser.FORALL);
                }
                break;
            case UnvibeParser.EXISTS:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 883;
                this.match(UnvibeParser.EXISTS);
                this.state = 884;
                this.binder();
                this.state = 885;
                this.predicate();
                this.state = 886;
                this.match(UnvibeParser.END);
                this.state = 887;
                this.match(UnvibeParser.EXISTS);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public binder(): BinderContext {
        let localContext = new BinderContext(this.context, this.state);
        this.enterRule(localContext, 100, UnvibeParser.RULE_binder);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 891;
            this.match(UnvibeParser.IDENT);
            this.state = 896;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.COLON:
                {
                this.state = 892;
                this.match(UnvibeParser.COLON);
                this.state = 893;
                this.typeExpr();
                }
                break;
            case UnvibeParser.IN:
                {
                this.state = 894;
                this.match(UnvibeParser.IN);
                this.state = 895;
                this.term();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public matchExpr(): MatchExprContext {
        let localContext = new MatchExprContext(this.context, this.state);
        this.enterRule(localContext, 102, UnvibeParser.RULE_matchExpr);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 898;
            this.match(UnvibeParser.MATCH);
            this.state = 899;
            this.projection();
            this.state = 901;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 900;
                this.matchCase();
                }
                }
                this.state = 903;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 32);
            this.state = 910;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 79) {
                {
                this.state = 905;
                this.match(UnvibeParser.ELSE);
                this.state = 906;
                this.predicate();
                this.state = 907;
                this.match(UnvibeParser.END);
                this.state = 908;
                this.match(UnvibeParser.ELSE);
                }
            }

            this.state = 912;
            this.match(UnvibeParser.END);
            this.state = 913;
            this.match(UnvibeParser.MATCH);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public matchCase(): MatchCaseContext {
        let localContext = new MatchCaseContext(this.context, this.state);
        this.enterRule(localContext, 104, UnvibeParser.RULE_matchCase);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 915;
            this.match(UnvibeParser.CASE);
            this.state = 916;
            this.typeExpr();
            this.state = 917;
            this.match(UnvibeParser.AS);
            this.state = 918;
            this.match(UnvibeParser.IDENT);
            this.state = 921;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 66) {
                {
                this.state = 919;
                this.match(UnvibeParser.TO);
                this.state = 920;
                this.typeExpr();
                }
            }

            this.state = 923;
            this.predicate();
            this.state = 924;
            this.match(UnvibeParser.END);
            this.state = 925;
            this.match(UnvibeParser.CASE);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public requiresCall(): RequiresCallContext {
        let localContext = new RequiresCallContext(this.context, this.state);
        this.enterRule(localContext, 106, UnvibeParser.RULE_requiresCall);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 927;
            this.match(UnvibeParser.CONTEXT);
            this.state = 928;
            this.match(UnvibeParser.DOT);
            this.state = 929;
            this.match(UnvibeParser.REQUIRES);
            this.state = 930;
            this.match(UnvibeParser.DOT);
            this.state = 931;
            this.name();
            this.state = 932;
            this.match(UnvibeParser.LPAREN);
            this.state = 933;
            this.binding();
            this.state = 938;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 114) {
                {
                {
                this.state = 934;
                this.match(UnvibeParser.COMMA);
                this.state = 935;
                this.binding();
                }
                }
                this.state = 940;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 941;
            this.match(UnvibeParser.RPAREN);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public binding(): BindingContext {
        let localContext = new BindingContext(this.context, this.state);
        this.enterRule(localContext, 108, UnvibeParser.RULE_binding);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 943;
            _la = this.tokenStream.LA(1);
            if(!(_la === 14 || ((((_la - 80)) & ~0x1F) === 0 && ((1 << (_la - 80)) & 7) !== 0))) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 944;
            this.match(UnvibeParser.COLON);
            this.state = 945;
            this.bindingValue();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public bindingValue(): BindingValueContext {
        let localContext = new BindingValueContext(this.context, this.state);
        this.enterRule(localContext, 110, UnvibeParser.RULE_bindingValue);
        let _la: number;
        try {
            this.state = 965;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.TRANSITIVE_CLOSURE:
            case UnvibeParser.BEHAVIOR_GRAPH:
            case UnvibeParser.FILTER:
            case UnvibeParser.SELF:
            case UnvibeParser.NULL:
            case UnvibeParser.CONTEXT:
            case UnvibeParser.ABSTRACT:
            case UnvibeParser.CONCRETE:
            case UnvibeParser.TRUE:
            case UnvibeParser.FALSE:
            case UnvibeParser.INPUT:
            case UnvibeParser.NEXT:
            case UnvibeParser.OUTPUT:
            case UnvibeParser.SIZE:
            case UnvibeParser.LENGTH:
            case UnvibeParser.CONCAT:
            case UnvibeParser.CONST:
            case UnvibeParser.UNIT:
            case UnvibeParser.MAP:
            case UnvibeParser.MINUS:
            case UnvibeParser.LPAREN:
            case UnvibeParser.STRING:
            case UnvibeParser.UINT:
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 947;
                this.term();
                }
                break;
            case UnvibeParser.LBRACE:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 948;
                this.match(UnvibeParser.LBRACE);
                this.state = 962;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 128 || _la === 130) {
                    {
                    this.state = 949;
                    this.name();
                    this.state = 950;
                    this.match(UnvibeParser.COLON);
                    this.state = 951;
                    this.bindingValue();
                    this.state = 959;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 114) {
                        {
                        {
                        this.state = 952;
                        this.match(UnvibeParser.COMMA);
                        this.state = 953;
                        this.name();
                        this.state = 954;
                        this.match(UnvibeParser.COLON);
                        this.state = 955;
                        this.bindingValue();
                        }
                        }
                        this.state = 961;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 964;
                this.match(UnvibeParser.RBRACE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public term(): TermContext {
        let localContext = new TermContext(this.context, this.state);
        this.enterRule(localContext, 112, UnvibeParser.RULE_term);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 967;
            this.additive();
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public additive(): AdditiveContext {
        let localContext = new AdditiveContext(this.context, this.state);
        this.enterRule(localContext, 114, UnvibeParser.RULE_additive);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 969;
            this.multiplicative();
            this.state = 974;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 86, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 970;
                    _la = this.tokenStream.LA(1);
                    if(!(_la === 119 || _la === 120)) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 971;
                    this.multiplicative();
                    }
                    }
                }
                this.state = 976;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 86, this.context);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public multiplicative(): MultiplicativeContext {
        let localContext = new MultiplicativeContext(this.context, this.state);
        this.enterRule(localContext, 116, UnvibeParser.RULE_multiplicative);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 977;
            this.unary();
            this.state = 982;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 121) {
                {
                {
                this.state = 978;
                this.match(UnvibeParser.STAR);
                this.state = 979;
                this.unary();
                }
                }
                this.state = 984;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public unary(): UnaryContext {
        let localContext = new UnaryContext(this.context, this.state);
        this.enterRule(localContext, 118, UnvibeParser.RULE_unary);
        try {
            this.state = 988;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.MINUS:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 985;
                this.match(UnvibeParser.MINUS);
                this.state = 986;
                this.unary();
                }
                break;
            case UnvibeParser.TRANSITIVE_CLOSURE:
            case UnvibeParser.BEHAVIOR_GRAPH:
            case UnvibeParser.FILTER:
            case UnvibeParser.SELF:
            case UnvibeParser.NULL:
            case UnvibeParser.CONTEXT:
            case UnvibeParser.ABSTRACT:
            case UnvibeParser.CONCRETE:
            case UnvibeParser.TRUE:
            case UnvibeParser.FALSE:
            case UnvibeParser.INPUT:
            case UnvibeParser.NEXT:
            case UnvibeParser.OUTPUT:
            case UnvibeParser.SIZE:
            case UnvibeParser.LENGTH:
            case UnvibeParser.CONCAT:
            case UnvibeParser.CONST:
            case UnvibeParser.UNIT:
            case UnvibeParser.MAP:
            case UnvibeParser.LPAREN:
            case UnvibeParser.STRING:
            case UnvibeParser.UINT:
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 987;
                this.termAtom();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public termAtom(): TermAtomContext {
        let localContext = new TermAtomContext(this.context, this.state);
        this.enterRule(localContext, 120, UnvibeParser.RULE_termAtom);
        let _la: number;
        try {
            this.state = 1039;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.NULL:
            case UnvibeParser.TRUE:
            case UnvibeParser.FALSE:
            case UnvibeParser.STRING:
            case UnvibeParser.UINT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 990;
                this.scalar();
                }
                break;
            case UnvibeParser.UNIT:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 991;
                this.match(UnvibeParser.UNIT);
                }
                break;
            case UnvibeParser.SELF:
            case UnvibeParser.CONTEXT:
            case UnvibeParser.ABSTRACT:
            case UnvibeParser.CONCRETE:
            case UnvibeParser.INPUT:
            case UnvibeParser.NEXT:
            case UnvibeParser.OUTPUT:
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 992;
                this.projection();
                }
                break;
            case UnvibeParser.LPAREN:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 993;
                this.match(UnvibeParser.LPAREN);
                this.state = 994;
                this.term();
                this.state = 995;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case UnvibeParser.SIZE:
            case UnvibeParser.LENGTH:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 997;
                _la = this.tokenStream.LA(1);
                if(!(_la === 83 || _la === 84)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 998;
                this.match(UnvibeParser.LPAREN);
                this.state = 999;
                this.term();
                this.state = 1000;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case UnvibeParser.CONCAT:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 1002;
                this.match(UnvibeParser.CONCAT);
                this.state = 1003;
                this.match(UnvibeParser.LPAREN);
                this.state = 1004;
                this.term();
                this.state = 1005;
                this.match(UnvibeParser.COMMA);
                this.state = 1006;
                this.term();
                this.state = 1007;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case UnvibeParser.TRANSITIVE_CLOSURE:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 1009;
                this.match(UnvibeParser.TRANSITIVE_CLOSURE);
                this.state = 1010;
                this.match(UnvibeParser.LPAREN);
                this.state = 1011;
                this.term();
                this.state = 1012;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case UnvibeParser.BEHAVIOR_GRAPH:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 1014;
                this.match(UnvibeParser.BEHAVIOR_GRAPH);
                this.state = 1015;
                this.match(UnvibeParser.LPAREN);
                this.state = 1016;
                this.reference();
                this.state = 1017;
                this.match(UnvibeParser.RPAREN);
                }
                break;
            case UnvibeParser.MAP:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 1019;
                this.match(UnvibeParser.MAP);
                this.state = 1020;
                this.match(UnvibeParser.IDENT);
                this.state = 1021;
                this.match(UnvibeParser.IN);
                this.state = 1022;
                this.term();
                this.state = 1023;
                this.match(UnvibeParser.YIELD);
                this.state = 1024;
                this.term();
                this.state = 1025;
                this.match(UnvibeParser.END);
                this.state = 1026;
                this.match(UnvibeParser.MAP);
                }
                break;
            case UnvibeParser.FILTER:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 1028;
                this.match(UnvibeParser.FILTER);
                this.state = 1029;
                this.match(UnvibeParser.IDENT);
                this.state = 1030;
                this.match(UnvibeParser.IN);
                this.state = 1031;
                this.term();
                this.state = 1032;
                this.match(UnvibeParser.WHERE);
                this.state = 1033;
                this.predicate();
                this.state = 1034;
                this.match(UnvibeParser.END);
                this.state = 1035;
                this.match(UnvibeParser.FILTER);
                }
                break;
            case UnvibeParser.CONST:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 1037;
                this.match(UnvibeParser.CONST);
                this.state = 1038;
                this.encodedValue();
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public projection(): ProjectionContext {
        let localContext = new ProjectionContext(this.context, this.state);
        this.enterRule(localContext, 122, UnvibeParser.RULE_projection);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1041;
            _la = this.tokenStream.LA(1);
            if(!(_la === 6 || _la === 14 || _la === 43 || _la === 44 || ((((_la - 80)) & ~0x1F) === 0 && ((1 << (_la - 80)) & 7) !== 0) || _la === 130)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 1057;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 113 || _la === 124) {
                {
                this.state = 1055;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.DOT:
                    {
                    this.state = 1042;
                    this.match(UnvibeParser.DOT);
                    this.state = 1050;
                    this.errorHandler.sync(this);
                    switch (this.tokenStream.LA(1)) {
                    case UnvibeParser.STRING:
                    case UnvibeParser.IDENT:
                        {
                        this.state = 1043;
                        this.name();
                        }
                        break;
                    case UnvibeParser.STATE:
                        {
                        this.state = 1044;
                        this.match(UnvibeParser.STATE);
                        }
                        break;
                    case UnvibeParser.REQUIRES:
                        {
                        this.state = 1045;
                        this.match(UnvibeParser.REQUIRES);
                        }
                        break;
                    case UnvibeParser.INPUT:
                        {
                        this.state = 1046;
                        this.match(UnvibeParser.INPUT);
                        }
                        break;
                    case UnvibeParser.OUTPUT:
                        {
                        this.state = 1047;
                        this.match(UnvibeParser.OUTPUT);
                        }
                        break;
                    case UnvibeParser.NEXT:
                        {
                        this.state = 1048;
                        this.match(UnvibeParser.NEXT);
                        }
                        break;
                    case UnvibeParser.CONTEXT:
                        {
                        this.state = 1049;
                        this.match(UnvibeParser.CONTEXT);
                        }
                        break;
                    default:
                        throw new antlr.NoViableAltException(this);
                    }
                    }
                    break;
                case UnvibeParser.LBRACK:
                    {
                    this.state = 1052;
                    this.match(UnvibeParser.LBRACK);
                    this.state = 1053;
                    this.match(UnvibeParser.UINT);
                    this.state = 1054;
                    this.match(UnvibeParser.RBRACK);
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
                }
                this.state = 1059;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public encodedValue(): EncodedValueContext {
        let localContext = new EncodedValueContext(this.context, this.state);
        this.enterRule(localContext, 124, UnvibeParser.RULE_encodedValue);
        let _la: number;
        try {
            this.state = 1120;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.NULL:
            case UnvibeParser.TRUE:
            case UnvibeParser.FALSE:
            case UnvibeParser.MINUS:
            case UnvibeParser.STRING:
            case UnvibeParser.UINT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1060;
                this.signedScalar();
                }
                break;
            case UnvibeParser.UNIT:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1061;
                this.match(UnvibeParser.UNIT);
                }
                break;
            case UnvibeParser.PRODUCT:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 1062;
                this.match(UnvibeParser.PRODUCT);
                this.state = 1063;
                this.match(UnvibeParser.LBRACE);
                this.state = 1076;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 128) {
                    {
                    this.state = 1064;
                    this.match(UnvibeParser.STRING);
                    this.state = 1065;
                    this.match(UnvibeParser.COLON);
                    this.state = 1066;
                    this.encodedValue();
                    this.state = 1073;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 114) {
                        {
                        {
                        this.state = 1067;
                        this.match(UnvibeParser.COMMA);
                        this.state = 1068;
                        this.match(UnvibeParser.STRING);
                        this.state = 1069;
                        this.match(UnvibeParser.COLON);
                        this.state = 1070;
                        this.encodedValue();
                        }
                        }
                        this.state = 1075;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 1078;
                this.match(UnvibeParser.RBRACE);
                }
                break;
            case UnvibeParser.LIST:
            case UnvibeParser.SET:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 1079;
                _la = this.tokenStream.LA(1);
                if(!(_la === 100 || _la === 101)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 1080;
                this.match(UnvibeParser.LBRACK);
                this.state = 1082;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 7 || ((((_la - 61)) & ~0x1F) === 0 && ((1 << (_la - 61)) & 536870915) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 16777457) !== 0) || _la === 128 || _la === 129) {
                    {
                    this.state = 1081;
                    this.values();
                    }
                }

                this.state = 1084;
                this.match(UnvibeParser.RBRACK);
                }
                break;
            case UnvibeParser.RECORD:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 1085;
                this.match(UnvibeParser.RECORD);
                this.state = 1086;
                this.match(UnvibeParser.LBRACE);
                this.state = 1099;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 128) {
                    {
                    this.state = 1087;
                    this.match(UnvibeParser.STRING);
                    this.state = 1088;
                    this.match(UnvibeParser.COLON);
                    this.state = 1089;
                    this.encodedValue();
                    this.state = 1096;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 114) {
                        {
                        {
                        this.state = 1090;
                        this.match(UnvibeParser.COMMA);
                        this.state = 1091;
                        this.match(UnvibeParser.STRING);
                        this.state = 1092;
                        this.match(UnvibeParser.COLON);
                        this.state = 1093;
                        this.encodedValue();
                        }
                        }
                        this.state = 1098;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 1101;
                this.match(UnvibeParser.RBRACE);
                }
                break;
            case UnvibeParser.MAP:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 1102;
                this.match(UnvibeParser.MAP);
                this.state = 1103;
                this.match(UnvibeParser.LBRACE);
                this.state = 1117;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 7 || ((((_la - 61)) & ~0x1F) === 0 && ((1 << (_la - 61)) & 536870915) !== 0) || ((((_la - 96)) & ~0x1F) === 0 && ((1 << (_la - 96)) & 16777457) !== 0) || _la === 128 || _la === 129) {
                    {
                    this.state = 1104;
                    this.encodedValue();
                    this.state = 1105;
                    this.match(UnvibeParser.ARROW);
                    this.state = 1106;
                    this.encodedValue();
                    this.state = 1114;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 114) {
                        {
                        {
                        this.state = 1107;
                        this.match(UnvibeParser.COMMA);
                        this.state = 1108;
                        this.encodedValue();
                        this.state = 1109;
                        this.match(UnvibeParser.ARROW);
                        this.state = 1110;
                        this.encodedValue();
                        }
                        }
                        this.state = 1116;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 1119;
                this.match(UnvibeParser.RBRACE);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public values(): ValuesContext {
        let localContext = new ValuesContext(this.context, this.state);
        this.enterRule(localContext, 126, UnvibeParser.RULE_values);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1122;
            this.encodedValue();
            this.state = 1127;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 114) {
                {
                {
                this.state = 1123;
                this.match(UnvibeParser.COMMA);
                this.state = 1124;
                this.encodedValue();
                }
                }
                this.state = 1129;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public scalar(): ScalarContext {
        let localContext = new ScalarContext(this.context, this.state);
        this.enterRule(localContext, 128, UnvibeParser.RULE_scalar);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1130;
            _la = this.tokenStream.LA(1);
            if(!(_la === 7 || _la === 61 || _la === 62 || _la === 128 || _la === 129)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public signedScalar(): SignedScalarContext {
        let localContext = new SignedScalarContext(this.context, this.state);
        this.enterRule(localContext, 130, UnvibeParser.RULE_signedScalar);
        try {
            this.state = 1135;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.NULL:
            case UnvibeParser.TRUE:
            case UnvibeParser.FALSE:
            case UnvibeParser.STRING:
            case UnvibeParser.UINT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 1132;
                this.scalar();
                }
                break;
            case UnvibeParser.MINUS:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 1133;
                this.match(UnvibeParser.MINUS);
                this.state = 1134;
                this.match(UnvibeParser.UINT);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }
    public integer(): IntegerContext {
        let localContext = new IntegerContext(this.context, this.state);
        this.enterRule(localContext, 132, UnvibeParser.RULE_integer);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 1138;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 120) {
                {
                this.state = 1137;
                this.match(UnvibeParser.MINUS);
                }
            }

            this.state = 1140;
            this.match(UnvibeParser.UINT);
            }
        }
        catch (re) {
            if (re instanceof antlr.RecognitionException) {
                this.errorHandler.reportError(this, re);
                this.errorHandler.recover(this, re);
            } else {
                throw re;
            }
        }
        finally {
            this.exitRule();
        }
        return localContext;
    }

    public static readonly _serializedATN: number[] = [
        4,1,133,1143,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,
        7,6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,2,12,7,12,2,13,7,
        13,2,14,7,14,2,15,7,15,2,16,7,16,2,17,7,17,2,18,7,18,2,19,7,19,2,
        20,7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,24,2,25,7,25,2,26,7,
        26,2,27,7,27,2,28,7,28,2,29,7,29,2,30,7,30,2,31,7,31,2,32,7,32,2,
        33,7,33,2,34,7,34,2,35,7,35,2,36,7,36,2,37,7,37,2,38,7,38,2,39,7,
        39,2,40,7,40,2,41,7,41,2,42,7,42,2,43,7,43,2,44,7,44,2,45,7,45,2,
        46,7,46,2,47,7,47,2,48,7,48,2,49,7,49,2,50,7,50,2,51,7,51,2,52,7,
        52,2,53,7,53,2,54,7,54,2,55,7,55,2,56,7,56,2,57,7,57,2,58,7,58,2,
        59,7,59,2,60,7,60,2,61,7,61,2,62,7,62,2,63,7,63,2,64,7,64,2,65,7,
        65,2,66,7,66,1,0,1,0,3,0,137,8,0,1,0,1,0,3,0,141,8,0,5,0,143,8,0,
        10,0,12,0,146,9,0,1,0,1,0,1,1,1,1,1,1,3,1,153,8,1,1,2,1,2,1,2,1,
        2,1,3,3,3,160,8,3,1,3,1,3,1,3,1,3,1,3,1,3,1,3,1,3,1,3,3,3,171,8,
        3,1,4,1,4,1,4,1,5,1,5,1,6,1,6,1,6,5,6,181,8,6,10,6,12,6,184,9,6,
        1,7,1,7,1,7,1,7,1,7,1,7,5,7,192,8,7,10,7,12,7,195,9,7,1,7,1,7,3,
        7,199,8,7,1,7,1,7,1,7,3,7,204,8,7,1,7,5,7,207,8,7,10,7,12,7,210,
        9,7,1,7,1,7,1,7,1,8,1,8,1,8,1,8,1,9,1,9,1,9,1,9,1,9,1,9,1,9,3,9,
        226,8,9,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,
        10,1,10,1,10,3,10,242,8,10,1,10,1,10,5,10,246,8,10,10,10,12,10,249,
        9,10,1,10,1,10,1,10,1,10,4,10,255,8,10,11,10,12,10,256,1,10,1,10,
        1,10,1,10,1,10,1,10,1,10,4,10,266,8,10,11,10,12,10,267,1,10,1,10,
        1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,
        3,10,285,8,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,3,10,294,8,10,1,
        10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,3,10,305,8,10,1,10,1,
        10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,3,10,316,8,10,1,10,1,10,1,
        10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,1,10,3,10,331,8,
        10,1,11,1,11,1,11,1,11,1,12,1,12,1,12,5,12,340,8,12,10,12,12,12,
        343,9,12,1,13,1,13,1,13,5,13,348,8,13,10,13,12,13,351,9,13,1,14,
        1,14,1,14,1,14,1,14,1,14,1,14,3,14,360,8,14,1,14,1,14,1,14,3,14,
        365,8,14,1,15,1,15,1,15,1,15,1,15,1,15,1,15,3,15,374,8,15,1,15,1,
        15,1,15,3,15,379,8,15,1,16,1,16,1,16,3,16,384,8,16,1,16,1,16,1,16,
        3,16,389,8,16,1,16,1,16,1,16,3,16,394,8,16,1,16,1,16,1,16,3,16,399,
        8,16,1,16,3,16,402,8,16,1,16,5,16,405,8,16,10,16,12,16,408,9,16,
        1,16,1,16,1,16,1,17,1,17,1,17,1,17,3,17,417,8,17,1,17,5,17,420,8,
        17,10,17,12,17,423,9,17,1,17,1,17,5,17,427,8,17,10,17,12,17,430,
        9,17,1,17,1,17,3,17,434,8,17,1,17,1,17,1,17,1,18,1,18,1,18,1,18,
        1,19,1,19,1,19,1,19,1,19,1,20,1,20,1,20,1,20,1,20,1,20,1,20,1,20,
        1,20,1,20,1,20,3,20,459,8,20,1,20,1,20,5,20,463,8,20,10,20,12,20,
        466,9,20,1,20,1,20,1,20,1,20,1,20,1,20,1,20,3,20,475,8,20,1,20,5,
        20,478,8,20,10,20,12,20,481,9,20,1,20,1,20,1,20,1,21,1,21,1,21,1,
        21,1,21,1,21,5,21,492,8,21,10,21,12,21,495,9,21,1,21,1,21,1,21,1,
        22,4,22,501,8,22,11,22,12,22,502,1,23,1,23,1,23,1,23,1,23,1,23,1,
        23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,4,23,520,8,23,11,23,12,
        23,521,1,23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,3,
        23,535,8,23,1,24,1,24,1,24,1,24,1,24,1,24,1,25,1,25,1,25,1,25,1,
        25,1,25,1,25,1,25,1,25,1,25,3,25,553,8,25,1,25,5,25,556,8,25,10,
        25,12,25,559,9,25,1,25,1,25,1,25,1,26,4,26,565,8,26,11,26,12,26,
        566,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,
        4,27,581,8,27,11,27,12,27,582,1,27,1,27,1,27,1,27,1,27,4,27,590,
        8,27,11,27,12,27,591,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,
        1,27,3,27,604,8,27,1,28,1,28,1,28,1,28,1,28,1,28,1,29,1,29,1,29,
        1,29,1,29,1,29,1,29,4,29,619,8,29,11,29,12,29,620,1,29,1,29,1,29,
        5,29,626,8,29,10,29,12,29,629,9,29,1,29,1,29,1,29,1,30,1,30,1,30,
        1,30,1,30,1,30,1,30,1,30,1,30,1,30,3,30,644,8,30,1,30,3,30,647,8,
        30,1,30,5,30,650,8,30,10,30,12,30,653,9,30,1,30,1,30,1,30,1,31,1,
        31,1,31,1,31,1,31,1,31,1,31,1,31,1,31,1,31,3,31,668,8,31,1,32,1,
        32,1,32,1,32,1,32,1,33,1,33,1,33,1,33,1,33,3,33,680,8,33,5,33,682,
        8,33,10,33,12,33,685,9,33,1,33,1,33,1,33,1,34,1,34,1,34,5,34,693,
        8,34,10,34,12,34,696,9,34,1,34,1,34,1,34,1,35,1,35,1,35,1,35,3,35,
        705,8,35,1,36,1,36,1,36,1,36,1,36,1,36,4,36,713,8,36,11,36,12,36,
        714,1,36,1,36,1,36,1,37,1,37,4,37,722,8,37,11,37,12,37,723,1,37,
        1,37,1,37,1,38,1,38,1,38,1,38,5,38,733,8,38,10,38,12,38,736,9,38,
        1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,39,1,39,1,39,1,39,5,39,749,
        8,39,10,39,12,39,752,9,39,1,39,1,39,1,39,1,39,1,39,1,39,1,40,1,40,
        1,40,1,40,1,40,1,40,5,40,766,8,40,10,40,12,40,769,9,40,3,40,771,
        8,40,1,40,1,40,1,40,5,40,776,8,40,10,40,12,40,779,9,40,1,40,1,40,
        1,40,1,41,1,41,1,41,1,42,1,42,1,42,3,42,790,8,42,1,42,1,42,1,43,
        1,43,1,43,3,43,797,8,43,1,44,1,44,1,44,5,44,802,8,44,10,44,12,44,
        805,9,44,1,45,1,45,1,45,5,45,810,8,45,10,45,12,45,813,9,45,1,46,
        1,46,1,46,3,46,818,8,46,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,
        1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,
        1,47,1,47,1,47,3,47,844,8,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,
        1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,
        1,47,1,47,1,47,1,47,1,47,1,47,1,47,1,47,3,47,874,8,47,1,48,1,48,
        1,49,1,49,1,49,1,49,1,49,1,49,1,49,1,49,1,49,1,49,1,49,1,49,3,49,
        890,8,49,1,50,1,50,1,50,1,50,1,50,3,50,897,8,50,1,51,1,51,1,51,4,
        51,902,8,51,11,51,12,51,903,1,51,1,51,1,51,1,51,1,51,3,51,911,8,
        51,1,51,1,51,1,51,1,52,1,52,1,52,1,52,1,52,1,52,3,52,922,8,52,1,
        52,1,52,1,52,1,52,1,53,1,53,1,53,1,53,1,53,1,53,1,53,1,53,1,53,5,
        53,937,8,53,10,53,12,53,940,9,53,1,53,1,53,1,54,1,54,1,54,1,54,1,
        55,1,55,1,55,1,55,1,55,1,55,1,55,1,55,1,55,1,55,5,55,958,8,55,10,
        55,12,55,961,9,55,3,55,963,8,55,1,55,3,55,966,8,55,1,56,1,56,1,57,
        1,57,1,57,5,57,973,8,57,10,57,12,57,976,9,57,1,58,1,58,1,58,5,58,
        981,8,58,10,58,12,58,984,9,58,1,59,1,59,1,59,3,59,989,8,59,1,60,
        1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,
        1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,
        1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,
        1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,1,60,3,60,1040,8,60,1,61,
        1,61,1,61,1,61,1,61,1,61,1,61,1,61,1,61,3,61,1051,8,61,1,61,1,61,
        1,61,5,61,1056,8,61,10,61,12,61,1059,9,61,1,62,1,62,1,62,1,62,1,
        62,1,62,1,62,1,62,1,62,1,62,1,62,5,62,1072,8,62,10,62,12,62,1075,
        9,62,3,62,1077,8,62,1,62,1,62,1,62,1,62,3,62,1083,8,62,1,62,1,62,
        1,62,1,62,1,62,1,62,1,62,1,62,1,62,1,62,5,62,1095,8,62,10,62,12,
        62,1098,9,62,3,62,1100,8,62,1,62,1,62,1,62,1,62,1,62,1,62,1,62,1,
        62,1,62,1,62,1,62,5,62,1113,8,62,10,62,12,62,1116,9,62,3,62,1118,
        8,62,1,62,3,62,1121,8,62,1,63,1,63,1,63,5,63,1126,8,63,10,63,12,
        63,1129,9,63,1,64,1,64,1,65,1,65,1,65,3,65,1136,8,65,1,66,3,66,1139,
        8,66,1,66,1,66,1,66,0,0,67,0,2,4,6,8,10,12,14,16,18,20,22,24,26,
        28,30,32,34,36,38,40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,
        72,74,76,78,80,82,84,86,88,90,92,94,96,98,100,102,104,106,108,110,
        112,114,116,118,120,122,124,126,128,130,132,0,11,2,0,128,128,130,
        130,2,0,26,26,34,34,1,0,67,69,1,0,73,75,2,0,110,112,116,118,2,0,
        14,14,80,82,1,0,119,120,1,0,83,84,5,0,6,6,14,14,43,44,80,82,130,
        130,1,0,100,101,3,0,7,7,61,62,128,129,1246,0,144,1,0,0,0,2,149,1,
        0,0,0,4,154,1,0,0,0,6,159,1,0,0,0,8,172,1,0,0,0,10,175,1,0,0,0,12,
        177,1,0,0,0,14,185,1,0,0,0,16,214,1,0,0,0,18,218,1,0,0,0,20,330,
        1,0,0,0,22,332,1,0,0,0,24,336,1,0,0,0,26,344,1,0,0,0,28,364,1,0,
        0,0,30,378,1,0,0,0,32,380,1,0,0,0,34,412,1,0,0,0,36,438,1,0,0,0,
        38,442,1,0,0,0,40,447,1,0,0,0,42,485,1,0,0,0,44,500,1,0,0,0,46,534,
        1,0,0,0,48,536,1,0,0,0,50,542,1,0,0,0,52,564,1,0,0,0,54,603,1,0,
        0,0,56,605,1,0,0,0,58,611,1,0,0,0,60,633,1,0,0,0,62,667,1,0,0,0,
        64,669,1,0,0,0,66,674,1,0,0,0,68,689,1,0,0,0,70,704,1,0,0,0,72,706,
        1,0,0,0,74,719,1,0,0,0,76,728,1,0,0,0,78,744,1,0,0,0,80,759,1,0,
        0,0,82,783,1,0,0,0,84,786,1,0,0,0,86,793,1,0,0,0,88,798,1,0,0,0,
        90,806,1,0,0,0,92,817,1,0,0,0,94,873,1,0,0,0,96,875,1,0,0,0,98,889,
        1,0,0,0,100,891,1,0,0,0,102,898,1,0,0,0,104,915,1,0,0,0,106,927,
        1,0,0,0,108,943,1,0,0,0,110,965,1,0,0,0,112,967,1,0,0,0,114,969,
        1,0,0,0,116,977,1,0,0,0,118,988,1,0,0,0,120,1039,1,0,0,0,122,1041,
        1,0,0,0,124,1120,1,0,0,0,126,1122,1,0,0,0,128,1130,1,0,0,0,130,1135,
        1,0,0,0,132,1138,1,0,0,0,134,143,3,2,1,0,135,137,3,8,4,0,136,135,
        1,0,0,0,136,137,1,0,0,0,137,140,1,0,0,0,138,141,3,68,34,0,139,141,
        3,76,38,0,140,138,1,0,0,0,140,139,1,0,0,0,141,143,1,0,0,0,142,134,
        1,0,0,0,142,136,1,0,0,0,143,146,1,0,0,0,144,142,1,0,0,0,144,145,
        1,0,0,0,145,147,1,0,0,0,146,144,1,0,0,0,147,148,5,0,0,1,148,1,1,
        0,0,0,149,152,5,9,0,0,150,153,5,128,0,0,151,153,3,4,2,0,152,150,
        1,0,0,0,152,151,1,0,0,0,153,3,1,0,0,0,154,155,3,10,5,0,155,156,5,
        113,0,0,156,157,5,121,0,0,157,5,1,0,0,0,158,160,3,8,4,0,159,158,
        1,0,0,0,159,160,1,0,0,0,160,170,1,0,0,0,161,171,3,14,7,0,162,171,
        3,32,16,0,163,171,3,40,20,0,164,171,3,42,21,0,165,171,3,50,25,0,
        166,171,3,58,29,0,167,171,3,60,30,0,168,171,3,78,39,0,169,171,3,
        80,40,0,170,161,1,0,0,0,170,162,1,0,0,0,170,163,1,0,0,0,170,164,
        1,0,0,0,170,165,1,0,0,0,170,166,1,0,0,0,170,167,1,0,0,0,170,168,
        1,0,0,0,170,169,1,0,0,0,171,7,1,0,0,0,172,173,5,1,0,0,173,174,5,
        128,0,0,174,9,1,0,0,0,175,176,7,0,0,0,176,11,1,0,0,0,177,182,3,10,
        5,0,178,179,5,113,0,0,179,181,3,10,5,0,180,178,1,0,0,0,181,184,1,
        0,0,0,182,180,1,0,0,0,182,183,1,0,0,0,183,13,1,0,0,0,184,182,1,0,
        0,0,185,186,5,10,0,0,186,198,3,10,5,0,187,188,5,122,0,0,188,193,
        3,16,8,0,189,190,5,114,0,0,190,192,3,16,8,0,191,189,1,0,0,0,192,
        195,1,0,0,0,193,191,1,0,0,0,193,194,1,0,0,0,194,196,1,0,0,0,195,
        193,1,0,0,0,196,197,5,123,0,0,197,199,1,0,0,0,198,187,1,0,0,0,198,
        199,1,0,0,0,199,200,1,0,0,0,200,203,3,18,9,0,201,202,5,11,0,0,202,
        204,3,86,43,0,203,201,1,0,0,0,203,204,1,0,0,0,204,208,1,0,0,0,205,
        207,3,82,41,0,206,205,1,0,0,0,207,210,1,0,0,0,208,206,1,0,0,0,208,
        209,1,0,0,0,209,211,1,0,0,0,210,208,1,0,0,0,211,212,5,12,0,0,212,
        213,5,10,0,0,213,15,1,0,0,0,214,215,5,130,0,0,215,216,5,115,0,0,
        216,217,3,18,9,0,217,17,1,0,0,0,218,225,3,20,10,0,219,220,5,113,
        0,0,220,221,5,88,0,0,221,222,5,122,0,0,222,223,3,24,12,0,223,224,
        5,123,0,0,224,226,1,0,0,0,225,219,1,0,0,0,225,226,1,0,0,0,226,19,
        1,0,0,0,227,331,5,89,0,0,228,331,5,90,0,0,229,331,5,91,0,0,230,331,
        5,92,0,0,231,331,5,93,0,0,232,233,5,94,0,0,233,331,3,130,65,0,234,
        235,5,95,0,0,235,331,3,12,6,0,236,241,3,12,6,0,237,238,5,122,0,0,
        238,239,3,26,13,0,239,240,5,123,0,0,240,242,1,0,0,0,241,237,1,0,
        0,0,241,242,1,0,0,0,242,331,1,0,0,0,243,247,5,96,0,0,244,246,3,22,
        11,0,245,244,1,0,0,0,246,249,1,0,0,0,247,245,1,0,0,0,247,248,1,0,
        0,0,248,250,1,0,0,0,249,247,1,0,0,0,250,251,5,12,0,0,251,331,5,96,
        0,0,252,254,5,97,0,0,253,255,3,22,11,0,254,253,1,0,0,0,255,256,1,
        0,0,0,256,254,1,0,0,0,256,257,1,0,0,0,257,258,1,0,0,0,258,259,5,
        12,0,0,259,260,5,97,0,0,260,331,1,0,0,0,261,262,5,98,0,0,262,265,
        3,18,9,0,263,264,5,114,0,0,264,266,3,18,9,0,265,263,1,0,0,0,266,
        267,1,0,0,0,267,265,1,0,0,0,267,268,1,0,0,0,268,269,1,0,0,0,269,
        270,5,12,0,0,270,271,5,98,0,0,271,331,1,0,0,0,272,273,5,99,0,0,273,
        274,3,18,9,0,274,275,5,11,0,0,275,276,3,86,43,0,276,277,5,12,0,0,
        277,278,5,99,0,0,278,331,1,0,0,0,279,280,5,100,0,0,280,281,5,124,
        0,0,281,284,3,18,9,0,282,283,5,114,0,0,283,285,3,28,14,0,284,282,
        1,0,0,0,284,285,1,0,0,0,285,286,1,0,0,0,286,287,5,125,0,0,287,331,
        1,0,0,0,288,289,5,101,0,0,289,290,5,124,0,0,290,293,3,18,9,0,291,
        292,5,114,0,0,292,294,3,30,15,0,293,291,1,0,0,0,293,294,1,0,0,0,
        294,295,1,0,0,0,295,296,5,125,0,0,296,331,1,0,0,0,297,298,5,102,
        0,0,298,299,5,124,0,0,299,300,3,18,9,0,300,301,5,114,0,0,301,304,
        3,18,9,0,302,303,5,114,0,0,303,305,3,30,15,0,304,302,1,0,0,0,304,
        305,1,0,0,0,305,306,1,0,0,0,306,307,5,125,0,0,307,331,1,0,0,0,308,
        309,5,103,0,0,309,310,5,124,0,0,310,311,3,18,9,0,311,312,5,114,0,
        0,312,315,3,18,9,0,313,314,5,114,0,0,314,316,3,30,15,0,315,313,1,
        0,0,0,315,316,1,0,0,0,316,317,1,0,0,0,317,318,5,125,0,0,318,331,
        1,0,0,0,319,320,5,104,0,0,320,321,5,124,0,0,321,322,3,18,9,0,322,
        323,5,114,0,0,323,324,3,18,9,0,324,325,5,125,0,0,325,331,1,0,0,0,
        326,327,5,122,0,0,327,328,3,18,9,0,328,329,5,123,0,0,329,331,1,0,
        0,0,330,227,1,0,0,0,330,228,1,0,0,0,330,229,1,0,0,0,330,230,1,0,
        0,0,330,231,1,0,0,0,330,232,1,0,0,0,330,234,1,0,0,0,330,236,1,0,
        0,0,330,243,1,0,0,0,330,252,1,0,0,0,330,261,1,0,0,0,330,272,1,0,
        0,0,330,279,1,0,0,0,330,288,1,0,0,0,330,297,1,0,0,0,330,308,1,0,
        0,0,330,319,1,0,0,0,330,326,1,0,0,0,331,21,1,0,0,0,332,333,3,10,
        5,0,333,334,5,115,0,0,334,335,3,18,9,0,335,23,1,0,0,0,336,341,3,
        10,5,0,337,338,5,114,0,0,338,340,3,10,5,0,339,337,1,0,0,0,340,343,
        1,0,0,0,341,339,1,0,0,0,341,342,1,0,0,0,342,25,1,0,0,0,343,341,1,
        0,0,0,344,349,3,112,56,0,345,346,5,114,0,0,346,348,3,112,56,0,347,
        345,1,0,0,0,348,351,1,0,0,0,349,347,1,0,0,0,349,350,1,0,0,0,350,
        27,1,0,0,0,351,349,1,0,0,0,352,353,5,105,0,0,353,354,5,116,0,0,354,
        359,5,129,0,0,355,356,5,114,0,0,356,357,5,106,0,0,357,358,5,116,
        0,0,358,360,5,129,0,0,359,355,1,0,0,0,359,360,1,0,0,0,360,365,1,
        0,0,0,361,362,5,106,0,0,362,363,5,116,0,0,363,365,5,129,0,0,364,
        352,1,0,0,0,364,361,1,0,0,0,365,29,1,0,0,0,366,367,5,107,0,0,367,
        368,5,116,0,0,368,373,5,129,0,0,369,370,5,114,0,0,370,371,5,108,
        0,0,371,372,5,116,0,0,372,374,5,129,0,0,373,369,1,0,0,0,373,374,
        1,0,0,0,374,379,1,0,0,0,375,376,5,108,0,0,376,377,5,116,0,0,377,
        379,5,129,0,0,378,366,1,0,0,0,378,375,1,0,0,0,379,31,1,0,0,0,380,
        381,5,13,0,0,381,383,3,10,5,0,382,384,3,34,17,0,383,382,1,0,0,0,
        383,384,1,0,0,0,384,388,1,0,0,0,385,386,5,80,0,0,386,387,5,115,0,
        0,387,389,3,18,9,0,388,385,1,0,0,0,388,389,1,0,0,0,389,393,1,0,0,
        0,390,391,5,81,0,0,391,392,5,115,0,0,392,394,3,18,9,0,393,390,1,
        0,0,0,393,394,1,0,0,0,394,398,1,0,0,0,395,396,5,82,0,0,396,397,5,
        115,0,0,397,399,3,18,9,0,398,395,1,0,0,0,398,399,1,0,0,0,399,401,
        1,0,0,0,400,402,3,38,19,0,401,400,1,0,0,0,401,402,1,0,0,0,402,406,
        1,0,0,0,403,405,3,82,41,0,404,403,1,0,0,0,405,408,1,0,0,0,406,404,
        1,0,0,0,406,407,1,0,0,0,407,409,1,0,0,0,408,406,1,0,0,0,409,410,
        5,12,0,0,410,411,5,13,0,0,411,33,1,0,0,0,412,416,5,14,0,0,413,414,
        5,15,0,0,414,415,5,115,0,0,415,417,3,18,9,0,416,413,1,0,0,0,416,
        417,1,0,0,0,417,421,1,0,0,0,418,420,3,22,11,0,419,418,1,0,0,0,420,
        423,1,0,0,0,421,419,1,0,0,0,421,422,1,0,0,0,422,433,1,0,0,0,423,
        421,1,0,0,0,424,428,5,16,0,0,425,427,3,36,18,0,426,425,1,0,0,0,427,
        430,1,0,0,0,428,426,1,0,0,0,428,429,1,0,0,0,429,431,1,0,0,0,430,
        428,1,0,0,0,431,432,5,12,0,0,432,434,5,16,0,0,433,424,1,0,0,0,433,
        434,1,0,0,0,434,435,1,0,0,0,435,436,5,12,0,0,436,437,5,14,0,0,437,
        35,1,0,0,0,438,439,3,10,5,0,439,440,5,115,0,0,440,441,3,12,6,0,441,
        37,1,0,0,0,442,443,5,17,0,0,443,444,3,86,43,0,444,445,5,12,0,0,445,
        446,5,17,0,0,446,39,1,0,0,0,447,448,5,18,0,0,448,449,3,10,5,0,449,
        450,5,19,0,0,450,451,5,115,0,0,451,452,3,18,9,0,452,453,5,20,0,0,
        453,454,5,115,0,0,454,458,3,18,9,0,455,456,5,21,0,0,456,457,5,115,
        0,0,457,459,3,18,9,0,458,455,1,0,0,0,458,459,1,0,0,0,459,460,1,0,
        0,0,460,464,5,22,0,0,461,463,3,36,18,0,462,461,1,0,0,0,463,466,1,
        0,0,0,464,462,1,0,0,0,464,465,1,0,0,0,465,467,1,0,0,0,466,464,1,
        0,0,0,467,468,5,12,0,0,468,474,5,22,0,0,469,470,5,23,0,0,470,471,
        3,86,43,0,471,472,5,12,0,0,472,473,5,23,0,0,473,475,1,0,0,0,474,
        469,1,0,0,0,474,475,1,0,0,0,475,479,1,0,0,0,476,478,3,82,41,0,477,
        476,1,0,0,0,478,481,1,0,0,0,479,477,1,0,0,0,479,480,1,0,0,0,480,
        482,1,0,0,0,481,479,1,0,0,0,482,483,5,12,0,0,483,484,5,18,0,0,484,
        41,1,0,0,0,485,486,5,24,0,0,486,487,3,10,5,0,487,488,5,25,0,0,488,
        489,3,24,12,0,489,493,3,44,22,0,490,492,3,82,41,0,491,490,1,0,0,
        0,492,495,1,0,0,0,493,491,1,0,0,0,493,494,1,0,0,0,494,496,1,0,0,
        0,495,493,1,0,0,0,496,497,5,12,0,0,497,498,5,24,0,0,498,43,1,0,0,
        0,499,501,3,46,23,0,500,499,1,0,0,0,501,502,1,0,0,0,502,500,1,0,
        0,0,502,503,1,0,0,0,503,45,1,0,0,0,504,505,5,26,0,0,505,506,3,10,
        5,0,506,507,5,109,0,0,507,508,3,10,5,0,508,509,5,115,0,0,509,510,
        3,12,6,0,510,535,1,0,0,0,511,512,5,27,0,0,512,513,3,44,22,0,513,
        514,5,12,0,0,514,515,5,27,0,0,515,535,1,0,0,0,516,517,5,28,0,0,517,
        519,3,10,5,0,518,520,3,48,24,0,519,518,1,0,0,0,520,521,1,0,0,0,521,
        519,1,0,0,0,521,522,1,0,0,0,522,523,1,0,0,0,523,524,5,12,0,0,524,
        525,5,28,0,0,525,535,1,0,0,0,526,527,5,29,0,0,527,528,3,10,5,0,528,
        529,3,44,22,0,529,530,5,12,0,0,530,531,5,29,0,0,531,535,1,0,0,0,
        532,535,5,30,0,0,533,535,5,31,0,0,534,504,1,0,0,0,534,511,1,0,0,
        0,534,516,1,0,0,0,534,526,1,0,0,0,534,532,1,0,0,0,534,533,1,0,0,
        0,535,47,1,0,0,0,536,537,5,32,0,0,537,538,3,10,5,0,538,539,3,44,
        22,0,539,540,5,12,0,0,540,541,5,32,0,0,541,49,1,0,0,0,542,543,5,
        33,0,0,543,552,3,10,5,0,544,553,3,52,26,0,545,546,5,37,0,0,546,553,
        3,12,6,0,547,548,5,38,0,0,548,549,3,12,6,0,549,550,5,39,0,0,550,
        551,3,10,5,0,551,553,1,0,0,0,552,544,1,0,0,0,552,545,1,0,0,0,552,
        547,1,0,0,0,553,557,1,0,0,0,554,556,3,82,41,0,555,554,1,0,0,0,556,
        559,1,0,0,0,557,555,1,0,0,0,557,558,1,0,0,0,558,560,1,0,0,0,559,
        557,1,0,0,0,560,561,5,12,0,0,561,562,5,33,0,0,562,51,1,0,0,0,563,
        565,3,54,27,0,564,563,1,0,0,0,565,566,1,0,0,0,566,564,1,0,0,0,566,
        567,1,0,0,0,567,53,1,0,0,0,568,569,7,1,0,0,569,570,3,10,5,0,570,
        571,5,115,0,0,571,572,3,12,6,0,572,604,1,0,0,0,573,574,5,27,0,0,
        574,575,3,52,26,0,575,576,5,12,0,0,576,577,5,27,0,0,577,604,1,0,
        0,0,578,580,5,35,0,0,579,581,3,56,28,0,580,579,1,0,0,0,581,582,1,
        0,0,0,582,580,1,0,0,0,582,583,1,0,0,0,583,584,1,0,0,0,584,585,5,
        12,0,0,585,586,5,35,0,0,586,604,1,0,0,0,587,589,5,36,0,0,588,590,
        3,56,28,0,589,588,1,0,0,0,590,591,1,0,0,0,591,589,1,0,0,0,591,592,
        1,0,0,0,592,593,1,0,0,0,593,594,5,12,0,0,594,595,5,36,0,0,595,604,
        1,0,0,0,596,597,5,29,0,0,597,598,3,52,26,0,598,599,5,12,0,0,599,
        600,5,29,0,0,600,604,1,0,0,0,601,604,5,30,0,0,602,604,5,31,0,0,603,
        568,1,0,0,0,603,573,1,0,0,0,603,578,1,0,0,0,603,587,1,0,0,0,603,
        596,1,0,0,0,603,601,1,0,0,0,603,602,1,0,0,0,604,55,1,0,0,0,605,606,
        5,32,0,0,606,607,3,10,5,0,607,608,3,52,26,0,608,609,5,12,0,0,609,
        610,5,32,0,0,610,57,1,0,0,0,611,612,5,41,0,0,612,613,3,10,5,0,613,
        614,5,24,0,0,614,615,5,115,0,0,615,616,3,12,6,0,616,618,5,25,0,0,
        617,619,3,36,18,0,618,617,1,0,0,0,619,620,1,0,0,0,620,618,1,0,0,
        0,620,621,1,0,0,0,621,622,1,0,0,0,622,623,5,12,0,0,623,627,5,25,
        0,0,624,626,3,82,41,0,625,624,1,0,0,0,626,629,1,0,0,0,627,625,1,
        0,0,0,627,628,1,0,0,0,628,630,1,0,0,0,629,627,1,0,0,0,630,631,5,
        12,0,0,631,632,5,41,0,0,632,59,1,0,0,0,633,634,5,42,0,0,634,635,
        3,10,5,0,635,636,5,43,0,0,636,637,5,115,0,0,637,638,3,12,6,0,638,
        639,5,44,0,0,639,640,5,115,0,0,640,641,3,12,6,0,641,643,3,62,31,
        0,642,644,3,64,32,0,643,642,1,0,0,0,643,644,1,0,0,0,644,646,1,0,
        0,0,645,647,3,66,33,0,646,645,1,0,0,0,646,647,1,0,0,0,647,651,1,
        0,0,0,648,650,3,82,41,0,649,648,1,0,0,0,650,653,1,0,0,0,651,649,
        1,0,0,0,651,652,1,0,0,0,652,654,1,0,0,0,653,651,1,0,0,0,654,655,
        5,12,0,0,655,656,5,42,0,0,656,61,1,0,0,0,657,658,5,45,0,0,658,659,
        3,112,56,0,659,660,5,12,0,0,660,661,5,45,0,0,661,668,1,0,0,0,662,
        663,5,46,0,0,663,664,3,86,43,0,664,665,5,12,0,0,665,666,5,46,0,0,
        666,668,1,0,0,0,667,657,1,0,0,0,667,662,1,0,0,0,668,63,1,0,0,0,669,
        670,5,47,0,0,670,671,3,86,43,0,671,672,5,12,0,0,672,673,5,47,0,0,
        673,65,1,0,0,0,674,683,5,48,0,0,675,676,3,10,5,0,676,679,5,115,0,
        0,677,680,3,10,5,0,678,680,5,49,0,0,679,677,1,0,0,0,679,678,1,0,
        0,0,680,682,1,0,0,0,681,675,1,0,0,0,682,685,1,0,0,0,683,681,1,0,
        0,0,683,684,1,0,0,0,684,686,1,0,0,0,685,683,1,0,0,0,686,687,5,12,
        0,0,687,688,5,48,0,0,688,67,1,0,0,0,689,690,5,51,0,0,690,694,3,10,
        5,0,691,693,3,70,35,0,692,691,1,0,0,0,693,696,1,0,0,0,694,692,1,
        0,0,0,694,695,1,0,0,0,695,697,1,0,0,0,696,694,1,0,0,0,697,698,5,
        12,0,0,698,699,5,51,0,0,699,69,1,0,0,0,700,705,3,6,3,0,701,705,3,
        72,36,0,702,705,3,74,37,0,703,705,3,82,41,0,704,700,1,0,0,0,704,
        701,1,0,0,0,704,702,1,0,0,0,704,703,1,0,0,0,705,71,1,0,0,0,706,712,
        5,16,0,0,707,708,3,10,5,0,708,709,5,113,0,0,709,710,3,10,5,0,710,
        713,1,0,0,0,711,713,3,4,2,0,712,707,1,0,0,0,712,711,1,0,0,0,713,
        714,1,0,0,0,714,712,1,0,0,0,714,715,1,0,0,0,715,716,1,0,0,0,716,
        717,5,12,0,0,717,718,5,16,0,0,718,73,1,0,0,0,719,721,5,52,0,0,720,
        722,3,10,5,0,721,720,1,0,0,0,722,723,1,0,0,0,723,721,1,0,0,0,723,
        724,1,0,0,0,724,725,1,0,0,0,725,726,5,12,0,0,726,727,5,52,0,0,727,
        75,1,0,0,0,728,729,5,53,0,0,729,730,5,51,0,0,730,734,3,10,5,0,731,
        733,3,70,35,0,732,731,1,0,0,0,733,736,1,0,0,0,734,732,1,0,0,0,734,
        735,1,0,0,0,735,737,1,0,0,0,736,734,1,0,0,0,737,738,5,50,0,0,738,
        739,5,115,0,0,739,740,5,128,0,0,740,741,5,12,0,0,741,742,5,53,0,
        0,742,743,5,51,0,0,743,77,1,0,0,0,744,745,5,54,0,0,745,746,3,10,
        5,0,746,750,5,56,0,0,747,749,3,22,11,0,748,747,1,0,0,0,749,752,1,
        0,0,0,750,748,1,0,0,0,750,751,1,0,0,0,751,753,1,0,0,0,752,750,1,
        0,0,0,753,754,5,12,0,0,754,755,5,56,0,0,755,756,3,38,19,0,756,757,
        5,12,0,0,757,758,5,54,0,0,758,79,1,0,0,0,759,760,5,2,0,0,760,761,
        3,10,5,0,761,770,5,122,0,0,762,767,3,16,8,0,763,764,5,114,0,0,764,
        766,3,16,8,0,765,763,1,0,0,0,766,769,1,0,0,0,767,765,1,0,0,0,767,
        768,1,0,0,0,768,771,1,0,0,0,769,767,1,0,0,0,770,762,1,0,0,0,770,
        771,1,0,0,0,771,772,1,0,0,0,772,773,5,123,0,0,773,777,3,86,43,0,
        774,776,3,82,41,0,775,774,1,0,0,0,776,779,1,0,0,0,777,775,1,0,0,
        0,777,778,1,0,0,0,778,780,1,0,0,0,779,777,1,0,0,0,780,781,5,12,0,
        0,781,782,5,2,0,0,782,81,1,0,0,0,783,784,5,55,0,0,784,785,3,12,6,
        0,785,83,1,0,0,0,786,787,3,12,6,0,787,789,5,122,0,0,788,790,3,26,
        13,0,789,788,1,0,0,0,789,790,1,0,0,0,790,791,1,0,0,0,791,792,5,123,
        0,0,792,85,1,0,0,0,793,796,3,88,44,0,794,795,5,57,0,0,795,797,3,
        86,43,0,796,794,1,0,0,0,796,797,1,0,0,0,797,87,1,0,0,0,798,803,3,
        90,45,0,799,800,5,58,0,0,800,802,3,90,45,0,801,799,1,0,0,0,802,805,
        1,0,0,0,803,801,1,0,0,0,803,804,1,0,0,0,804,89,1,0,0,0,805,803,1,
        0,0,0,806,811,3,92,46,0,807,808,5,59,0,0,808,810,3,92,46,0,809,807,
        1,0,0,0,810,813,1,0,0,0,811,809,1,0,0,0,811,812,1,0,0,0,812,91,1,
        0,0,0,813,811,1,0,0,0,814,815,5,60,0,0,815,818,3,92,46,0,816,818,
        3,94,47,0,817,814,1,0,0,0,817,816,1,0,0,0,818,93,1,0,0,0,819,874,
        5,61,0,0,820,874,5,62,0,0,821,822,5,122,0,0,822,823,3,86,43,0,823,
        824,5,123,0,0,824,874,1,0,0,0,825,874,3,98,49,0,826,874,3,102,51,
        0,827,874,3,106,53,0,828,874,3,84,42,0,829,843,3,112,56,0,830,831,
        3,96,48,0,831,832,3,112,56,0,832,844,1,0,0,0,833,834,5,63,0,0,834,
        844,3,112,56,0,835,836,5,60,0,0,836,837,5,63,0,0,837,844,3,112,56,
        0,838,839,5,64,0,0,839,844,3,10,5,0,840,841,5,65,0,0,841,842,5,66,
        0,0,842,844,3,18,9,0,843,830,1,0,0,0,843,833,1,0,0,0,843,835,1,0,
        0,0,843,838,1,0,0,0,843,840,1,0,0,0,844,874,1,0,0,0,845,846,7,2,
        0,0,846,847,5,122,0,0,847,848,3,112,56,0,848,849,5,123,0,0,849,874,
        1,0,0,0,850,851,5,70,0,0,851,852,5,122,0,0,852,853,3,112,56,0,853,
        854,5,114,0,0,854,855,3,112,56,0,855,856,5,123,0,0,856,874,1,0,0,
        0,857,858,5,71,0,0,858,859,5,122,0,0,859,860,3,112,56,0,860,861,
        5,114,0,0,861,862,5,128,0,0,862,863,5,123,0,0,863,874,1,0,0,0,864,
        865,5,72,0,0,865,866,3,12,6,0,866,867,5,8,0,0,867,868,3,112,56,0,
        868,869,5,66,0,0,869,870,3,112,56,0,870,874,1,0,0,0,871,872,7,3,
        0,0,872,874,3,12,6,0,873,819,1,0,0,0,873,820,1,0,0,0,873,821,1,0,
        0,0,873,825,1,0,0,0,873,826,1,0,0,0,873,827,1,0,0,0,873,828,1,0,
        0,0,873,829,1,0,0,0,873,845,1,0,0,0,873,850,1,0,0,0,873,857,1,0,
        0,0,873,864,1,0,0,0,873,871,1,0,0,0,874,95,1,0,0,0,875,876,7,4,0,
        0,876,97,1,0,0,0,877,878,5,76,0,0,878,879,3,100,50,0,879,880,3,86,
        43,0,880,881,5,12,0,0,881,882,5,76,0,0,882,890,1,0,0,0,883,884,5,
        77,0,0,884,885,3,100,50,0,885,886,3,86,43,0,886,887,5,12,0,0,887,
        888,5,77,0,0,888,890,1,0,0,0,889,877,1,0,0,0,889,883,1,0,0,0,890,
        99,1,0,0,0,891,896,5,130,0,0,892,893,5,115,0,0,893,897,3,18,9,0,
        894,895,5,63,0,0,895,897,3,112,56,0,896,892,1,0,0,0,896,894,1,0,
        0,0,897,101,1,0,0,0,898,899,5,78,0,0,899,901,3,122,61,0,900,902,
        3,104,52,0,901,900,1,0,0,0,902,903,1,0,0,0,903,901,1,0,0,0,903,904,
        1,0,0,0,904,910,1,0,0,0,905,906,5,79,0,0,906,907,3,86,43,0,907,908,
        5,12,0,0,908,909,5,79,0,0,909,911,1,0,0,0,910,905,1,0,0,0,910,911,
        1,0,0,0,911,912,1,0,0,0,912,913,5,12,0,0,913,914,5,78,0,0,914,103,
        1,0,0,0,915,916,5,32,0,0,916,917,3,18,9,0,917,918,5,40,0,0,918,921,
        5,130,0,0,919,920,5,66,0,0,920,922,3,18,9,0,921,919,1,0,0,0,921,
        922,1,0,0,0,922,923,1,0,0,0,923,924,3,86,43,0,924,925,5,12,0,0,925,
        926,5,32,0,0,926,105,1,0,0,0,927,928,5,14,0,0,928,929,5,113,0,0,
        929,930,5,16,0,0,930,931,5,113,0,0,931,932,3,10,5,0,932,933,5,122,
        0,0,933,938,3,108,54,0,934,935,5,114,0,0,935,937,3,108,54,0,936,
        934,1,0,0,0,937,940,1,0,0,0,938,936,1,0,0,0,938,939,1,0,0,0,939,
        941,1,0,0,0,940,938,1,0,0,0,941,942,5,123,0,0,942,107,1,0,0,0,943,
        944,7,5,0,0,944,945,5,115,0,0,945,946,3,110,55,0,946,109,1,0,0,0,
        947,966,3,112,56,0,948,962,5,126,0,0,949,950,3,10,5,0,950,951,5,
        115,0,0,951,959,3,110,55,0,952,953,5,114,0,0,953,954,3,10,5,0,954,
        955,5,115,0,0,955,956,3,110,55,0,956,958,1,0,0,0,957,952,1,0,0,0,
        958,961,1,0,0,0,959,957,1,0,0,0,959,960,1,0,0,0,960,963,1,0,0,0,
        961,959,1,0,0,0,962,949,1,0,0,0,962,963,1,0,0,0,963,964,1,0,0,0,
        964,966,5,127,0,0,965,947,1,0,0,0,965,948,1,0,0,0,966,111,1,0,0,
        0,967,968,3,114,57,0,968,113,1,0,0,0,969,974,3,116,58,0,970,971,
        7,6,0,0,971,973,3,116,58,0,972,970,1,0,0,0,973,976,1,0,0,0,974,972,
        1,0,0,0,974,975,1,0,0,0,975,115,1,0,0,0,976,974,1,0,0,0,977,982,
        3,118,59,0,978,979,5,121,0,0,979,981,3,118,59,0,980,978,1,0,0,0,
        981,984,1,0,0,0,982,980,1,0,0,0,982,983,1,0,0,0,983,117,1,0,0,0,
        984,982,1,0,0,0,985,986,5,120,0,0,986,989,3,118,59,0,987,989,3,120,
        60,0,988,985,1,0,0,0,988,987,1,0,0,0,989,119,1,0,0,0,990,1040,3,
        128,64,0,991,1040,5,90,0,0,992,1040,3,122,61,0,993,994,5,122,0,0,
        994,995,3,112,56,0,995,996,5,123,0,0,996,1040,1,0,0,0,997,998,7,
        7,0,0,998,999,5,122,0,0,999,1000,3,112,56,0,1000,1001,5,123,0,0,
        1001,1040,1,0,0,0,1002,1003,5,85,0,0,1003,1004,5,122,0,0,1004,1005,
        3,112,56,0,1005,1006,5,114,0,0,1006,1007,3,112,56,0,1007,1008,5,
        123,0,0,1008,1040,1,0,0,0,1009,1010,5,3,0,0,1010,1011,5,122,0,0,
        1011,1012,3,112,56,0,1012,1013,5,123,0,0,1013,1040,1,0,0,0,1014,
        1015,5,4,0,0,1015,1016,5,122,0,0,1016,1017,3,12,6,0,1017,1018,5,
        123,0,0,1018,1040,1,0,0,0,1019,1020,5,102,0,0,1020,1021,5,130,0,
        0,1021,1022,5,63,0,0,1022,1023,3,112,56,0,1023,1024,5,86,0,0,1024,
        1025,3,112,56,0,1025,1026,5,12,0,0,1026,1027,5,102,0,0,1027,1040,
        1,0,0,0,1028,1029,5,5,0,0,1029,1030,5,130,0,0,1030,1031,5,63,0,0,
        1031,1032,3,112,56,0,1032,1033,5,11,0,0,1033,1034,3,86,43,0,1034,
        1035,5,12,0,0,1035,1036,5,5,0,0,1036,1040,1,0,0,0,1037,1038,5,87,
        0,0,1038,1040,3,124,62,0,1039,990,1,0,0,0,1039,991,1,0,0,0,1039,
        992,1,0,0,0,1039,993,1,0,0,0,1039,997,1,0,0,0,1039,1002,1,0,0,0,
        1039,1009,1,0,0,0,1039,1014,1,0,0,0,1039,1019,1,0,0,0,1039,1028,
        1,0,0,0,1039,1037,1,0,0,0,1040,121,1,0,0,0,1041,1057,7,8,0,0,1042,
        1050,5,113,0,0,1043,1051,3,10,5,0,1044,1051,5,15,0,0,1045,1051,5,
        16,0,0,1046,1051,5,80,0,0,1047,1051,5,82,0,0,1048,1051,5,81,0,0,
        1049,1051,5,14,0,0,1050,1043,1,0,0,0,1050,1044,1,0,0,0,1050,1045,
        1,0,0,0,1050,1046,1,0,0,0,1050,1047,1,0,0,0,1050,1048,1,0,0,0,1050,
        1049,1,0,0,0,1051,1056,1,0,0,0,1052,1053,5,124,0,0,1053,1054,5,129,
        0,0,1054,1056,5,125,0,0,1055,1042,1,0,0,0,1055,1052,1,0,0,0,1056,
        1059,1,0,0,0,1057,1055,1,0,0,0,1057,1058,1,0,0,0,1058,123,1,0,0,
        0,1059,1057,1,0,0,0,1060,1121,3,130,65,0,1061,1121,5,90,0,0,1062,
        1063,5,96,0,0,1063,1076,5,126,0,0,1064,1065,5,128,0,0,1065,1066,
        5,115,0,0,1066,1073,3,124,62,0,1067,1068,5,114,0,0,1068,1069,5,128,
        0,0,1069,1070,5,115,0,0,1070,1072,3,124,62,0,1071,1067,1,0,0,0,1072,
        1075,1,0,0,0,1073,1071,1,0,0,0,1073,1074,1,0,0,0,1074,1077,1,0,0,
        0,1075,1073,1,0,0,0,1076,1064,1,0,0,0,1076,1077,1,0,0,0,1077,1078,
        1,0,0,0,1078,1121,5,127,0,0,1079,1080,7,9,0,0,1080,1082,5,124,0,
        0,1081,1083,3,126,63,0,1082,1081,1,0,0,0,1082,1083,1,0,0,0,1083,
        1084,1,0,0,0,1084,1121,5,125,0,0,1085,1086,5,103,0,0,1086,1099,5,
        126,0,0,1087,1088,5,128,0,0,1088,1089,5,115,0,0,1089,1096,3,124,
        62,0,1090,1091,5,114,0,0,1091,1092,5,128,0,0,1092,1093,5,115,0,0,
        1093,1095,3,124,62,0,1094,1090,1,0,0,0,1095,1098,1,0,0,0,1096,1094,
        1,0,0,0,1096,1097,1,0,0,0,1097,1100,1,0,0,0,1098,1096,1,0,0,0,1099,
        1087,1,0,0,0,1099,1100,1,0,0,0,1100,1101,1,0,0,0,1101,1121,5,127,
        0,0,1102,1103,5,102,0,0,1103,1117,5,126,0,0,1104,1105,3,124,62,0,
        1105,1106,5,109,0,0,1106,1114,3,124,62,0,1107,1108,5,114,0,0,1108,
        1109,3,124,62,0,1109,1110,5,109,0,0,1110,1111,3,124,62,0,1111,1113,
        1,0,0,0,1112,1107,1,0,0,0,1113,1116,1,0,0,0,1114,1112,1,0,0,0,1114,
        1115,1,0,0,0,1115,1118,1,0,0,0,1116,1114,1,0,0,0,1117,1104,1,0,0,
        0,1117,1118,1,0,0,0,1118,1119,1,0,0,0,1119,1121,5,127,0,0,1120,1060,
        1,0,0,0,1120,1061,1,0,0,0,1120,1062,1,0,0,0,1120,1079,1,0,0,0,1120,
        1085,1,0,0,0,1120,1102,1,0,0,0,1121,125,1,0,0,0,1122,1127,3,124,
        62,0,1123,1124,5,114,0,0,1124,1126,3,124,62,0,1125,1123,1,0,0,0,
        1126,1129,1,0,0,0,1127,1125,1,0,0,0,1127,1128,1,0,0,0,1128,127,1,
        0,0,0,1129,1127,1,0,0,0,1130,1131,7,10,0,0,1131,129,1,0,0,0,1132,
        1136,3,128,64,0,1133,1134,5,120,0,0,1134,1136,5,129,0,0,1135,1132,
        1,0,0,0,1135,1133,1,0,0,0,1136,131,1,0,0,0,1137,1139,5,120,0,0,1138,
        1137,1,0,0,0,1138,1139,1,0,0,0,1139,1140,1,0,0,0,1140,1141,5,129,
        0,0,1141,133,1,0,0,0,104,136,140,142,144,152,159,170,182,193,198,
        203,208,225,241,247,256,267,284,293,304,315,330,341,349,359,364,
        373,378,383,388,393,398,401,406,416,421,428,433,458,464,474,479,
        493,502,521,534,552,557,566,582,591,603,620,627,643,646,651,667,
        679,683,694,704,712,714,723,734,750,767,770,777,789,796,803,811,
        817,843,873,889,896,903,910,921,938,959,962,965,974,982,988,1039,
        1050,1055,1057,1073,1076,1082,1096,1099,1114,1117,1120,1127,1135,
        1138
    ];

    private static __ATN: antlr.ATN;
    public static get _ATN(): antlr.ATN {
        if (!UnvibeParser.__ATN) {
            UnvibeParser.__ATN = new antlr.ATNDeserializer().deserialize(UnvibeParser._serializedATN);
        }

        return UnvibeParser.__ATN;
    }


    private static readonly vocabulary = new antlr.Vocabulary(UnvibeParser.literalNames, UnvibeParser.symbolicNames, []);

    public override get vocabulary(): antlr.Vocabulary {
        return UnvibeParser.vocabulary;
    }

    private static readonly decisionsToDFA = UnvibeParser._ATN.decisionToState.map( (ds: antlr.DecisionState, index: number) => new antlr.DFA(ds, index) );
}

export class ProgramContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public EOF(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.EOF, 0)!;
    }
    public importDecl(): ImportDeclContext[];
    public importDecl(i: number): ImportDeclContext | null;
    public importDecl(i?: number): ImportDeclContext[] | ImportDeclContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ImportDeclContext);
        }

        return this.getRuleContext(i, ImportDeclContext);
    }
    public moduleDecl(): ModuleDeclContext[];
    public moduleDecl(i: number): ModuleDeclContext | null;
    public moduleDecl(i?: number): ModuleDeclContext[] | ModuleDeclContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ModuleDeclContext);
        }

        return this.getRuleContext(i, ModuleDeclContext);
    }
    public externalModule(): ExternalModuleContext[];
    public externalModule(i: number): ExternalModuleContext | null;
    public externalModule(i?: number): ExternalModuleContext[] | ExternalModuleContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExternalModuleContext);
        }

        return this.getRuleContext(i, ExternalModuleContext);
    }
    public metadata(): MetadataContext[];
    public metadata(i: number): MetadataContext | null;
    public metadata(i?: number): MetadataContext[] | MetadataContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MetadataContext);
        }

        return this.getRuleContext(i, MetadataContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_program;
    }
}


export class ImportDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IMPORT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IMPORT, 0)!;
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public wildcardReference(): WildcardReferenceContext | null {
        return this.getRuleContext(0, WildcardReferenceContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_importDecl;
    }
}


export class WildcardReferenceContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public DOT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.DOT, 0)!;
    }
    public STAR(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.STAR, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_wildcardReference;
    }
}


export class DeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeDecl(): TypeDeclContext | null {
        return this.getRuleContext(0, TypeDeclContext);
    }
    public operation(): OperationContext | null {
        return this.getRuleContext(0, OperationContext);
    }
    public typestate(): TypestateContext | null {
        return this.getRuleContext(0, TypestateContext);
    }
    public session(): SessionContext | null {
        return this.getRuleContext(0, SessionContext);
    }
    public role(): RoleContext | null {
        return this.getRuleContext(0, RoleContext);
    }
    public composition(): CompositionContext | null {
        return this.getRuleContext(0, CompositionContext);
    }
    public refinement(): RefinementContext | null {
        return this.getRuleContext(0, RefinementContext);
    }
    public constraint(): ConstraintContext | null {
        return this.getRuleContext(0, ConstraintContext);
    }
    public predicateDecl(): PredicateDeclContext | null {
        return this.getRuleContext(0, PredicateDeclContext);
    }
    public metadata(): MetadataContext | null {
        return this.getRuleContext(0, MetadataContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_declaration;
    }
}


export class MetadataContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public DESCRIPTION(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.DESCRIPTION, 0)!;
    }
    public STRING(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.STRING, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_metadata;
    }
}


export class NameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IDENT, 0);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_name;
    }
}


export class ReferenceContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.DOT);
    	} else {
    		return this.getToken(UnvibeParser.DOT, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_reference;
    }
}


export class TypeDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public TYPE(): antlr.TerminalNode[];
    public TYPE(i: number): antlr.TerminalNode | null;
    public TYPE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.TYPE);
    	} else {
    		return this.getToken(UnvibeParser.TYPE, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public typeExpr(): TypeExprContext {
        return this.getRuleContext(0, TypeExprContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public LPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LPAREN, 0);
    }
    public parameter(): ParameterContext[];
    public parameter(i: number): ParameterContext | null;
    public parameter(i?: number): ParameterContext[] | ParameterContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ParameterContext);
        }

        return this.getRuleContext(i, ParameterContext);
    }
    public RPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RPAREN, 0);
    }
    public WHERE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.WHERE, 0);
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public satisfiesClause(): SatisfiesClauseContext[];
    public satisfiesClause(i: number): SatisfiesClauseContext | null;
    public satisfiesClause(i?: number): SatisfiesClauseContext[] | SatisfiesClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SatisfiesClauseContext);
        }

        return this.getRuleContext(i, SatisfiesClauseContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_typeDecl;
    }
}


export class ParameterContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public COLON(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.COLON, 0)!;
    }
    public typeExpr(): TypeExprContext {
        return this.getRuleContext(0, TypeExprContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_parameter;
    }
}


export class TypeExprContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeAtom(): TypeAtomContext {
        return this.getRuleContext(0, TypeAtomContext)!;
    }
    public DOT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.DOT, 0);
    }
    public PICK(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.PICK, 0);
    }
    public LPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LPAREN, 0);
    }
    public names(): NamesContext | null {
        return this.getRuleContext(0, NamesContext);
    }
    public RPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RPAREN, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_typeExpr;
    }
}


export class TypeAtomContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public NEVER(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.NEVER, 0);
    }
    public UNIT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.UNIT, 0);
    }
    public BOOL(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.BOOL, 0);
    }
    public INT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.INT, 0);
    }
    public STRING_TYPE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING_TYPE, 0);
    }
    public LITERAL(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LITERAL, 0);
    }
    public signedScalar(): SignedScalarContext | null {
        return this.getRuleContext(0, SignedScalarContext);
    }
    public REF(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.REF, 0);
    }
    public reference(): ReferenceContext | null {
        return this.getRuleContext(0, ReferenceContext);
    }
    public LPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LPAREN, 0);
    }
    public terms(): TermsContext | null {
        return this.getRuleContext(0, TermsContext);
    }
    public RPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RPAREN, 0);
    }
    public PRODUCT(): antlr.TerminalNode[];
    public PRODUCT(i: number): antlr.TerminalNode | null;
    public PRODUCT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.PRODUCT);
    	} else {
    		return this.getToken(UnvibeParser.PRODUCT, i);
    	}
    }
    public END(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.END, 0);
    }
    public field(): FieldContext[];
    public field(i: number): FieldContext | null;
    public field(i?: number): FieldContext[] | FieldContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FieldContext);
        }

        return this.getRuleContext(i, FieldContext);
    }
    public SUM(): antlr.TerminalNode[];
    public SUM(i: number): antlr.TerminalNode | null;
    public SUM(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.SUM);
    	} else {
    		return this.getToken(UnvibeParser.SUM, i);
    	}
    }
    public INTERSECT(): antlr.TerminalNode[];
    public INTERSECT(i: number): antlr.TerminalNode | null;
    public INTERSECT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.INTERSECT);
    	} else {
    		return this.getToken(UnvibeParser.INTERSECT, i);
    	}
    }
    public typeExpr(): TypeExprContext[];
    public typeExpr(i: number): TypeExprContext | null;
    public typeExpr(i?: number): TypeExprContext[] | TypeExprContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeExprContext);
        }

        return this.getRuleContext(i, TypeExprContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public RELATION(): antlr.TerminalNode[];
    public RELATION(i: number): antlr.TerminalNode | null;
    public RELATION(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.RELATION);
    	} else {
    		return this.getToken(UnvibeParser.RELATION, i);
    	}
    }
    public WHERE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.WHERE, 0);
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public LIST(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LIST, 0);
    }
    public LBRACK(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LBRACK, 0);
    }
    public RBRACK(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RBRACK, 0);
    }
    public lengthBounds(): LengthBoundsContext | null {
        return this.getRuleContext(0, LengthBoundsContext);
    }
    public SET(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.SET, 0);
    }
    public sizeBounds(): SizeBoundsContext | null {
        return this.getRuleContext(0, SizeBoundsContext);
    }
    public MAP(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MAP, 0);
    }
    public RECORD(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RECORD, 0);
    }
    public RESULT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RESULT, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_typeAtom;
    }
}


export class FieldContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public COLON(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.COLON, 0)!;
    }
    public typeExpr(): TypeExprContext {
        return this.getRuleContext(0, TypeExprContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_field;
    }
}


export class NamesContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_names;
    }
}


export class TermsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public term(): TermContext[];
    public term(i: number): TermContext | null;
    public term(i?: number): TermContext[] | TermContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TermContext);
        }

        return this.getRuleContext(i, TermContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_terms;
    }
}


export class LengthBoundsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public MIN_LENGTH(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MIN_LENGTH, 0);
    }
    public EQ(): antlr.TerminalNode[];
    public EQ(i: number): antlr.TerminalNode | null;
    public EQ(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.EQ);
    	} else {
    		return this.getToken(UnvibeParser.EQ, i);
    	}
    }
    public UINT(): antlr.TerminalNode[];
    public UINT(i: number): antlr.TerminalNode | null;
    public UINT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.UINT);
    	} else {
    		return this.getToken(UnvibeParser.UINT, i);
    	}
    }
    public COMMA(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.COMMA, 0);
    }
    public MAX_LENGTH(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MAX_LENGTH, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_lengthBounds;
    }
}


export class SizeBoundsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public MIN_SIZE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MIN_SIZE, 0);
    }
    public EQ(): antlr.TerminalNode[];
    public EQ(i: number): antlr.TerminalNode | null;
    public EQ(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.EQ);
    	} else {
    		return this.getToken(UnvibeParser.EQ, i);
    	}
    }
    public UINT(): antlr.TerminalNode[];
    public UINT(i: number): antlr.TerminalNode | null;
    public UINT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.UINT);
    	} else {
    		return this.getToken(UnvibeParser.UINT, i);
    	}
    }
    public COMMA(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.COMMA, 0);
    }
    public MAX_SIZE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MAX_SIZE, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_sizeBounds;
    }
}


export class OperationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public OPERATION(): antlr.TerminalNode[];
    public OPERATION(i: number): antlr.TerminalNode | null;
    public OPERATION(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.OPERATION);
    	} else {
    		return this.getToken(UnvibeParser.OPERATION, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public context(): ContextContext | null {
        return this.getRuleContext(0, ContextContext);
    }
    public INPUT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.INPUT, 0);
    }
    public COLON(): antlr.TerminalNode[];
    public COLON(i: number): antlr.TerminalNode | null;
    public COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COLON);
    	} else {
    		return this.getToken(UnvibeParser.COLON, i);
    	}
    }
    public typeExpr(): TypeExprContext[];
    public typeExpr(i: number): TypeExprContext | null;
    public typeExpr(i?: number): TypeExprContext[] | TypeExprContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeExprContext);
        }

        return this.getRuleContext(i, TypeExprContext);
    }
    public NEXT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.NEXT, 0);
    }
    public OUTPUT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.OUTPUT, 0);
    }
    public equation(): EquationContext | null {
        return this.getRuleContext(0, EquationContext);
    }
    public satisfiesClause(): SatisfiesClauseContext[];
    public satisfiesClause(i: number): SatisfiesClauseContext | null;
    public satisfiesClause(i?: number): SatisfiesClauseContext[] | SatisfiesClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SatisfiesClauseContext);
        }

        return this.getRuleContext(i, SatisfiesClauseContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_operation;
    }
}


export class ContextContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public CONTEXT(): antlr.TerminalNode[];
    public CONTEXT(i: number): antlr.TerminalNode | null;
    public CONTEXT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.CONTEXT);
    	} else {
    		return this.getToken(UnvibeParser.CONTEXT, i);
    	}
    }
    public END(): antlr.TerminalNode[];
    public END(i: number): antlr.TerminalNode | null;
    public END(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.END);
    	} else {
    		return this.getToken(UnvibeParser.END, i);
    	}
    }
    public STATE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STATE, 0);
    }
    public COLON(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.COLON, 0);
    }
    public typeExpr(): TypeExprContext | null {
        return this.getRuleContext(0, TypeExprContext);
    }
    public field(): FieldContext[];
    public field(i: number): FieldContext | null;
    public field(i?: number): FieldContext[] | FieldContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FieldContext);
        }

        return this.getRuleContext(i, FieldContext);
    }
    public REQUIRES(): antlr.TerminalNode[];
    public REQUIRES(i: number): antlr.TerminalNode | null;
    public REQUIRES(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.REQUIRES);
    	} else {
    		return this.getToken(UnvibeParser.REQUIRES, i);
    	}
    }
    public namedRef(): NamedRefContext[];
    public namedRef(i: number): NamedRefContext | null;
    public namedRef(i?: number): NamedRefContext[] | NamedRefContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NamedRefContext);
        }

        return this.getRuleContext(i, NamedRefContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_context;
    }
}


export class NamedRefContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public COLON(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.COLON, 0)!;
    }
    public reference(): ReferenceContext {
        return this.getRuleContext(0, ReferenceContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_namedRef;
    }
}


export class EquationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public EQUATION(): antlr.TerminalNode[];
    public EQUATION(i: number): antlr.TerminalNode | null;
    public EQUATION(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.EQUATION);
    	} else {
    		return this.getToken(UnvibeParser.EQUATION, i);
    	}
    }
    public predicate(): PredicateContext {
        return this.getRuleContext(0, PredicateContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_equation;
    }
}


export class TypestateContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public TYPESTATE(): antlr.TerminalNode[];
    public TYPESTATE(i: number): antlr.TerminalNode | null;
    public TYPESTATE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.TYPESTATE);
    	} else {
    		return this.getToken(UnvibeParser.TYPESTATE, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public STATES(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.STATES, 0)!;
    }
    public COLON(): antlr.TerminalNode[];
    public COLON(i: number): antlr.TerminalNode | null;
    public COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COLON);
    	} else {
    		return this.getToken(UnvibeParser.COLON, i);
    	}
    }
    public typeExpr(): TypeExprContext[];
    public typeExpr(i: number): TypeExprContext | null;
    public typeExpr(i?: number): TypeExprContext[] | TypeExprContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeExprContext);
        }

        return this.getRuleContext(i, TypeExprContext);
    }
    public INITIAL(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.INITIAL, 0)!;
    }
    public OPERATIONS(): antlr.TerminalNode[];
    public OPERATIONS(i: number): antlr.TerminalNode | null;
    public OPERATIONS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.OPERATIONS);
    	} else {
    		return this.getToken(UnvibeParser.OPERATIONS, i);
    	}
    }
    public END(): antlr.TerminalNode[];
    public END(i: number): antlr.TerminalNode | null;
    public END(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.END);
    	} else {
    		return this.getToken(UnvibeParser.END, i);
    	}
    }
    public TERMINAL(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.TERMINAL, 0);
    }
    public namedRef(): NamedRefContext[];
    public namedRef(i: number): NamedRefContext | null;
    public namedRef(i?: number): NamedRefContext[] | NamedRefContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NamedRefContext);
        }

        return this.getRuleContext(i, NamedRefContext);
    }
    public INVARIANT(): antlr.TerminalNode[];
    public INVARIANT(i: number): antlr.TerminalNode | null;
    public INVARIANT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.INVARIANT);
    	} else {
    		return this.getToken(UnvibeParser.INVARIANT, i);
    	}
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public satisfiesClause(): SatisfiesClauseContext[];
    public satisfiesClause(i: number): SatisfiesClauseContext | null;
    public satisfiesClause(i?: number): SatisfiesClauseContext[] | SatisfiesClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SatisfiesClauseContext);
        }

        return this.getRuleContext(i, SatisfiesClauseContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_typestate;
    }
}


export class SessionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SESSION(): antlr.TerminalNode[];
    public SESSION(i: number): antlr.TerminalNode | null;
    public SESSION(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.SESSION);
    	} else {
    		return this.getToken(UnvibeParser.SESSION, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public PARTICIPANTS(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.PARTICIPANTS, 0)!;
    }
    public names(): NamesContext {
        return this.getRuleContext(0, NamesContext)!;
    }
    public globalSteps(): GlobalStepsContext {
        return this.getRuleContext(0, GlobalStepsContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public satisfiesClause(): SatisfiesClauseContext[];
    public satisfiesClause(i: number): SatisfiesClauseContext | null;
    public satisfiesClause(i?: number): SatisfiesClauseContext[] | SatisfiesClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SatisfiesClauseContext);
        }

        return this.getRuleContext(i, SatisfiesClauseContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_session;
    }
}


export class GlobalStepsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public globalStep(): GlobalStepContext[];
    public globalStep(i: number): GlobalStepContext | null;
    public globalStep(i?: number): GlobalStepContext[] | GlobalStepContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GlobalStepContext);
        }

        return this.getRuleContext(i, GlobalStepContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_globalSteps;
    }
}


export class GlobalStepContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SEND(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.SEND, 0);
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public ARROW(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.ARROW, 0);
    }
    public COLON(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.COLON, 0);
    }
    public reference(): ReferenceContext | null {
        return this.getRuleContext(0, ReferenceContext);
    }
    public SEQ(): antlr.TerminalNode[];
    public SEQ(i: number): antlr.TerminalNode | null;
    public SEQ(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.SEQ);
    	} else {
    		return this.getToken(UnvibeParser.SEQ, i);
    	}
    }
    public globalSteps(): GlobalStepsContext | null {
        return this.getRuleContext(0, GlobalStepsContext);
    }
    public END(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.END, 0);
    }
    public BRANCH(): antlr.TerminalNode[];
    public BRANCH(i: number): antlr.TerminalNode | null;
    public BRANCH(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.BRANCH);
    	} else {
    		return this.getToken(UnvibeParser.BRANCH, i);
    	}
    }
    public globalCase(): GlobalCaseContext[];
    public globalCase(i: number): GlobalCaseContext | null;
    public globalCase(i?: number): GlobalCaseContext[] | GlobalCaseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GlobalCaseContext);
        }

        return this.getRuleContext(i, GlobalCaseContext);
    }
    public LOOP(): antlr.TerminalNode[];
    public LOOP(i: number): antlr.TerminalNode | null;
    public LOOP(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.LOOP);
    	} else {
    		return this.getToken(UnvibeParser.LOOP, i);
    	}
    }
    public CONTINUE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.CONTINUE, 0);
    }
    public DONE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.DONE, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_globalStep;
    }
}


export class GlobalCaseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public CASE(): antlr.TerminalNode[];
    public CASE(i: number): antlr.TerminalNode | null;
    public CASE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.CASE);
    	} else {
    		return this.getToken(UnvibeParser.CASE, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public globalSteps(): GlobalStepsContext {
        return this.getRuleContext(0, GlobalStepsContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_globalCase;
    }
}


export class RoleContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ROLE(): antlr.TerminalNode[];
    public ROLE(i: number): antlr.TerminalNode | null;
    public ROLE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.ROLE);
    	} else {
    		return this.getToken(UnvibeParser.ROLE, i);
    	}
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public localSteps(): LocalStepsContext | null {
        return this.getRuleContext(0, LocalStepsContext);
    }
    public CONJUGATE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.CONJUGATE, 0);
    }
    public reference(): ReferenceContext | null {
        return this.getRuleContext(0, ReferenceContext);
    }
    public PROJECT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.PROJECT, 0);
    }
    public FOR(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.FOR, 0);
    }
    public satisfiesClause(): SatisfiesClauseContext[];
    public satisfiesClause(i: number): SatisfiesClauseContext | null;
    public satisfiesClause(i?: number): SatisfiesClauseContext[] | SatisfiesClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SatisfiesClauseContext);
        }

        return this.getRuleContext(i, SatisfiesClauseContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_role;
    }
}


export class LocalStepsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public localStep(): LocalStepContext[];
    public localStep(i: number): LocalStepContext | null;
    public localStep(i?: number): LocalStepContext[] | LocalStepContext | null {
        if (i === undefined) {
            return this.getRuleContexts(LocalStepContext);
        }

        return this.getRuleContext(i, LocalStepContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_localSteps;
    }
}


export class LocalStepContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext | null {
        return this.getRuleContext(0, NameContext);
    }
    public COLON(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.COLON, 0);
    }
    public reference(): ReferenceContext | null {
        return this.getRuleContext(0, ReferenceContext);
    }
    public SEND(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.SEND, 0);
    }
    public RECV(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RECV, 0);
    }
    public SEQ(): antlr.TerminalNode[];
    public SEQ(i: number): antlr.TerminalNode | null;
    public SEQ(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.SEQ);
    	} else {
    		return this.getToken(UnvibeParser.SEQ, i);
    	}
    }
    public localSteps(): LocalStepsContext | null {
        return this.getRuleContext(0, LocalStepsContext);
    }
    public END(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.END, 0);
    }
    public SELECT(): antlr.TerminalNode[];
    public SELECT(i: number): antlr.TerminalNode | null;
    public SELECT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.SELECT);
    	} else {
    		return this.getToken(UnvibeParser.SELECT, i);
    	}
    }
    public localCase(): LocalCaseContext[];
    public localCase(i: number): LocalCaseContext | null;
    public localCase(i?: number): LocalCaseContext[] | LocalCaseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(LocalCaseContext);
        }

        return this.getRuleContext(i, LocalCaseContext);
    }
    public OFFER(): antlr.TerminalNode[];
    public OFFER(i: number): antlr.TerminalNode | null;
    public OFFER(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.OFFER);
    	} else {
    		return this.getToken(UnvibeParser.OFFER, i);
    	}
    }
    public LOOP(): antlr.TerminalNode[];
    public LOOP(i: number): antlr.TerminalNode | null;
    public LOOP(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.LOOP);
    	} else {
    		return this.getToken(UnvibeParser.LOOP, i);
    	}
    }
    public CONTINUE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.CONTINUE, 0);
    }
    public DONE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.DONE, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_localStep;
    }
}


export class LocalCaseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public CASE(): antlr.TerminalNode[];
    public CASE(i: number): antlr.TerminalNode | null;
    public CASE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.CASE);
    	} else {
    		return this.getToken(UnvibeParser.CASE, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public localSteps(): LocalStepsContext {
        return this.getRuleContext(0, LocalStepsContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_localCase;
    }
}


export class CompositionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public COMPOSITION(): antlr.TerminalNode[];
    public COMPOSITION(i: number): antlr.TerminalNode | null;
    public COMPOSITION(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMPOSITION);
    	} else {
    		return this.getToken(UnvibeParser.COMPOSITION, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public SESSION(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.SESSION, 0)!;
    }
    public COLON(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.COLON, 0)!;
    }
    public reference(): ReferenceContext {
        return this.getRuleContext(0, ReferenceContext)!;
    }
    public PARTICIPANTS(): antlr.TerminalNode[];
    public PARTICIPANTS(i: number): antlr.TerminalNode | null;
    public PARTICIPANTS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.PARTICIPANTS);
    	} else {
    		return this.getToken(UnvibeParser.PARTICIPANTS, i);
    	}
    }
    public END(): antlr.TerminalNode[];
    public END(i: number): antlr.TerminalNode | null;
    public END(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.END);
    	} else {
    		return this.getToken(UnvibeParser.END, i);
    	}
    }
    public namedRef(): NamedRefContext[];
    public namedRef(i: number): NamedRefContext | null;
    public namedRef(i?: number): NamedRefContext[] | NamedRefContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NamedRefContext);
        }

        return this.getRuleContext(i, NamedRefContext);
    }
    public satisfiesClause(): SatisfiesClauseContext[];
    public satisfiesClause(i: number): SatisfiesClauseContext | null;
    public satisfiesClause(i?: number): SatisfiesClauseContext[] | SatisfiesClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SatisfiesClauseContext);
        }

        return this.getRuleContext(i, SatisfiesClauseContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_composition;
    }
}


export class RefinementContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public REFINEMENT(): antlr.TerminalNode[];
    public REFINEMENT(i: number): antlr.TerminalNode | null;
    public REFINEMENT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.REFINEMENT);
    	} else {
    		return this.getToken(UnvibeParser.REFINEMENT, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public ABSTRACT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.ABSTRACT, 0)!;
    }
    public COLON(): antlr.TerminalNode[];
    public COLON(i: number): antlr.TerminalNode | null;
    public COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COLON);
    	} else {
    		return this.getToken(UnvibeParser.COLON, i);
    	}
    }
    public reference(): ReferenceContext[];
    public reference(i: number): ReferenceContext | null;
    public reference(i?: number): ReferenceContext[] | ReferenceContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ReferenceContext);
        }

        return this.getRuleContext(i, ReferenceContext);
    }
    public CONCRETE(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.CONCRETE, 0)!;
    }
    public gluing(): GluingContext {
        return this.getRuleContext(0, GluingContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public inputGluing(): InputGluingContext | null {
        return this.getRuleContext(0, InputGluingContext);
    }
    public actions(): ActionsContext | null {
        return this.getRuleContext(0, ActionsContext);
    }
    public satisfiesClause(): SatisfiesClauseContext[];
    public satisfiesClause(i: number): SatisfiesClauseContext | null;
    public satisfiesClause(i?: number): SatisfiesClauseContext[] | SatisfiesClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SatisfiesClauseContext);
        }

        return this.getRuleContext(i, SatisfiesClauseContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_refinement;
    }
}


export class GluingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ABSTRACTION(): antlr.TerminalNode[];
    public ABSTRACTION(i: number): antlr.TerminalNode | null;
    public ABSTRACTION(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.ABSTRACTION);
    	} else {
    		return this.getToken(UnvibeParser.ABSTRACTION, i);
    	}
    }
    public term(): TermContext | null {
        return this.getRuleContext(0, TermContext);
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public GLUING(): antlr.TerminalNode[];
    public GLUING(i: number): antlr.TerminalNode | null;
    public GLUING(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.GLUING);
    	} else {
    		return this.getToken(UnvibeParser.GLUING, i);
    	}
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_gluing;
    }
}


export class InputGluingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public INPUTS(): antlr.TerminalNode[];
    public INPUTS(i: number): antlr.TerminalNode | null;
    public INPUTS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.INPUTS);
    	} else {
    		return this.getToken(UnvibeParser.INPUTS, i);
    	}
    }
    public predicate(): PredicateContext {
        return this.getRuleContext(0, PredicateContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_inputGluing;
    }
}


export class ActionsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public ACTIONS(): antlr.TerminalNode[];
    public ACTIONS(i: number): antlr.TerminalNode | null;
    public ACTIONS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.ACTIONS);
    	} else {
    		return this.getToken(UnvibeParser.ACTIONS, i);
    	}
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public COLON(): antlr.TerminalNode[];
    public COLON(i: number): antlr.TerminalNode | null;
    public COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COLON);
    	} else {
    		return this.getToken(UnvibeParser.COLON, i);
    	}
    }
    public SILENT(): antlr.TerminalNode[];
    public SILENT(i: number): antlr.TerminalNode | null;
    public SILENT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.SILENT);
    	} else {
    		return this.getToken(UnvibeParser.SILENT, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_actions;
    }
}


export class ModuleDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public MODULE(): antlr.TerminalNode[];
    public MODULE(i: number): antlr.TerminalNode | null;
    public MODULE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.MODULE);
    	} else {
    		return this.getToken(UnvibeParser.MODULE, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public moduleMember(): ModuleMemberContext[];
    public moduleMember(i: number): ModuleMemberContext | null;
    public moduleMember(i?: number): ModuleMemberContext[] | ModuleMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ModuleMemberContext);
        }

        return this.getRuleContext(i, ModuleMemberContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_moduleDecl;
    }
}


export class ModuleMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public declaration(): DeclarationContext | null {
        return this.getRuleContext(0, DeclarationContext);
    }
    public moduleRequires(): ModuleRequiresContext | null {
        return this.getRuleContext(0, ModuleRequiresContext);
    }
    public moduleProvides(): ModuleProvidesContext | null {
        return this.getRuleContext(0, ModuleProvidesContext);
    }
    public satisfiesClause(): SatisfiesClauseContext | null {
        return this.getRuleContext(0, SatisfiesClauseContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_moduleMember;
    }
}


export class ModuleRequiresContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public REQUIRES(): antlr.TerminalNode[];
    public REQUIRES(i: number): antlr.TerminalNode | null;
    public REQUIRES(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.REQUIRES);
    	} else {
    		return this.getToken(UnvibeParser.REQUIRES, i);
    	}
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.DOT);
    	} else {
    		return this.getToken(UnvibeParser.DOT, i);
    	}
    }
    public wildcardReference(): WildcardReferenceContext[];
    public wildcardReference(i: number): WildcardReferenceContext | null;
    public wildcardReference(i?: number): WildcardReferenceContext[] | WildcardReferenceContext | null {
        if (i === undefined) {
            return this.getRuleContexts(WildcardReferenceContext);
        }

        return this.getRuleContext(i, WildcardReferenceContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_moduleRequires;
    }
}


export class ModuleProvidesContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public PROVIDES(): antlr.TerminalNode[];
    public PROVIDES(i: number): antlr.TerminalNode | null;
    public PROVIDES(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.PROVIDES);
    	} else {
    		return this.getToken(UnvibeParser.PROVIDES, i);
    	}
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_moduleProvides;
    }
}


export class ExternalModuleContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public EXTERNAL(): antlr.TerminalNode[];
    public EXTERNAL(i: number): antlr.TerminalNode | null;
    public EXTERNAL(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.EXTERNAL);
    	} else {
    		return this.getToken(UnvibeParser.EXTERNAL, i);
    	}
    }
    public MODULE(): antlr.TerminalNode[];
    public MODULE(i: number): antlr.TerminalNode | null;
    public MODULE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.MODULE);
    	} else {
    		return this.getToken(UnvibeParser.MODULE, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public ADAPTER(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.ADAPTER, 0)!;
    }
    public COLON(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.COLON, 0)!;
    }
    public STRING(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.STRING, 0)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public moduleMember(): ModuleMemberContext[];
    public moduleMember(i: number): ModuleMemberContext | null;
    public moduleMember(i?: number): ModuleMemberContext[] | ModuleMemberContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ModuleMemberContext);
        }

        return this.getRuleContext(i, ModuleMemberContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_externalModule;
    }
}


export class ConstraintContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public CONSTRAINT(): antlr.TerminalNode[];
    public CONSTRAINT(i: number): antlr.TerminalNode | null;
    public CONSTRAINT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.CONSTRAINT);
    	} else {
    		return this.getToken(UnvibeParser.CONSTRAINT, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public VARIABLES(): antlr.TerminalNode[];
    public VARIABLES(i: number): antlr.TerminalNode | null;
    public VARIABLES(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.VARIABLES);
    	} else {
    		return this.getToken(UnvibeParser.VARIABLES, i);
    	}
    }
    public END(): antlr.TerminalNode[];
    public END(i: number): antlr.TerminalNode | null;
    public END(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.END);
    	} else {
    		return this.getToken(UnvibeParser.END, i);
    	}
    }
    public equation(): EquationContext {
        return this.getRuleContext(0, EquationContext)!;
    }
    public field(): FieldContext[];
    public field(i: number): FieldContext | null;
    public field(i?: number): FieldContext[] | FieldContext | null {
        if (i === undefined) {
            return this.getRuleContexts(FieldContext);
        }

        return this.getRuleContext(i, FieldContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_constraint;
    }
}


export class PredicateDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public PREDICATE(): antlr.TerminalNode[];
    public PREDICATE(i: number): antlr.TerminalNode | null;
    public PREDICATE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.PREDICATE);
    	} else {
    		return this.getToken(UnvibeParser.PREDICATE, i);
    	}
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public LPAREN(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.LPAREN, 0)!;
    }
    public RPAREN(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.RPAREN, 0)!;
    }
    public predicate(): PredicateContext {
        return this.getRuleContext(0, PredicateContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public parameter(): ParameterContext[];
    public parameter(i: number): ParameterContext | null;
    public parameter(i?: number): ParameterContext[] | ParameterContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ParameterContext);
        }

        return this.getRuleContext(i, ParameterContext);
    }
    public satisfiesClause(): SatisfiesClauseContext[];
    public satisfiesClause(i: number): SatisfiesClauseContext | null;
    public satisfiesClause(i?: number): SatisfiesClauseContext[] | SatisfiesClauseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(SatisfiesClauseContext);
        }

        return this.getRuleContext(i, SatisfiesClauseContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_predicateDecl;
    }
}


export class SatisfiesClauseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public SATISFIES(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.SATISFIES, 0)!;
    }
    public reference(): ReferenceContext {
        return this.getRuleContext(0, ReferenceContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_satisfiesClause;
    }
}


export class PredicateCallContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public reference(): ReferenceContext {
        return this.getRuleContext(0, ReferenceContext)!;
    }
    public LPAREN(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.LPAREN, 0)!;
    }
    public RPAREN(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.RPAREN, 0)!;
    }
    public terms(): TermsContext | null {
        return this.getRuleContext(0, TermsContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_predicateCall;
    }
}


export class PredicateContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public disjunction(): DisjunctionContext {
        return this.getRuleContext(0, DisjunctionContext)!;
    }
    public IMPLIES(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IMPLIES, 0);
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_predicate;
    }
}


export class DisjunctionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public conjunction(): ConjunctionContext[];
    public conjunction(i: number): ConjunctionContext | null;
    public conjunction(i?: number): ConjunctionContext[] | ConjunctionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ConjunctionContext);
        }

        return this.getRuleContext(i, ConjunctionContext);
    }
    public OR(): antlr.TerminalNode[];
    public OR(i: number): antlr.TerminalNode | null;
    public OR(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.OR);
    	} else {
    		return this.getToken(UnvibeParser.OR, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_disjunction;
    }
}


export class ConjunctionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public negation(): NegationContext[];
    public negation(i: number): NegationContext | null;
    public negation(i?: number): NegationContext[] | NegationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NegationContext);
        }

        return this.getRuleContext(i, NegationContext);
    }
    public AND(): antlr.TerminalNode[];
    public AND(i: number): antlr.TerminalNode | null;
    public AND(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.AND);
    	} else {
    		return this.getToken(UnvibeParser.AND, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_conjunction;
    }
}


export class NegationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public NOT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.NOT, 0);
    }
    public negation(): NegationContext | null {
        return this.getRuleContext(0, NegationContext);
    }
    public predicateAtom(): PredicateAtomContext | null {
        return this.getRuleContext(0, PredicateAtomContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_negation;
    }
}


export class PredicateAtomContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public TRUE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.TRUE, 0);
    }
    public FALSE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.FALSE, 0);
    }
    public LPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LPAREN, 0);
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public RPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RPAREN, 0);
    }
    public quantifier(): QuantifierContext | null {
        return this.getRuleContext(0, QuantifierContext);
    }
    public matchExpr(): MatchExprContext | null {
        return this.getRuleContext(0, MatchExprContext);
    }
    public requiresCall(): RequiresCallContext | null {
        return this.getRuleContext(0, RequiresCallContext);
    }
    public predicateCall(): PredicateCallContext | null {
        return this.getRuleContext(0, PredicateCallContext);
    }
    public term(): TermContext[];
    public term(i: number): TermContext | null;
    public term(i?: number): TermContext[] | TermContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TermContext);
        }

        return this.getRuleContext(i, TermContext);
    }
    public comparison(): ComparisonContext | null {
        return this.getRuleContext(0, ComparisonContext);
    }
    public IN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IN, 0);
    }
    public NOT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.NOT, 0);
    }
    public IS(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IS, 0);
    }
    public name(): NameContext | null {
        return this.getRuleContext(0, NameContext);
    }
    public BELONGS(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.BELONGS, 0);
    }
    public TO(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.TO, 0);
    }
    public typeExpr(): TypeExprContext | null {
        return this.getRuleContext(0, TypeExprContext);
    }
    public DISTINCT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.DISTINCT, 0);
    }
    public EMPTY(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.EMPTY, 0);
    }
    public NONEMPTY(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.NONEMPTY, 0);
    }
    public STARTS_WITH(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STARTS_WITH, 0);
    }
    public COMMA(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.COMMA, 0);
    }
    public MATCHES(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MATCHES, 0);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public REACHABLE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.REACHABLE, 0);
    }
    public reference(): ReferenceContext | null {
        return this.getRuleContext(0, ReferenceContext);
    }
    public FROM(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.FROM, 0);
    }
    public DEADLOCK_FREE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.DEADLOCK_FREE, 0);
    }
    public PROGRESS(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.PROGRESS, 0);
    }
    public TERMINATES(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.TERMINATES, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_predicateAtom;
    }
}


export class ComparisonContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public EQ(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.EQ, 0);
    }
    public NEQ(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.NEQ, 0);
    }
    public LT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LT, 0);
    }
    public LTE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LTE, 0);
    }
    public GT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.GT, 0);
    }
    public GTE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.GTE, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_comparison;
    }
}


export class QuantifierContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public FORALL(): antlr.TerminalNode[];
    public FORALL(i: number): antlr.TerminalNode | null;
    public FORALL(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.FORALL);
    	} else {
    		return this.getToken(UnvibeParser.FORALL, i);
    	}
    }
    public binder(): BinderContext {
        return this.getRuleContext(0, BinderContext)!;
    }
    public predicate(): PredicateContext {
        return this.getRuleContext(0, PredicateContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public EXISTS(): antlr.TerminalNode[];
    public EXISTS(i: number): antlr.TerminalNode | null;
    public EXISTS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.EXISTS);
    	} else {
    		return this.getToken(UnvibeParser.EXISTS, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_quantifier;
    }
}


export class BinderContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public COLON(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.COLON, 0);
    }
    public typeExpr(): TypeExprContext | null {
        return this.getRuleContext(0, TypeExprContext);
    }
    public IN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IN, 0);
    }
    public term(): TermContext | null {
        return this.getRuleContext(0, TermContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_binder;
    }
}


export class MatchExprContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public MATCH(): antlr.TerminalNode[];
    public MATCH(i: number): antlr.TerminalNode | null;
    public MATCH(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.MATCH);
    	} else {
    		return this.getToken(UnvibeParser.MATCH, i);
    	}
    }
    public projection(): ProjectionContext {
        return this.getRuleContext(0, ProjectionContext)!;
    }
    public END(): antlr.TerminalNode[];
    public END(i: number): antlr.TerminalNode | null;
    public END(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.END);
    	} else {
    		return this.getToken(UnvibeParser.END, i);
    	}
    }
    public matchCase(): MatchCaseContext[];
    public matchCase(i: number): MatchCaseContext | null;
    public matchCase(i?: number): MatchCaseContext[] | MatchCaseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MatchCaseContext);
        }

        return this.getRuleContext(i, MatchCaseContext);
    }
    public ELSE(): antlr.TerminalNode[];
    public ELSE(i: number): antlr.TerminalNode | null;
    public ELSE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.ELSE);
    	} else {
    		return this.getToken(UnvibeParser.ELSE, i);
    	}
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_matchExpr;
    }
}


export class MatchCaseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public CASE(): antlr.TerminalNode[];
    public CASE(i: number): antlr.TerminalNode | null;
    public CASE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.CASE);
    	} else {
    		return this.getToken(UnvibeParser.CASE, i);
    	}
    }
    public typeExpr(): TypeExprContext[];
    public typeExpr(i: number): TypeExprContext | null;
    public typeExpr(i?: number): TypeExprContext[] | TypeExprContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TypeExprContext);
        }

        return this.getRuleContext(i, TypeExprContext);
    }
    public AS(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.AS, 0)!;
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public predicate(): PredicateContext {
        return this.getRuleContext(0, PredicateContext)!;
    }
    public END(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.END, 0)!;
    }
    public TO(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.TO, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_matchCase;
    }
}


export class RequiresCallContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public CONTEXT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.CONTEXT, 0)!;
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.DOT);
    	} else {
    		return this.getToken(UnvibeParser.DOT, i);
    	}
    }
    public REQUIRES(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.REQUIRES, 0)!;
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public LPAREN(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.LPAREN, 0)!;
    }
    public binding(): BindingContext[];
    public binding(i: number): BindingContext | null;
    public binding(i?: number): BindingContext[] | BindingContext | null {
        if (i === undefined) {
            return this.getRuleContexts(BindingContext);
        }

        return this.getRuleContext(i, BindingContext);
    }
    public RPAREN(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.RPAREN, 0)!;
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_requiresCall;
    }
}


export class BindingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public COLON(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.COLON, 0)!;
    }
    public bindingValue(): BindingValueContext {
        return this.getRuleContext(0, BindingValueContext)!;
    }
    public CONTEXT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.CONTEXT, 0);
    }
    public INPUT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.INPUT, 0);
    }
    public NEXT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.NEXT, 0);
    }
    public OUTPUT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.OUTPUT, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_binding;
    }
}


export class BindingValueContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public term(): TermContext | null {
        return this.getRuleContext(0, TermContext);
    }
    public LBRACE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LBRACE, 0);
    }
    public RBRACE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RBRACE, 0);
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public COLON(): antlr.TerminalNode[];
    public COLON(i: number): antlr.TerminalNode | null;
    public COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COLON);
    	} else {
    		return this.getToken(UnvibeParser.COLON, i);
    	}
    }
    public bindingValue(): BindingValueContext[];
    public bindingValue(i: number): BindingValueContext | null;
    public bindingValue(i?: number): BindingValueContext[] | BindingValueContext | null {
        if (i === undefined) {
            return this.getRuleContexts(BindingValueContext);
        }

        return this.getRuleContext(i, BindingValueContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_bindingValue;
    }
}


export class TermContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public additive(): AdditiveContext {
        return this.getRuleContext(0, AdditiveContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_term;
    }
}


export class AdditiveContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public multiplicative(): MultiplicativeContext[];
    public multiplicative(i: number): MultiplicativeContext | null;
    public multiplicative(i?: number): MultiplicativeContext[] | MultiplicativeContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MultiplicativeContext);
        }

        return this.getRuleContext(i, MultiplicativeContext);
    }
    public PLUS(): antlr.TerminalNode[];
    public PLUS(i: number): antlr.TerminalNode | null;
    public PLUS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.PLUS);
    	} else {
    		return this.getToken(UnvibeParser.PLUS, i);
    	}
    }
    public MINUS(): antlr.TerminalNode[];
    public MINUS(i: number): antlr.TerminalNode | null;
    public MINUS(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.MINUS);
    	} else {
    		return this.getToken(UnvibeParser.MINUS, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_additive;
    }
}


export class MultiplicativeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public unary(): UnaryContext[];
    public unary(i: number): UnaryContext | null;
    public unary(i?: number): UnaryContext[] | UnaryContext | null {
        if (i === undefined) {
            return this.getRuleContexts(UnaryContext);
        }

        return this.getRuleContext(i, UnaryContext);
    }
    public STAR(): antlr.TerminalNode[];
    public STAR(i: number): antlr.TerminalNode | null;
    public STAR(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.STAR);
    	} else {
    		return this.getToken(UnvibeParser.STAR, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_multiplicative;
    }
}


export class UnaryContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public MINUS(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MINUS, 0);
    }
    public unary(): UnaryContext | null {
        return this.getRuleContext(0, UnaryContext);
    }
    public termAtom(): TermAtomContext | null {
        return this.getRuleContext(0, TermAtomContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_unary;
    }
}


export class TermAtomContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public scalar(): ScalarContext | null {
        return this.getRuleContext(0, ScalarContext);
    }
    public UNIT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.UNIT, 0);
    }
    public projection(): ProjectionContext | null {
        return this.getRuleContext(0, ProjectionContext);
    }
    public LPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LPAREN, 0);
    }
    public term(): TermContext[];
    public term(i: number): TermContext | null;
    public term(i?: number): TermContext[] | TermContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TermContext);
        }

        return this.getRuleContext(i, TermContext);
    }
    public RPAREN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RPAREN, 0);
    }
    public SIZE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.SIZE, 0);
    }
    public LENGTH(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LENGTH, 0);
    }
    public CONCAT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.CONCAT, 0);
    }
    public COMMA(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.COMMA, 0);
    }
    public TRANSITIVE_CLOSURE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.TRANSITIVE_CLOSURE, 0);
    }
    public BEHAVIOR_GRAPH(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.BEHAVIOR_GRAPH, 0);
    }
    public reference(): ReferenceContext | null {
        return this.getRuleContext(0, ReferenceContext);
    }
    public MAP(): antlr.TerminalNode[];
    public MAP(i: number): antlr.TerminalNode | null;
    public MAP(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.MAP);
    	} else {
    		return this.getToken(UnvibeParser.MAP, i);
    	}
    }
    public IDENT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IDENT, 0);
    }
    public IN(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IN, 0);
    }
    public YIELD(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.YIELD, 0);
    }
    public END(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.END, 0);
    }
    public FILTER(): antlr.TerminalNode[];
    public FILTER(i: number): antlr.TerminalNode | null;
    public FILTER(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.FILTER);
    	} else {
    		return this.getToken(UnvibeParser.FILTER, i);
    	}
    }
    public WHERE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.WHERE, 0);
    }
    public predicate(): PredicateContext | null {
        return this.getRuleContext(0, PredicateContext);
    }
    public CONST(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.CONST, 0);
    }
    public encodedValue(): EncodedValueContext | null {
        return this.getRuleContext(0, EncodedValueContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_termAtom;
    }
}


export class ProjectionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IDENT, 0);
    }
    public SELF(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.SELF, 0);
    }
    public CONTEXT(): antlr.TerminalNode[];
    public CONTEXT(i: number): antlr.TerminalNode | null;
    public CONTEXT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.CONTEXT);
    	} else {
    		return this.getToken(UnvibeParser.CONTEXT, i);
    	}
    }
    public INPUT(): antlr.TerminalNode[];
    public INPUT(i: number): antlr.TerminalNode | null;
    public INPUT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.INPUT);
    	} else {
    		return this.getToken(UnvibeParser.INPUT, i);
    	}
    }
    public NEXT(): antlr.TerminalNode[];
    public NEXT(i: number): antlr.TerminalNode | null;
    public NEXT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.NEXT);
    	} else {
    		return this.getToken(UnvibeParser.NEXT, i);
    	}
    }
    public OUTPUT(): antlr.TerminalNode[];
    public OUTPUT(i: number): antlr.TerminalNode | null;
    public OUTPUT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.OUTPUT);
    	} else {
    		return this.getToken(UnvibeParser.OUTPUT, i);
    	}
    }
    public ABSTRACT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.ABSTRACT, 0);
    }
    public CONCRETE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.CONCRETE, 0);
    }
    public DOT(): antlr.TerminalNode[];
    public DOT(i: number): antlr.TerminalNode | null;
    public DOT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.DOT);
    	} else {
    		return this.getToken(UnvibeParser.DOT, i);
    	}
    }
    public LBRACK(): antlr.TerminalNode[];
    public LBRACK(i: number): antlr.TerminalNode | null;
    public LBRACK(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.LBRACK);
    	} else {
    		return this.getToken(UnvibeParser.LBRACK, i);
    	}
    }
    public UINT(): antlr.TerminalNode[];
    public UINT(i: number): antlr.TerminalNode | null;
    public UINT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.UINT);
    	} else {
    		return this.getToken(UnvibeParser.UINT, i);
    	}
    }
    public RBRACK(): antlr.TerminalNode[];
    public RBRACK(i: number): antlr.TerminalNode | null;
    public RBRACK(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.RBRACK);
    	} else {
    		return this.getToken(UnvibeParser.RBRACK, i);
    	}
    }
    public name(): NameContext[];
    public name(i: number): NameContext | null;
    public name(i?: number): NameContext[] | NameContext | null {
        if (i === undefined) {
            return this.getRuleContexts(NameContext);
        }

        return this.getRuleContext(i, NameContext);
    }
    public STATE(): antlr.TerminalNode[];
    public STATE(i: number): antlr.TerminalNode | null;
    public STATE(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.STATE);
    	} else {
    		return this.getToken(UnvibeParser.STATE, i);
    	}
    }
    public REQUIRES(): antlr.TerminalNode[];
    public REQUIRES(i: number): antlr.TerminalNode | null;
    public REQUIRES(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.REQUIRES);
    	} else {
    		return this.getToken(UnvibeParser.REQUIRES, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_projection;
    }
}


export class EncodedValueContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public signedScalar(): SignedScalarContext | null {
        return this.getRuleContext(0, SignedScalarContext);
    }
    public UNIT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.UNIT, 0);
    }
    public PRODUCT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.PRODUCT, 0);
    }
    public LBRACE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LBRACE, 0);
    }
    public RBRACE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RBRACE, 0);
    }
    public STRING(): antlr.TerminalNode[];
    public STRING(i: number): antlr.TerminalNode | null;
    public STRING(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.STRING);
    	} else {
    		return this.getToken(UnvibeParser.STRING, i);
    	}
    }
    public COLON(): antlr.TerminalNode[];
    public COLON(i: number): antlr.TerminalNode | null;
    public COLON(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COLON);
    	} else {
    		return this.getToken(UnvibeParser.COLON, i);
    	}
    }
    public encodedValue(): EncodedValueContext[];
    public encodedValue(i: number): EncodedValueContext | null;
    public encodedValue(i?: number): EncodedValueContext[] | EncodedValueContext | null {
        if (i === undefined) {
            return this.getRuleContexts(EncodedValueContext);
        }

        return this.getRuleContext(i, EncodedValueContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public LBRACK(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LBRACK, 0);
    }
    public RBRACK(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RBRACK, 0);
    }
    public LIST(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.LIST, 0);
    }
    public SET(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.SET, 0);
    }
    public values(): ValuesContext | null {
        return this.getRuleContext(0, ValuesContext);
    }
    public RECORD(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.RECORD, 0);
    }
    public MAP(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MAP, 0);
    }
    public ARROW(): antlr.TerminalNode[];
    public ARROW(i: number): antlr.TerminalNode | null;
    public ARROW(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.ARROW);
    	} else {
    		return this.getToken(UnvibeParser.ARROW, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_encodedValue;
    }
}


export class ValuesContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public encodedValue(): EncodedValueContext[];
    public encodedValue(i: number): EncodedValueContext | null;
    public encodedValue(i?: number): EncodedValueContext[] | EncodedValueContext | null {
        if (i === undefined) {
            return this.getRuleContexts(EncodedValueContext);
        }

        return this.getRuleContext(i, EncodedValueContext);
    }
    public COMMA(): antlr.TerminalNode[];
    public COMMA(i: number): antlr.TerminalNode | null;
    public COMMA(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.COMMA);
    	} else {
    		return this.getToken(UnvibeParser.COMMA, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_values;
    }
}


export class ScalarContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public UINT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.UINT, 0);
    }
    public TRUE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.TRUE, 0);
    }
    public FALSE(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.FALSE, 0);
    }
    public NULL(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.NULL, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_scalar;
    }
}


export class SignedScalarContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public scalar(): ScalarContext | null {
        return this.getRuleContext(0, ScalarContext);
    }
    public MINUS(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MINUS, 0);
    }
    public UINT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.UINT, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_signedScalar;
    }
}


export class IntegerContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public UINT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.UINT, 0)!;
    }
    public MINUS(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.MINUS, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_integer;
    }
}
