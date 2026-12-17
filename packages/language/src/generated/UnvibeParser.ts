
import * as antlr from "antlr4ng";
import { Token } from "antlr4ng";

// for running tests with parameters, TODO: discuss strategy for typed parameters in CI
// eslint-disable-next-line no-unused-vars
type int = number;


export class UnvibeParser extends antlr.Parser {
    public static readonly T__0 = 1;
    public static readonly T__1 = 2;
    public static readonly T__2 = 3;
    public static readonly T__3 = 4;
    public static readonly T__4 = 5;
    public static readonly T__5 = 6;
    public static readonly T__6 = 7;
    public static readonly T__7 = 8;
    public static readonly T__8 = 9;
    public static readonly T__9 = 10;
    public static readonly T__10 = 11;
    public static readonly T__11 = 12;
    public static readonly T__12 = 13;
    public static readonly T__13 = 14;
    public static readonly T__14 = 15;
    public static readonly T__15 = 16;
    public static readonly T__16 = 17;
    public static readonly T__17 = 18;
    public static readonly T__18 = 19;
    public static readonly T__19 = 20;
    public static readonly T__20 = 21;
    public static readonly T__21 = 22;
    public static readonly T__22 = 23;
    public static readonly T__23 = 24;
    public static readonly T__24 = 25;
    public static readonly T__25 = 26;
    public static readonly T__26 = 27;
    public static readonly T__27 = 28;
    public static readonly T__28 = 29;
    public static readonly T__29 = 30;
    public static readonly T__30 = 31;
    public static readonly T__31 = 32;
    public static readonly T__32 = 33;
    public static readonly T__33 = 34;
    public static readonly T__34 = 35;
    public static readonly T__35 = 36;
    public static readonly T__36 = 37;
    public static readonly T__37 = 38;
    public static readonly T__38 = 39;
    public static readonly T__39 = 40;
    public static readonly T__40 = 41;
    public static readonly T__41 = 42;
    public static readonly T__42 = 43;
    public static readonly T__43 = 44;
    public static readonly T__44 = 45;
    public static readonly T__45 = 46;
    public static readonly T__46 = 47;
    public static readonly T__47 = 48;
    public static readonly T__48 = 49;
    public static readonly T__49 = 50;
    public static readonly T__50 = 51;
    public static readonly T__51 = 52;
    public static readonly T__52 = 53;
    public static readonly T__53 = 54;
    public static readonly T__54 = 55;
    public static readonly T__55 = 56;
    public static readonly T__56 = 57;
    public static readonly T__57 = 58;
    public static readonly T__58 = 59;
    public static readonly T__59 = 60;
    public static readonly T__60 = 61;
    public static readonly T__61 = 62;
    public static readonly T__62 = 63;
    public static readonly T__63 = 64;
    public static readonly T__64 = 65;
    public static readonly T__65 = 66;
    public static readonly T__66 = 67;
    public static readonly T__67 = 68;
    public static readonly T__68 = 69;
    public static readonly IDENT = 70;
    public static readonly INTEGER = 71;
    public static readonly STRING = 72;
    public static readonly LINE_COMMENT = 73;
    public static readonly BLOCK_COMMENT = 74;
    public static readonly WS = 75;
    public static readonly RULE_program = 0;
    public static readonly RULE_topLevel = 1;
    public static readonly RULE_metadata = 2;
    public static readonly RULE_importDecl = 3;
    public static readonly RULE_moduleDecl = 4;
    public static readonly RULE_moduleMember = 5;
    public static readonly RULE_requiresBlock = 6;
    public static readonly RULE_providesBlock = 7;
    public static readonly RULE_qualifiedSymbol = 8;
    public static readonly RULE_wildcard = 9;
    public static readonly RULE_declaration = 10;
    public static readonly RULE_typeDecl = 11;
    public static readonly RULE_termDecl = 12;
    public static readonly RULE_predicateDecl = 13;
    public static readonly RULE_refinementDecl = 14;
    public static readonly RULE_parameters = 15;
    public static readonly RULE_parameter = 16;
    public static readonly RULE_expression = 17;
    public static readonly RULE_letExpression = 18;
    public static readonly RULE_letValue = 19;
    public static readonly RULE_ifExpression = 20;
    public static readonly RULE_iffExpression = 21;
    public static readonly RULE_implication = 22;
    public static readonly RULE_disjunction = 23;
    public static readonly RULE_conjunction = 24;
    public static readonly RULE_negation = 25;
    public static readonly RULE_comparison = 26;
    public static readonly RULE_comparisonOperator = 27;
    public static readonly RULE_valueExpression = 28;
    public static readonly RULE_collectionExpression = 29;
    public static readonly RULE_additive = 30;
    public static readonly RULE_multiplicative = 31;
    public static readonly RULE_unary = 32;
    public static readonly RULE_postfix = 33;
    public static readonly RULE_postfixSuffix = 34;
    public static readonly RULE_argument = 35;
    public static readonly RULE_binderBody = 36;
    public static readonly RULE_primary = 37;
    public static readonly RULE_productBlock = 38;
    public static readonly RULE_field = 39;
    public static readonly RULE_fieldName = 40;
    public static readonly RULE_valueName = 41;
    public static readonly RULE_sumBlock = 42;
    public static readonly RULE_recursiveType = 43;
    public static readonly RULE_setLiteral = 44;
    public static readonly RULE_listLiteral = 45;
    public static readonly RULE_mapBlock = 46;
    public static readonly RULE_mapEntry = 47;
    public static readonly RULE_collectBlock = 48;
    public static readonly RULE_generators = 49;
    public static readonly RULE_generator = 50;
    public static readonly RULE_pattern = 51;
    public static readonly RULE_matchBlock = 52;
    public static readonly RULE_matchCase = 53;
    public static readonly RULE_forallBlock = 54;
    public static readonly RULE_existsBlock = 55;
    public static readonly RULE_binders = 56;
    public static readonly RULE_binder = 57;

    public static readonly literalNames = [
        null, "'describe'", "'description'", "'import'", "'module'", "'end'", 
        "'requires'", "'provides'", "'.'", "'*'", "'type'", "'='", "'term'", 
        "':'", "'predicate'", "'refinement'", "'abstract'", "'concrete'", 
        "'gluing'", "'abstraction'", "'('", "','", "')'", "'let'", "'in'", 
        "'if'", "'then'", "'else'", "'iff'", "'implies'", "'or'", "'and'", 
        "'not'", "'!='", "'<'", "'<='", "'>'", "'>='", "'belongs'", "'to'", 
        "'union'", "'intersection'", "'difference'", "'+'", "'-'", "'++'", 
        "'['", "']'", "'=>'", "'true'", "'false'", "'null'", "'unit'", "'exact'", 
        "'open'", "'product'", "'sum'", "'recursive'", "'set'", "'map'", 
        "'->'", "'collect'", "'list'", "'where'", "'yield'", "'matches'", 
        "'match'", "'case'", "'forall'", "'exists'"
    ];

    public static readonly symbolicNames = [
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, "IDENT", "INTEGER", "STRING", "LINE_COMMENT", 
        "BLOCK_COMMENT", "WS"
    ];
    public static readonly ruleNames = [
        "program", "topLevel", "metadata", "importDecl", "moduleDecl", "moduleMember", 
        "requiresBlock", "providesBlock", "qualifiedSymbol", "wildcard", 
        "declaration", "typeDecl", "termDecl", "predicateDecl", "refinementDecl", 
        "parameters", "parameter", "expression", "letExpression", "letValue", 
        "ifExpression", "iffExpression", "implication", "disjunction", "conjunction", 
        "negation", "comparison", "comparisonOperator", "valueExpression", 
        "collectionExpression", "additive", "multiplicative", "unary", "postfix", 
        "postfixSuffix", "argument", "binderBody", "primary", "productBlock", 
        "field", "fieldName", "valueName", "sumBlock", "recursiveType", 
        "setLiteral", "listLiteral", "mapBlock", "mapEntry", "collectBlock", 
        "generators", "generator", "pattern", "matchBlock", "matchCase", 
        "forallBlock", "existsBlock", "binders", "binder",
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
            this.state = 119;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 30) !== 0)) {
                {
                {
                this.state = 116;
                this.topLevel();
                }
                }
                this.state = 121;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 122;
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
    public topLevel(): TopLevelContext {
        let localContext = new TopLevelContext(this.context, this.state);
        this.enterRule(localContext, 2, UnvibeParser.RULE_topLevel);
        let _la: number;
        try {
            this.state = 129;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__2:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 124;
                this.importDecl();
                }
                break;
            case UnvibeParser.T__0:
            case UnvibeParser.T__1:
            case UnvibeParser.T__3:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 126;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1 || _la === 2) {
                    {
                    this.state = 125;
                    this.metadata();
                    }
                }

                this.state = 128;
                this.moduleDecl();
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
    public metadata(): MetadataContext {
        let localContext = new MetadataContext(this.context, this.state);
        this.enterRule(localContext, 4, UnvibeParser.RULE_metadata);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 131;
            _la = this.tokenStream.LA(1);
            if(!(_la === 1 || _la === 2)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 132;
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
    public importDecl(): ImportDeclContext {
        let localContext = new ImportDeclContext(this.context, this.state);
        this.enterRule(localContext, 6, UnvibeParser.RULE_importDecl);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 134;
            this.match(UnvibeParser.T__2);
            this.state = 137;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.STRING:
                {
                this.state = 135;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.IDENT:
                {
                this.state = 136;
                this.wildcard();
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
    public moduleDecl(): ModuleDeclContext {
        let localContext = new ModuleDeclContext(this.context, this.state);
        this.enterRule(localContext, 8, UnvibeParser.RULE_moduleDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 139;
            this.match(UnvibeParser.T__3);
            this.state = 140;
            this.match(UnvibeParser.IDENT);
            this.state = 144;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 54470) !== 0)) {
                {
                {
                this.state = 141;
                this.moduleMember();
                }
                }
                this.state = 146;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 147;
            this.match(UnvibeParser.T__4);
            this.state = 148;
            this.match(UnvibeParser.T__3);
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
        this.enterRule(localContext, 10, UnvibeParser.RULE_moduleMember);
        let _la: number;
        try {
            this.state = 156;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__0:
            case UnvibeParser.T__1:
            case UnvibeParser.T__9:
            case UnvibeParser.T__11:
            case UnvibeParser.T__13:
            case UnvibeParser.T__14:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 151;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1 || _la === 2) {
                    {
                    this.state = 150;
                    this.metadata();
                    }
                }

                this.state = 153;
                this.declaration();
                }
                break;
            case UnvibeParser.T__5:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 154;
                this.requiresBlock();
                }
                break;
            case UnvibeParser.T__6:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 155;
                this.providesBlock();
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
    public requiresBlock(): RequiresBlockContext {
        let localContext = new RequiresBlockContext(this.context, this.state);
        this.enterRule(localContext, 12, UnvibeParser.RULE_requiresBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 158;
            this.match(UnvibeParser.T__5);
            this.state = 161;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 161;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 7, this.context) ) {
                case 1:
                    {
                    this.state = 159;
                    this.qualifiedSymbol();
                    }
                    break;
                case 2:
                    {
                    this.state = 160;
                    this.wildcard();
                    }
                    break;
                }
                }
                this.state = 163;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 70);
            this.state = 165;
            this.match(UnvibeParser.T__4);
            this.state = 166;
            this.match(UnvibeParser.T__5);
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
    public providesBlock(): ProvidesBlockContext {
        let localContext = new ProvidesBlockContext(this.context, this.state);
        this.enterRule(localContext, 14, UnvibeParser.RULE_providesBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 168;
            this.match(UnvibeParser.T__6);
            this.state = 170;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 169;
                this.match(UnvibeParser.IDENT);
                }
                }
                this.state = 172;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 70);
            this.state = 174;
            this.match(UnvibeParser.T__4);
            this.state = 175;
            this.match(UnvibeParser.T__6);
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
    public qualifiedSymbol(): QualifiedSymbolContext {
        let localContext = new QualifiedSymbolContext(this.context, this.state);
        this.enterRule(localContext, 16, UnvibeParser.RULE_qualifiedSymbol);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 177;
            this.match(UnvibeParser.IDENT);
            this.state = 178;
            this.match(UnvibeParser.T__7);
            this.state = 179;
            this.match(UnvibeParser.IDENT);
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
    public wildcard(): WildcardContext {
        let localContext = new WildcardContext(this.context, this.state);
        this.enterRule(localContext, 18, UnvibeParser.RULE_wildcard);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 181;
            this.match(UnvibeParser.IDENT);
            this.state = 182;
            this.match(UnvibeParser.T__7);
            this.state = 183;
            this.match(UnvibeParser.T__8);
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
        this.enterRule(localContext, 20, UnvibeParser.RULE_declaration);
        try {
            this.state = 189;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__9:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 185;
                this.typeDecl();
                }
                break;
            case UnvibeParser.T__11:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 186;
                this.termDecl();
                }
                break;
            case UnvibeParser.T__13:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 187;
                this.predicateDecl();
                }
                break;
            case UnvibeParser.T__14:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 188;
                this.refinementDecl();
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
    public typeDecl(): TypeDeclContext {
        let localContext = new TypeDeclContext(this.context, this.state);
        this.enterRule(localContext, 22, UnvibeParser.RULE_typeDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 191;
            this.match(UnvibeParser.T__9);
            this.state = 192;
            this.match(UnvibeParser.IDENT);
            this.state = 194;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 20) {
                {
                this.state = 193;
                this.parameters();
                }
            }

            this.state = 196;
            this.match(UnvibeParser.T__10);
            this.state = 197;
            this.expression();
            this.state = 198;
            this.match(UnvibeParser.T__4);
            this.state = 199;
            this.match(UnvibeParser.T__9);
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
    public termDecl(): TermDeclContext {
        let localContext = new TermDeclContext(this.context, this.state);
        this.enterRule(localContext, 24, UnvibeParser.RULE_termDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 201;
            this.match(UnvibeParser.T__11);
            this.state = 202;
            this.match(UnvibeParser.IDENT);
            this.state = 204;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 20) {
                {
                this.state = 203;
                this.parameters();
                }
            }

            this.state = 206;
            this.match(UnvibeParser.T__12);
            this.state = 207;
            this.valueExpression();
            this.state = 208;
            this.match(UnvibeParser.T__10);
            this.state = 209;
            this.expression();
            this.state = 210;
            this.match(UnvibeParser.T__4);
            this.state = 211;
            this.match(UnvibeParser.T__11);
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
        this.enterRule(localContext, 26, UnvibeParser.RULE_predicateDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 213;
            this.match(UnvibeParser.T__13);
            this.state = 214;
            this.match(UnvibeParser.IDENT);
            this.state = 216;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 20) {
                {
                this.state = 215;
                this.parameters();
                }
            }

            this.state = 218;
            this.match(UnvibeParser.T__10);
            this.state = 219;
            this.expression();
            this.state = 220;
            this.match(UnvibeParser.T__4);
            this.state = 221;
            this.match(UnvibeParser.T__13);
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
    public refinementDecl(): RefinementDeclContext {
        let localContext = new RefinementDeclContext(this.context, this.state);
        this.enterRule(localContext, 28, UnvibeParser.RULE_refinementDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 223;
            this.match(UnvibeParser.T__14);
            this.state = 224;
            this.match(UnvibeParser.IDENT);
            this.state = 226;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 20) {
                {
                this.state = 225;
                this.parameters();
                }
            }

            this.state = 228;
            this.match(UnvibeParser.T__15);
            this.state = 229;
            this.match(UnvibeParser.T__12);
            this.state = 230;
            this.valueExpression();
            this.state = 231;
            this.match(UnvibeParser.T__16);
            this.state = 232;
            this.match(UnvibeParser.T__12);
            this.state = 233;
            this.valueExpression();
            this.state = 244;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__17:
                {
                this.state = 234;
                this.match(UnvibeParser.T__17);
                this.state = 235;
                this.expression();
                this.state = 236;
                this.match(UnvibeParser.T__4);
                this.state = 237;
                this.match(UnvibeParser.T__17);
                }
                break;
            case UnvibeParser.T__18:
                {
                this.state = 239;
                this.match(UnvibeParser.T__18);
                this.state = 240;
                this.expression();
                this.state = 241;
                this.match(UnvibeParser.T__4);
                this.state = 242;
                this.match(UnvibeParser.T__18);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 246;
            this.match(UnvibeParser.T__4);
            this.state = 247;
            this.match(UnvibeParser.T__14);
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
    public parameters(): ParametersContext {
        let localContext = new ParametersContext(this.context, this.state);
        this.enterRule(localContext, 30, UnvibeParser.RULE_parameters);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 249;
            this.match(UnvibeParser.T__19);
            this.state = 258;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 70) {
                {
                this.state = 250;
                this.parameter();
                this.state = 255;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 21) {
                    {
                    {
                    this.state = 251;
                    this.match(UnvibeParser.T__20);
                    this.state = 252;
                    this.parameter();
                    }
                    }
                    this.state = 257;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 260;
            this.match(UnvibeParser.T__21);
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
        this.enterRule(localContext, 32, UnvibeParser.RULE_parameter);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 262;
            this.match(UnvibeParser.IDENT);
            this.state = 263;
            this.match(UnvibeParser.T__12);
            this.state = 264;
            this.valueExpression();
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
    public expression(): ExpressionContext {
        let localContext = new ExpressionContext(this.context, this.state);
        this.enterRule(localContext, 34, UnvibeParser.RULE_expression);
        try {
            this.state = 269;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__22:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 266;
                this.letExpression();
                }
                break;
            case UnvibeParser.T__24:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 267;
                this.ifExpression();
                }
                break;
            case UnvibeParser.T__15:
            case UnvibeParser.T__16:
            case UnvibeParser.T__19:
            case UnvibeParser.T__31:
            case UnvibeParser.T__43:
            case UnvibeParser.T__45:
            case UnvibeParser.T__48:
            case UnvibeParser.T__49:
            case UnvibeParser.T__50:
            case UnvibeParser.T__51:
            case UnvibeParser.T__52:
            case UnvibeParser.T__53:
            case UnvibeParser.T__54:
            case UnvibeParser.T__55:
            case UnvibeParser.T__56:
            case UnvibeParser.T__57:
            case UnvibeParser.T__58:
            case UnvibeParser.T__60:
            case UnvibeParser.T__65:
            case UnvibeParser.T__67:
            case UnvibeParser.T__68:
            case UnvibeParser.IDENT:
            case UnvibeParser.INTEGER:
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 268;
                this.iffExpression();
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
    public letExpression(): LetExpressionContext {
        let localContext = new LetExpressionContext(this.context, this.state);
        this.enterRule(localContext, 36, UnvibeParser.RULE_letExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 271;
            this.match(UnvibeParser.T__22);
            this.state = 272;
            this.valueName();
            this.state = 273;
            this.match(UnvibeParser.T__10);
            this.state = 274;
            this.letValue();
            this.state = 275;
            this.match(UnvibeParser.T__23);
            this.state = 276;
            this.expression();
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
    public letValue(): LetValueContext {
        let localContext = new LetValueContext(this.context, this.state);
        this.enterRule(localContext, 38, UnvibeParser.RULE_letValue);
        try {
            this.state = 286;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__15:
            case UnvibeParser.T__16:
            case UnvibeParser.T__19:
            case UnvibeParser.T__43:
            case UnvibeParser.T__45:
            case UnvibeParser.T__48:
            case UnvibeParser.T__49:
            case UnvibeParser.T__50:
            case UnvibeParser.T__51:
            case UnvibeParser.T__52:
            case UnvibeParser.T__53:
            case UnvibeParser.T__54:
            case UnvibeParser.T__55:
            case UnvibeParser.T__56:
            case UnvibeParser.T__57:
            case UnvibeParser.T__58:
            case UnvibeParser.T__60:
            case UnvibeParser.T__65:
            case UnvibeParser.T__67:
            case UnvibeParser.T__68:
            case UnvibeParser.IDENT:
            case UnvibeParser.INTEGER:
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 278;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__24:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 279;
                this.match(UnvibeParser.T__24);
                this.state = 280;
                this.expression();
                this.state = 281;
                this.match(UnvibeParser.T__25);
                this.state = 282;
                this.letValue();
                this.state = 283;
                this.match(UnvibeParser.T__26);
                this.state = 284;
                this.letValue();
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
    public ifExpression(): IfExpressionContext {
        let localContext = new IfExpressionContext(this.context, this.state);
        this.enterRule(localContext, 40, UnvibeParser.RULE_ifExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 288;
            this.match(UnvibeParser.T__24);
            this.state = 289;
            this.expression();
            this.state = 290;
            this.match(UnvibeParser.T__25);
            this.state = 291;
            this.expression();
            this.state = 292;
            this.match(UnvibeParser.T__26);
            this.state = 293;
            this.expression();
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
    public iffExpression(): IffExpressionContext {
        let localContext = new IffExpressionContext(this.context, this.state);
        this.enterRule(localContext, 42, UnvibeParser.RULE_iffExpression);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 295;
            this.implication();
            this.state = 300;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 20, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 296;
                    this.match(UnvibeParser.T__27);
                    this.state = 297;
                    this.implication();
                    }
                    }
                }
                this.state = 302;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 20, this.context);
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
    public implication(): ImplicationContext {
        let localContext = new ImplicationContext(this.context, this.state);
        this.enterRule(localContext, 44, UnvibeParser.RULE_implication);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 303;
            this.disjunction();
            this.state = 310;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 29) {
                {
                this.state = 304;
                this.match(UnvibeParser.T__28);
                this.state = 308;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.T__22:
                    {
                    this.state = 305;
                    this.letExpression();
                    }
                    break;
                case UnvibeParser.T__24:
                    {
                    this.state = 306;
                    this.ifExpression();
                    }
                    break;
                case UnvibeParser.T__15:
                case UnvibeParser.T__16:
                case UnvibeParser.T__19:
                case UnvibeParser.T__31:
                case UnvibeParser.T__43:
                case UnvibeParser.T__45:
                case UnvibeParser.T__48:
                case UnvibeParser.T__49:
                case UnvibeParser.T__50:
                case UnvibeParser.T__51:
                case UnvibeParser.T__52:
                case UnvibeParser.T__53:
                case UnvibeParser.T__54:
                case UnvibeParser.T__55:
                case UnvibeParser.T__56:
                case UnvibeParser.T__57:
                case UnvibeParser.T__58:
                case UnvibeParser.T__60:
                case UnvibeParser.T__65:
                case UnvibeParser.T__67:
                case UnvibeParser.T__68:
                case UnvibeParser.IDENT:
                case UnvibeParser.INTEGER:
                case UnvibeParser.STRING:
                    {
                    this.state = 307;
                    this.implication();
                    }
                    break;
                default:
                    throw new antlr.NoViableAltException(this);
                }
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
        this.enterRule(localContext, 46, UnvibeParser.RULE_disjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 312;
            this.conjunction();
            this.state = 317;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 30) {
                {
                {
                this.state = 313;
                this.match(UnvibeParser.T__29);
                this.state = 314;
                this.conjunction();
                }
                }
                this.state = 319;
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
        this.enterRule(localContext, 48, UnvibeParser.RULE_conjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 320;
            this.negation();
            this.state = 325;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 31) {
                {
                {
                this.state = 321;
                this.match(UnvibeParser.T__30);
                this.state = 322;
                this.negation();
                }
                }
                this.state = 327;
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
        this.enterRule(localContext, 50, UnvibeParser.RULE_negation);
        try {
            this.state = 331;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__31:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 328;
                this.match(UnvibeParser.T__31);
                this.state = 329;
                this.negation();
                }
                break;
            case UnvibeParser.T__15:
            case UnvibeParser.T__16:
            case UnvibeParser.T__19:
            case UnvibeParser.T__43:
            case UnvibeParser.T__45:
            case UnvibeParser.T__48:
            case UnvibeParser.T__49:
            case UnvibeParser.T__50:
            case UnvibeParser.T__51:
            case UnvibeParser.T__52:
            case UnvibeParser.T__53:
            case UnvibeParser.T__54:
            case UnvibeParser.T__55:
            case UnvibeParser.T__56:
            case UnvibeParser.T__57:
            case UnvibeParser.T__58:
            case UnvibeParser.T__60:
            case UnvibeParser.T__65:
            case UnvibeParser.T__67:
            case UnvibeParser.T__68:
            case UnvibeParser.IDENT:
            case UnvibeParser.INTEGER:
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 330;
                this.comparison();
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
    public comparison(): ComparisonContext {
        let localContext = new ComparisonContext(this.context, this.state);
        this.enterRule(localContext, 52, UnvibeParser.RULE_comparison);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 333;
            this.valueExpression();
            this.state = 337;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 11)) & ~0x1F) === 0 && ((1 << (_la - 11)) & 266346497) !== 0)) {
                {
                this.state = 334;
                this.comparisonOperator();
                this.state = 335;
                this.valueExpression();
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
    public comparisonOperator(): ComparisonOperatorContext {
        let localContext = new ComparisonOperatorContext(this.context, this.state);
        this.enterRule(localContext, 54, UnvibeParser.RULE_comparisonOperator);
        try {
            this.state = 353;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 27, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 339;
                this.match(UnvibeParser.T__10);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 340;
                this.match(UnvibeParser.T__32);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 341;
                this.match(UnvibeParser.T__33);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 342;
                this.match(UnvibeParser.T__34);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 343;
                this.match(UnvibeParser.T__35);
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 344;
                this.match(UnvibeParser.T__36);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 345;
                this.match(UnvibeParser.T__23);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 346;
                this.match(UnvibeParser.T__31);
                this.state = 347;
                this.match(UnvibeParser.T__23);
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 348;
                this.match(UnvibeParser.T__37);
                this.state = 349;
                this.match(UnvibeParser.T__38);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 350;
                this.match(UnvibeParser.T__31);
                this.state = 351;
                this.match(UnvibeParser.T__37);
                this.state = 352;
                this.match(UnvibeParser.T__38);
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
    public valueExpression(): ValueExpressionContext {
        let localContext = new ValueExpressionContext(this.context, this.state);
        this.enterRule(localContext, 56, UnvibeParser.RULE_valueExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 355;
            this.collectionExpression();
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
    public collectionExpression(): CollectionExpressionContext {
        let localContext = new CollectionExpressionContext(this.context, this.state);
        this.enterRule(localContext, 58, UnvibeParser.RULE_collectionExpression);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 357;
            this.additive();
            this.state = 362;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 28, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 358;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 40)) & ~0x1F) === 0 && ((1 << (_la - 40)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 359;
                    this.additive();
                    }
                    }
                }
                this.state = 364;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 28, this.context);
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
    public additive(): AdditiveContext {
        let localContext = new AdditiveContext(this.context, this.state);
        this.enterRule(localContext, 60, UnvibeParser.RULE_additive);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 365;
            this.multiplicative();
            this.state = 370;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 29, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 366;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 43)) & ~0x1F) === 0 && ((1 << (_la - 43)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 367;
                    this.multiplicative();
                    }
                    }
                }
                this.state = 372;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 29, this.context);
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
        this.enterRule(localContext, 62, UnvibeParser.RULE_multiplicative);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 373;
            this.unary();
            this.state = 378;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 30, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 374;
                    this.match(UnvibeParser.T__8);
                    this.state = 375;
                    this.unary();
                    }
                    }
                }
                this.state = 380;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 30, this.context);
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
        this.enterRule(localContext, 64, UnvibeParser.RULE_unary);
        try {
            this.state = 384;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__43:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 381;
                this.match(UnvibeParser.T__43);
                this.state = 382;
                this.unary();
                }
                break;
            case UnvibeParser.T__15:
            case UnvibeParser.T__16:
            case UnvibeParser.T__19:
            case UnvibeParser.T__45:
            case UnvibeParser.T__48:
            case UnvibeParser.T__49:
            case UnvibeParser.T__50:
            case UnvibeParser.T__51:
            case UnvibeParser.T__52:
            case UnvibeParser.T__53:
            case UnvibeParser.T__54:
            case UnvibeParser.T__55:
            case UnvibeParser.T__56:
            case UnvibeParser.T__57:
            case UnvibeParser.T__58:
            case UnvibeParser.T__60:
            case UnvibeParser.T__65:
            case UnvibeParser.T__67:
            case UnvibeParser.T__68:
            case UnvibeParser.IDENT:
            case UnvibeParser.INTEGER:
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 383;
                this.postfix();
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
    public postfix(): PostfixContext {
        let localContext = new PostfixContext(this.context, this.state);
        this.enterRule(localContext, 66, UnvibeParser.RULE_postfix);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 386;
            this.primary();
            this.state = 390;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 32, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 387;
                    this.postfixSuffix();
                    }
                    }
                }
                this.state = 392;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 32, this.context);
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
    public postfixSuffix(): PostfixSuffixContext {
        let localContext = new PostfixSuffixContext(this.context, this.state);
        this.enterRule(localContext, 68, UnvibeParser.RULE_postfixSuffix);
        let _la: number;
        try {
            this.state = 411;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__19:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 393;
                this.match(UnvibeParser.T__19);
                this.state = 402;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (((((_la - 16)) & ~0x1F) === 0 && ((1 << (_la - 16)) & 1342243475) !== 0) || ((((_la - 49)) & ~0x1F) === 0 && ((1 << (_la - 49)) & 16390143) !== 0)) {
                    {
                    this.state = 394;
                    this.argument();
                    this.state = 399;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 21) {
                        {
                        {
                        this.state = 395;
                        this.match(UnvibeParser.T__20);
                        this.state = 396;
                        this.argument();
                        }
                        }
                        this.state = 401;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 404;
                this.match(UnvibeParser.T__21);
                }
                break;
            case UnvibeParser.T__7:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 405;
                this.match(UnvibeParser.T__7);
                this.state = 406;
                this.fieldName();
                }
                break;
            case UnvibeParser.T__45:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 407;
                this.match(UnvibeParser.T__45);
                this.state = 408;
                this.expression();
                this.state = 409;
                this.match(UnvibeParser.T__46);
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
    public argument(): ArgumentContext {
        let localContext = new ArgumentContext(this.context, this.state);
        this.enterRule(localContext, 70, UnvibeParser.RULE_argument);
        try {
            this.state = 415;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 36, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 413;
                this.binderBody();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 414;
                this.expression();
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
    public binderBody(): BinderBodyContext {
        let localContext = new BinderBodyContext(this.context, this.state);
        this.enterRule(localContext, 72, UnvibeParser.RULE_binderBody);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 427;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                {
                this.state = 417;
                this.match(UnvibeParser.IDENT);
                }
                break;
            case UnvibeParser.T__19:
                {
                this.state = 418;
                this.match(UnvibeParser.T__19);
                this.state = 419;
                this.match(UnvibeParser.IDENT);
                this.state = 422;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 420;
                    this.match(UnvibeParser.T__20);
                    this.state = 421;
                    this.match(UnvibeParser.IDENT);
                    }
                    }
                    this.state = 424;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 21);
                this.state = 426;
                this.match(UnvibeParser.T__21);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 429;
            this.match(UnvibeParser.T__47);
            this.state = 430;
            this.expression();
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
    public primary(): PrimaryContext {
        let localContext = new PrimaryContext(this.context, this.state);
        this.enterRule(localContext, 74, UnvibeParser.RULE_primary);
        try {
            this.state = 453;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__15:
            case UnvibeParser.T__16:
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 432;
                this.valueName();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 433;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.INTEGER:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 434;
                this.match(UnvibeParser.INTEGER);
                }
                break;
            case UnvibeParser.T__48:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 435;
                this.match(UnvibeParser.T__48);
                }
                break;
            case UnvibeParser.T__49:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 436;
                this.match(UnvibeParser.T__49);
                }
                break;
            case UnvibeParser.T__50:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 437;
                this.match(UnvibeParser.T__50);
                }
                break;
            case UnvibeParser.T__51:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 438;
                this.match(UnvibeParser.T__51);
                }
                break;
            case UnvibeParser.T__19:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 439;
                this.match(UnvibeParser.T__19);
                this.state = 440;
                this.expression();
                this.state = 441;
                this.match(UnvibeParser.T__21);
                }
                break;
            case UnvibeParser.T__52:
            case UnvibeParser.T__53:
            case UnvibeParser.T__54:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 443;
                this.productBlock();
                }
                break;
            case UnvibeParser.T__55:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 444;
                this.sumBlock();
                }
                break;
            case UnvibeParser.T__56:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 445;
                this.recursiveType();
                }
                break;
            case UnvibeParser.T__57:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 446;
                this.setLiteral();
                }
                break;
            case UnvibeParser.T__45:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 447;
                this.listLiteral();
                }
                break;
            case UnvibeParser.T__58:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 448;
                this.mapBlock();
                }
                break;
            case UnvibeParser.T__60:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 449;
                this.collectBlock();
                }
                break;
            case UnvibeParser.T__65:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 450;
                this.matchBlock();
                }
                break;
            case UnvibeParser.T__67:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 451;
                this.forallBlock();
                }
                break;
            case UnvibeParser.T__68:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 452;
                this.existsBlock();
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
    public productBlock(): ProductBlockContext {
        let localContext = new ProductBlockContext(this.context, this.state);
        this.enterRule(localContext, 76, UnvibeParser.RULE_productBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 456;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 53 || _la === 54) {
                {
                this.state = 455;
                _la = this.tokenStream.LA(1);
                if(!(_la === 53 || _la === 54)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                }
            }

            this.state = 458;
            this.match(UnvibeParser.T__54);
            this.state = 469;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 491520) !== 0) || ((((_la - 52)) & ~0x1F) === 0 && ((1 << (_la - 52)) & 1310721) !== 0)) {
                {
                this.state = 459;
                this.field();
                this.state = 466;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2588672) !== 0) || ((((_la - 52)) & ~0x1F) === 0 && ((1 << (_la - 52)) & 1310721) !== 0)) {
                    {
                    {
                    this.state = 461;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 21) {
                        {
                        this.state = 460;
                        this.match(UnvibeParser.T__20);
                        }
                    }

                    this.state = 463;
                    this.field();
                    }
                    }
                    this.state = 468;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 471;
            this.match(UnvibeParser.T__4);
            this.state = 472;
            this.match(UnvibeParser.T__54);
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
        this.enterRule(localContext, 78, UnvibeParser.RULE_field);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 474;
            this.fieldName();
            this.state = 475;
            this.match(UnvibeParser.T__12);
            this.state = 476;
            this.expression();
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
    public fieldName(): FieldNameContext {
        let localContext = new FieldNameContext(this.context, this.state);
        this.enterRule(localContext, 80, UnvibeParser.RULE_fieldName);
        try {
            this.state = 483;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__15:
            case UnvibeParser.T__16:
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 478;
                this.valueName();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 479;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 480;
                this.match(UnvibeParser.T__17);
                }
                break;
            case UnvibeParser.T__14:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 481;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__51:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 482;
                this.match(UnvibeParser.T__51);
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
    public valueName(): ValueNameContext {
        let localContext = new ValueNameContext(this.context, this.state);
        this.enterRule(localContext, 82, UnvibeParser.RULE_valueName);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 485;
            _la = this.tokenStream.LA(1);
            if(!(_la === 16 || _la === 17 || _la === 70)) {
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
    public sumBlock(): SumBlockContext {
        let localContext = new SumBlockContext(this.context, this.state);
        this.enterRule(localContext, 84, UnvibeParser.RULE_sumBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 487;
            this.match(UnvibeParser.T__55);
            this.state = 488;
            this.field();
            this.state = 495;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2588672) !== 0) || ((((_la - 52)) & ~0x1F) === 0 && ((1 << (_la - 52)) & 1310721) !== 0)) {
                {
                {
                this.state = 490;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 21) {
                    {
                    this.state = 489;
                    this.match(UnvibeParser.T__20);
                    }
                }

                this.state = 492;
                this.field();
                }
                }
                this.state = 497;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 498;
            this.match(UnvibeParser.T__4);
            this.state = 499;
            this.match(UnvibeParser.T__55);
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
    public recursiveType(): RecursiveTypeContext {
        let localContext = new RecursiveTypeContext(this.context, this.state);
        this.enterRule(localContext, 86, UnvibeParser.RULE_recursiveType);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 501;
            this.match(UnvibeParser.T__56);
            this.state = 502;
            this.match(UnvibeParser.IDENT);
            this.state = 503;
            this.match(UnvibeParser.T__7);
            this.state = 504;
            this.valueExpression();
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
    public setLiteral(): SetLiteralContext {
        let localContext = new SetLiteralContext(this.context, this.state);
        this.enterRule(localContext, 88, UnvibeParser.RULE_setLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 506;
            this.match(UnvibeParser.T__57);
            this.state = 507;
            this.match(UnvibeParser.T__45);
            this.state = 516;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 16)) & ~0x1F) === 0 && ((1 << (_la - 16)) & 1342243475) !== 0) || ((((_la - 49)) & ~0x1F) === 0 && ((1 << (_la - 49)) & 16390143) !== 0)) {
                {
                this.state = 508;
                this.expression();
                this.state = 513;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 21) {
                    {
                    {
                    this.state = 509;
                    this.match(UnvibeParser.T__20);
                    this.state = 510;
                    this.expression();
                    }
                    }
                    this.state = 515;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 518;
            this.match(UnvibeParser.T__46);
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
    public listLiteral(): ListLiteralContext {
        let localContext = new ListLiteralContext(this.context, this.state);
        this.enterRule(localContext, 90, UnvibeParser.RULE_listLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 520;
            this.match(UnvibeParser.T__45);
            this.state = 529;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 16)) & ~0x1F) === 0 && ((1 << (_la - 16)) & 1342243475) !== 0) || ((((_la - 49)) & ~0x1F) === 0 && ((1 << (_la - 49)) & 16390143) !== 0)) {
                {
                this.state = 521;
                this.expression();
                this.state = 526;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 21) {
                    {
                    {
                    this.state = 522;
                    this.match(UnvibeParser.T__20);
                    this.state = 523;
                    this.expression();
                    }
                    }
                    this.state = 528;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 531;
            this.match(UnvibeParser.T__46);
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
    public mapBlock(): MapBlockContext {
        let localContext = new MapBlockContext(this.context, this.state);
        this.enterRule(localContext, 92, UnvibeParser.RULE_mapBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 533;
            this.match(UnvibeParser.T__58);
            this.state = 542;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 16)) & ~0x1F) === 0 && ((1 << (_la - 16)) & 1342243475) !== 0) || ((((_la - 49)) & ~0x1F) === 0 && ((1 << (_la - 49)) & 16390143) !== 0)) {
                {
                this.state = 534;
                this.mapEntry();
                this.state = 539;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 21) {
                    {
                    {
                    this.state = 535;
                    this.match(UnvibeParser.T__20);
                    this.state = 536;
                    this.mapEntry();
                    }
                    }
                    this.state = 541;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 544;
            this.match(UnvibeParser.T__4);
            this.state = 545;
            this.match(UnvibeParser.T__58);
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
    public mapEntry(): MapEntryContext {
        let localContext = new MapEntryContext(this.context, this.state);
        this.enterRule(localContext, 94, UnvibeParser.RULE_mapEntry);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 547;
            this.expression();
            this.state = 548;
            this.match(UnvibeParser.T__59);
            this.state = 549;
            this.expression();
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
    public collectBlock(): CollectBlockContext {
        let localContext = new CollectBlockContext(this.context, this.state);
        this.enterRule(localContext, 96, UnvibeParser.RULE_collectBlock);
        let _la: number;
        try {
            this.state = 577;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 55, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 551;
                this.match(UnvibeParser.T__60);
                this.state = 552;
                _la = this.tokenStream.LA(1);
                if(!(_la === 58 || _la === 62)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 553;
                this.generators();
                this.state = 556;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 63) {
                    {
                    this.state = 554;
                    this.match(UnvibeParser.T__62);
                    this.state = 555;
                    this.expression();
                    }
                }

                this.state = 558;
                this.match(UnvibeParser.T__63);
                this.state = 559;
                this.expression();
                this.state = 560;
                this.match(UnvibeParser.T__4);
                this.state = 561;
                this.match(UnvibeParser.T__60);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 563;
                this.match(UnvibeParser.T__60);
                this.state = 564;
                this.match(UnvibeParser.T__58);
                this.state = 565;
                this.generators();
                this.state = 568;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 63) {
                    {
                    this.state = 566;
                    this.match(UnvibeParser.T__62);
                    this.state = 567;
                    this.expression();
                    }
                }

                this.state = 570;
                this.match(UnvibeParser.T__63);
                this.state = 571;
                this.expression();
                this.state = 572;
                this.match(UnvibeParser.T__59);
                this.state = 573;
                this.expression();
                this.state = 574;
                this.match(UnvibeParser.T__4);
                this.state = 575;
                this.match(UnvibeParser.T__60);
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
    public generators(): GeneratorsContext {
        let localContext = new GeneratorsContext(this.context, this.state);
        this.enterRule(localContext, 98, UnvibeParser.RULE_generators);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 579;
            this.generator();
            this.state = 584;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 21) {
                {
                {
                this.state = 580;
                this.match(UnvibeParser.T__20);
                this.state = 581;
                this.generator();
                }
                }
                this.state = 586;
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
    public generator(): GeneratorContext {
        let localContext = new GeneratorContext(this.context, this.state);
        this.enterRule(localContext, 100, UnvibeParser.RULE_generator);
        try {
            this.state = 594;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 57, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 587;
                this.match(UnvibeParser.IDENT);
                this.state = 588;
                this.match(UnvibeParser.T__23);
                this.state = 589;
                this.valueExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 590;
                this.pattern();
                this.state = 591;
                this.match(UnvibeParser.T__64);
                this.state = 592;
                this.valueExpression();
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
    public pattern(): PatternContext {
        let localContext = new PatternContext(this.context, this.state);
        this.enterRule(localContext, 102, UnvibeParser.RULE_pattern);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 596;
            _la = this.tokenStream.LA(1);
            if(!(_la === 70 || _la === 72)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 600;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 20) {
                {
                this.state = 597;
                this.match(UnvibeParser.T__19);
                this.state = 598;
                this.match(UnvibeParser.IDENT);
                this.state = 599;
                this.match(UnvibeParser.T__21);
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
    public matchBlock(): MatchBlockContext {
        let localContext = new MatchBlockContext(this.context, this.state);
        this.enterRule(localContext, 104, UnvibeParser.RULE_matchBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 602;
            this.match(UnvibeParser.T__65);
            this.state = 603;
            this.valueExpression();
            this.state = 605;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 604;
                this.matchCase();
                }
                }
                this.state = 607;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 67);
            this.state = 609;
            this.match(UnvibeParser.T__4);
            this.state = 610;
            this.match(UnvibeParser.T__65);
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
        this.enterRule(localContext, 106, UnvibeParser.RULE_matchCase);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 612;
            this.match(UnvibeParser.T__66);
            this.state = 613;
            this.pattern();
            this.state = 614;
            this.match(UnvibeParser.T__25);
            this.state = 615;
            this.expression();
            this.state = 616;
            this.match(UnvibeParser.T__4);
            this.state = 617;
            this.match(UnvibeParser.T__66);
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
    public forallBlock(): ForallBlockContext {
        let localContext = new ForallBlockContext(this.context, this.state);
        this.enterRule(localContext, 108, UnvibeParser.RULE_forallBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 619;
            this.match(UnvibeParser.T__67);
            this.state = 620;
            this.binders();
            this.state = 621;
            this.match(UnvibeParser.T__62);
            this.state = 622;
            this.expression();
            this.state = 623;
            this.match(UnvibeParser.T__4);
            this.state = 624;
            this.match(UnvibeParser.T__67);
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
    public existsBlock(): ExistsBlockContext {
        let localContext = new ExistsBlockContext(this.context, this.state);
        this.enterRule(localContext, 110, UnvibeParser.RULE_existsBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 626;
            this.match(UnvibeParser.T__68);
            this.state = 627;
            this.binders();
            this.state = 628;
            this.match(UnvibeParser.T__62);
            this.state = 629;
            this.expression();
            this.state = 630;
            this.match(UnvibeParser.T__4);
            this.state = 631;
            this.match(UnvibeParser.T__68);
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
    public binders(): BindersContext {
        let localContext = new BindersContext(this.context, this.state);
        this.enterRule(localContext, 112, UnvibeParser.RULE_binders);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 633;
            this.binder();
            this.state = 638;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 21) {
                {
                {
                this.state = 634;
                this.match(UnvibeParser.T__20);
                this.state = 635;
                this.binder();
                }
                }
                this.state = 640;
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
    public binder(): BinderContext {
        let localContext = new BinderContext(this.context, this.state);
        this.enterRule(localContext, 114, UnvibeParser.RULE_binder);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 641;
            this.match(UnvibeParser.IDENT);
            this.state = 646;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__12:
                {
                this.state = 642;
                this.match(UnvibeParser.T__12);
                this.state = 643;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__23:
                {
                this.state = 644;
                this.match(UnvibeParser.T__23);
                this.state = 645;
                this.valueExpression();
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

    public static readonly _serializedATN: number[] = [
        4,1,75,649,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,7,
        6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,2,12,7,12,2,13,7,13,
        2,14,7,14,2,15,7,15,2,16,7,16,2,17,7,17,2,18,7,18,2,19,7,19,2,20,
        7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,24,2,25,7,25,2,26,7,26,
        2,27,7,27,2,28,7,28,2,29,7,29,2,30,7,30,2,31,7,31,2,32,7,32,2,33,
        7,33,2,34,7,34,2,35,7,35,2,36,7,36,2,37,7,37,2,38,7,38,2,39,7,39,
        2,40,7,40,2,41,7,41,2,42,7,42,2,43,7,43,2,44,7,44,2,45,7,45,2,46,
        7,46,2,47,7,47,2,48,7,48,2,49,7,49,2,50,7,50,2,51,7,51,2,52,7,52,
        2,53,7,53,2,54,7,54,2,55,7,55,2,56,7,56,2,57,7,57,1,0,5,0,118,8,
        0,10,0,12,0,121,9,0,1,0,1,0,1,1,1,1,3,1,127,8,1,1,1,3,1,130,8,1,
        1,2,1,2,1,2,1,3,1,3,1,3,3,3,138,8,3,1,4,1,4,1,4,5,4,143,8,4,10,4,
        12,4,146,9,4,1,4,1,4,1,4,1,5,3,5,152,8,5,1,5,1,5,1,5,3,5,157,8,5,
        1,6,1,6,1,6,4,6,162,8,6,11,6,12,6,163,1,6,1,6,1,6,1,7,1,7,4,7,171,
        8,7,11,7,12,7,172,1,7,1,7,1,7,1,8,1,8,1,8,1,8,1,9,1,9,1,9,1,9,1,
        10,1,10,1,10,1,10,3,10,190,8,10,1,11,1,11,1,11,3,11,195,8,11,1,11,
        1,11,1,11,1,11,1,11,1,12,1,12,1,12,3,12,205,8,12,1,12,1,12,1,12,
        1,12,1,12,1,12,1,12,1,13,1,13,1,13,3,13,217,8,13,1,13,1,13,1,13,
        1,13,1,13,1,14,1,14,1,14,3,14,227,8,14,1,14,1,14,1,14,1,14,1,14,
        1,14,1,14,1,14,1,14,1,14,1,14,1,14,1,14,1,14,1,14,1,14,3,14,245,
        8,14,1,14,1,14,1,14,1,15,1,15,1,15,1,15,5,15,254,8,15,10,15,12,15,
        257,9,15,3,15,259,8,15,1,15,1,15,1,16,1,16,1,16,1,16,1,17,1,17,1,
        17,3,17,270,8,17,1,18,1,18,1,18,1,18,1,18,1,18,1,18,1,19,1,19,1,
        19,1,19,1,19,1,19,1,19,1,19,3,19,287,8,19,1,20,1,20,1,20,1,20,1,
        20,1,20,1,20,1,21,1,21,1,21,5,21,299,8,21,10,21,12,21,302,9,21,1,
        22,1,22,1,22,1,22,1,22,3,22,309,8,22,3,22,311,8,22,1,23,1,23,1,23,
        5,23,316,8,23,10,23,12,23,319,9,23,1,24,1,24,1,24,5,24,324,8,24,
        10,24,12,24,327,9,24,1,25,1,25,1,25,3,25,332,8,25,1,26,1,26,1,26,
        1,26,3,26,338,8,26,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,1,27,
        1,27,1,27,1,27,1,27,1,27,3,27,354,8,27,1,28,1,28,1,29,1,29,1,29,
        5,29,361,8,29,10,29,12,29,364,9,29,1,30,1,30,1,30,5,30,369,8,30,
        10,30,12,30,372,9,30,1,31,1,31,1,31,5,31,377,8,31,10,31,12,31,380,
        9,31,1,32,1,32,1,32,3,32,385,8,32,1,33,1,33,5,33,389,8,33,10,33,
        12,33,392,9,33,1,34,1,34,1,34,1,34,5,34,398,8,34,10,34,12,34,401,
        9,34,3,34,403,8,34,1,34,1,34,1,34,1,34,1,34,1,34,1,34,3,34,412,8,
        34,1,35,1,35,3,35,416,8,35,1,36,1,36,1,36,1,36,1,36,4,36,423,8,36,
        11,36,12,36,424,1,36,3,36,428,8,36,1,36,1,36,1,36,1,37,1,37,1,37,
        1,37,1,37,1,37,1,37,1,37,1,37,1,37,1,37,1,37,1,37,1,37,1,37,1,37,
        1,37,1,37,1,37,1,37,1,37,3,37,454,8,37,1,38,3,38,457,8,38,1,38,1,
        38,1,38,3,38,462,8,38,1,38,5,38,465,8,38,10,38,12,38,468,9,38,3,
        38,470,8,38,1,38,1,38,1,38,1,39,1,39,1,39,1,39,1,40,1,40,1,40,1,
        40,1,40,3,40,484,8,40,1,41,1,41,1,42,1,42,1,42,3,42,491,8,42,1,42,
        5,42,494,8,42,10,42,12,42,497,9,42,1,42,1,42,1,42,1,43,1,43,1,43,
        1,43,1,43,1,44,1,44,1,44,1,44,1,44,5,44,512,8,44,10,44,12,44,515,
        9,44,3,44,517,8,44,1,44,1,44,1,45,1,45,1,45,1,45,5,45,525,8,45,10,
        45,12,45,528,9,45,3,45,530,8,45,1,45,1,45,1,46,1,46,1,46,1,46,5,
        46,538,8,46,10,46,12,46,541,9,46,3,46,543,8,46,1,46,1,46,1,46,1,
        47,1,47,1,47,1,47,1,48,1,48,1,48,1,48,1,48,3,48,557,8,48,1,48,1,
        48,1,48,1,48,1,48,1,48,1,48,1,48,1,48,1,48,3,48,569,8,48,1,48,1,
        48,1,48,1,48,1,48,1,48,1,48,3,48,578,8,48,1,49,1,49,1,49,5,49,583,
        8,49,10,49,12,49,586,9,49,1,50,1,50,1,50,1,50,1,50,1,50,1,50,3,50,
        595,8,50,1,51,1,51,1,51,1,51,3,51,601,8,51,1,52,1,52,1,52,4,52,606,
        8,52,11,52,12,52,607,1,52,1,52,1,52,1,53,1,53,1,53,1,53,1,53,1,53,
        1,53,1,54,1,54,1,54,1,54,1,54,1,54,1,54,1,55,1,55,1,55,1,55,1,55,
        1,55,1,55,1,56,1,56,1,56,5,56,637,8,56,10,56,12,56,640,9,56,1,57,
        1,57,1,57,1,57,1,57,3,57,647,8,57,1,57,0,0,58,0,2,4,6,8,10,12,14,
        16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48,50,52,54,56,58,
        60,62,64,66,68,70,72,74,76,78,80,82,84,86,88,90,92,94,96,98,100,
        102,104,106,108,110,112,114,0,7,1,0,1,2,1,0,40,42,1,0,43,45,1,0,
        53,54,2,0,16,17,70,70,2,0,58,58,62,62,2,0,70,70,72,72,685,0,119,
        1,0,0,0,2,129,1,0,0,0,4,131,1,0,0,0,6,134,1,0,0,0,8,139,1,0,0,0,
        10,156,1,0,0,0,12,158,1,0,0,0,14,168,1,0,0,0,16,177,1,0,0,0,18,181,
        1,0,0,0,20,189,1,0,0,0,22,191,1,0,0,0,24,201,1,0,0,0,26,213,1,0,
        0,0,28,223,1,0,0,0,30,249,1,0,0,0,32,262,1,0,0,0,34,269,1,0,0,0,
        36,271,1,0,0,0,38,286,1,0,0,0,40,288,1,0,0,0,42,295,1,0,0,0,44,303,
        1,0,0,0,46,312,1,0,0,0,48,320,1,0,0,0,50,331,1,0,0,0,52,333,1,0,
        0,0,54,353,1,0,0,0,56,355,1,0,0,0,58,357,1,0,0,0,60,365,1,0,0,0,
        62,373,1,0,0,0,64,384,1,0,0,0,66,386,1,0,0,0,68,411,1,0,0,0,70,415,
        1,0,0,0,72,427,1,0,0,0,74,453,1,0,0,0,76,456,1,0,0,0,78,474,1,0,
        0,0,80,483,1,0,0,0,82,485,1,0,0,0,84,487,1,0,0,0,86,501,1,0,0,0,
        88,506,1,0,0,0,90,520,1,0,0,0,92,533,1,0,0,0,94,547,1,0,0,0,96,577,
        1,0,0,0,98,579,1,0,0,0,100,594,1,0,0,0,102,596,1,0,0,0,104,602,1,
        0,0,0,106,612,1,0,0,0,108,619,1,0,0,0,110,626,1,0,0,0,112,633,1,
        0,0,0,114,641,1,0,0,0,116,118,3,2,1,0,117,116,1,0,0,0,118,121,1,
        0,0,0,119,117,1,0,0,0,119,120,1,0,0,0,120,122,1,0,0,0,121,119,1,
        0,0,0,122,123,5,0,0,1,123,1,1,0,0,0,124,130,3,6,3,0,125,127,3,4,
        2,0,126,125,1,0,0,0,126,127,1,0,0,0,127,128,1,0,0,0,128,130,3,8,
        4,0,129,124,1,0,0,0,129,126,1,0,0,0,130,3,1,0,0,0,131,132,7,0,0,
        0,132,133,5,72,0,0,133,5,1,0,0,0,134,137,5,3,0,0,135,138,5,72,0,
        0,136,138,3,18,9,0,137,135,1,0,0,0,137,136,1,0,0,0,138,7,1,0,0,0,
        139,140,5,4,0,0,140,144,5,70,0,0,141,143,3,10,5,0,142,141,1,0,0,
        0,143,146,1,0,0,0,144,142,1,0,0,0,144,145,1,0,0,0,145,147,1,0,0,
        0,146,144,1,0,0,0,147,148,5,5,0,0,148,149,5,4,0,0,149,9,1,0,0,0,
        150,152,3,4,2,0,151,150,1,0,0,0,151,152,1,0,0,0,152,153,1,0,0,0,
        153,157,3,20,10,0,154,157,3,12,6,0,155,157,3,14,7,0,156,151,1,0,
        0,0,156,154,1,0,0,0,156,155,1,0,0,0,157,11,1,0,0,0,158,161,5,6,0,
        0,159,162,3,16,8,0,160,162,3,18,9,0,161,159,1,0,0,0,161,160,1,0,
        0,0,162,163,1,0,0,0,163,161,1,0,0,0,163,164,1,0,0,0,164,165,1,0,
        0,0,165,166,5,5,0,0,166,167,5,6,0,0,167,13,1,0,0,0,168,170,5,7,0,
        0,169,171,5,70,0,0,170,169,1,0,0,0,171,172,1,0,0,0,172,170,1,0,0,
        0,172,173,1,0,0,0,173,174,1,0,0,0,174,175,5,5,0,0,175,176,5,7,0,
        0,176,15,1,0,0,0,177,178,5,70,0,0,178,179,5,8,0,0,179,180,5,70,0,
        0,180,17,1,0,0,0,181,182,5,70,0,0,182,183,5,8,0,0,183,184,5,9,0,
        0,184,19,1,0,0,0,185,190,3,22,11,0,186,190,3,24,12,0,187,190,3,26,
        13,0,188,190,3,28,14,0,189,185,1,0,0,0,189,186,1,0,0,0,189,187,1,
        0,0,0,189,188,1,0,0,0,190,21,1,0,0,0,191,192,5,10,0,0,192,194,5,
        70,0,0,193,195,3,30,15,0,194,193,1,0,0,0,194,195,1,0,0,0,195,196,
        1,0,0,0,196,197,5,11,0,0,197,198,3,34,17,0,198,199,5,5,0,0,199,200,
        5,10,0,0,200,23,1,0,0,0,201,202,5,12,0,0,202,204,5,70,0,0,203,205,
        3,30,15,0,204,203,1,0,0,0,204,205,1,0,0,0,205,206,1,0,0,0,206,207,
        5,13,0,0,207,208,3,56,28,0,208,209,5,11,0,0,209,210,3,34,17,0,210,
        211,5,5,0,0,211,212,5,12,0,0,212,25,1,0,0,0,213,214,5,14,0,0,214,
        216,5,70,0,0,215,217,3,30,15,0,216,215,1,0,0,0,216,217,1,0,0,0,217,
        218,1,0,0,0,218,219,5,11,0,0,219,220,3,34,17,0,220,221,5,5,0,0,221,
        222,5,14,0,0,222,27,1,0,0,0,223,224,5,15,0,0,224,226,5,70,0,0,225,
        227,3,30,15,0,226,225,1,0,0,0,226,227,1,0,0,0,227,228,1,0,0,0,228,
        229,5,16,0,0,229,230,5,13,0,0,230,231,3,56,28,0,231,232,5,17,0,0,
        232,233,5,13,0,0,233,244,3,56,28,0,234,235,5,18,0,0,235,236,3,34,
        17,0,236,237,5,5,0,0,237,238,5,18,0,0,238,245,1,0,0,0,239,240,5,
        19,0,0,240,241,3,34,17,0,241,242,5,5,0,0,242,243,5,19,0,0,243,245,
        1,0,0,0,244,234,1,0,0,0,244,239,1,0,0,0,245,246,1,0,0,0,246,247,
        5,5,0,0,247,248,5,15,0,0,248,29,1,0,0,0,249,258,5,20,0,0,250,255,
        3,32,16,0,251,252,5,21,0,0,252,254,3,32,16,0,253,251,1,0,0,0,254,
        257,1,0,0,0,255,253,1,0,0,0,255,256,1,0,0,0,256,259,1,0,0,0,257,
        255,1,0,0,0,258,250,1,0,0,0,258,259,1,0,0,0,259,260,1,0,0,0,260,
        261,5,22,0,0,261,31,1,0,0,0,262,263,5,70,0,0,263,264,5,13,0,0,264,
        265,3,56,28,0,265,33,1,0,0,0,266,270,3,36,18,0,267,270,3,40,20,0,
        268,270,3,42,21,0,269,266,1,0,0,0,269,267,1,0,0,0,269,268,1,0,0,
        0,270,35,1,0,0,0,271,272,5,23,0,0,272,273,3,82,41,0,273,274,5,11,
        0,0,274,275,3,38,19,0,275,276,5,24,0,0,276,277,3,34,17,0,277,37,
        1,0,0,0,278,287,3,56,28,0,279,280,5,25,0,0,280,281,3,34,17,0,281,
        282,5,26,0,0,282,283,3,38,19,0,283,284,5,27,0,0,284,285,3,38,19,
        0,285,287,1,0,0,0,286,278,1,0,0,0,286,279,1,0,0,0,287,39,1,0,0,0,
        288,289,5,25,0,0,289,290,3,34,17,0,290,291,5,26,0,0,291,292,3,34,
        17,0,292,293,5,27,0,0,293,294,3,34,17,0,294,41,1,0,0,0,295,300,3,
        44,22,0,296,297,5,28,0,0,297,299,3,44,22,0,298,296,1,0,0,0,299,302,
        1,0,0,0,300,298,1,0,0,0,300,301,1,0,0,0,301,43,1,0,0,0,302,300,1,
        0,0,0,303,310,3,46,23,0,304,308,5,29,0,0,305,309,3,36,18,0,306,309,
        3,40,20,0,307,309,3,44,22,0,308,305,1,0,0,0,308,306,1,0,0,0,308,
        307,1,0,0,0,309,311,1,0,0,0,310,304,1,0,0,0,310,311,1,0,0,0,311,
        45,1,0,0,0,312,317,3,48,24,0,313,314,5,30,0,0,314,316,3,48,24,0,
        315,313,1,0,0,0,316,319,1,0,0,0,317,315,1,0,0,0,317,318,1,0,0,0,
        318,47,1,0,0,0,319,317,1,0,0,0,320,325,3,50,25,0,321,322,5,31,0,
        0,322,324,3,50,25,0,323,321,1,0,0,0,324,327,1,0,0,0,325,323,1,0,
        0,0,325,326,1,0,0,0,326,49,1,0,0,0,327,325,1,0,0,0,328,329,5,32,
        0,0,329,332,3,50,25,0,330,332,3,52,26,0,331,328,1,0,0,0,331,330,
        1,0,0,0,332,51,1,0,0,0,333,337,3,56,28,0,334,335,3,54,27,0,335,336,
        3,56,28,0,336,338,1,0,0,0,337,334,1,0,0,0,337,338,1,0,0,0,338,53,
        1,0,0,0,339,354,5,11,0,0,340,354,5,33,0,0,341,354,5,34,0,0,342,354,
        5,35,0,0,343,354,5,36,0,0,344,354,5,37,0,0,345,354,5,24,0,0,346,
        347,5,32,0,0,347,354,5,24,0,0,348,349,5,38,0,0,349,354,5,39,0,0,
        350,351,5,32,0,0,351,352,5,38,0,0,352,354,5,39,0,0,353,339,1,0,0,
        0,353,340,1,0,0,0,353,341,1,0,0,0,353,342,1,0,0,0,353,343,1,0,0,
        0,353,344,1,0,0,0,353,345,1,0,0,0,353,346,1,0,0,0,353,348,1,0,0,
        0,353,350,1,0,0,0,354,55,1,0,0,0,355,356,3,58,29,0,356,57,1,0,0,
        0,357,362,3,60,30,0,358,359,7,1,0,0,359,361,3,60,30,0,360,358,1,
        0,0,0,361,364,1,0,0,0,362,360,1,0,0,0,362,363,1,0,0,0,363,59,1,0,
        0,0,364,362,1,0,0,0,365,370,3,62,31,0,366,367,7,2,0,0,367,369,3,
        62,31,0,368,366,1,0,0,0,369,372,1,0,0,0,370,368,1,0,0,0,370,371,
        1,0,0,0,371,61,1,0,0,0,372,370,1,0,0,0,373,378,3,64,32,0,374,375,
        5,9,0,0,375,377,3,64,32,0,376,374,1,0,0,0,377,380,1,0,0,0,378,376,
        1,0,0,0,378,379,1,0,0,0,379,63,1,0,0,0,380,378,1,0,0,0,381,382,5,
        44,0,0,382,385,3,64,32,0,383,385,3,66,33,0,384,381,1,0,0,0,384,383,
        1,0,0,0,385,65,1,0,0,0,386,390,3,74,37,0,387,389,3,68,34,0,388,387,
        1,0,0,0,389,392,1,0,0,0,390,388,1,0,0,0,390,391,1,0,0,0,391,67,1,
        0,0,0,392,390,1,0,0,0,393,402,5,20,0,0,394,399,3,70,35,0,395,396,
        5,21,0,0,396,398,3,70,35,0,397,395,1,0,0,0,398,401,1,0,0,0,399,397,
        1,0,0,0,399,400,1,0,0,0,400,403,1,0,0,0,401,399,1,0,0,0,402,394,
        1,0,0,0,402,403,1,0,0,0,403,404,1,0,0,0,404,412,5,22,0,0,405,406,
        5,8,0,0,406,412,3,80,40,0,407,408,5,46,0,0,408,409,3,34,17,0,409,
        410,5,47,0,0,410,412,1,0,0,0,411,393,1,0,0,0,411,405,1,0,0,0,411,
        407,1,0,0,0,412,69,1,0,0,0,413,416,3,72,36,0,414,416,3,34,17,0,415,
        413,1,0,0,0,415,414,1,0,0,0,416,71,1,0,0,0,417,428,5,70,0,0,418,
        419,5,20,0,0,419,422,5,70,0,0,420,421,5,21,0,0,421,423,5,70,0,0,
        422,420,1,0,0,0,423,424,1,0,0,0,424,422,1,0,0,0,424,425,1,0,0,0,
        425,426,1,0,0,0,426,428,5,22,0,0,427,417,1,0,0,0,427,418,1,0,0,0,
        428,429,1,0,0,0,429,430,5,48,0,0,430,431,3,34,17,0,431,73,1,0,0,
        0,432,454,3,82,41,0,433,454,5,72,0,0,434,454,5,71,0,0,435,454,5,
        49,0,0,436,454,5,50,0,0,437,454,5,51,0,0,438,454,5,52,0,0,439,440,
        5,20,0,0,440,441,3,34,17,0,441,442,5,22,0,0,442,454,1,0,0,0,443,
        454,3,76,38,0,444,454,3,84,42,0,445,454,3,86,43,0,446,454,3,88,44,
        0,447,454,3,90,45,0,448,454,3,92,46,0,449,454,3,96,48,0,450,454,
        3,104,52,0,451,454,3,108,54,0,452,454,3,110,55,0,453,432,1,0,0,0,
        453,433,1,0,0,0,453,434,1,0,0,0,453,435,1,0,0,0,453,436,1,0,0,0,
        453,437,1,0,0,0,453,438,1,0,0,0,453,439,1,0,0,0,453,443,1,0,0,0,
        453,444,1,0,0,0,453,445,1,0,0,0,453,446,1,0,0,0,453,447,1,0,0,0,
        453,448,1,0,0,0,453,449,1,0,0,0,453,450,1,0,0,0,453,451,1,0,0,0,
        453,452,1,0,0,0,454,75,1,0,0,0,455,457,7,3,0,0,456,455,1,0,0,0,456,
        457,1,0,0,0,457,458,1,0,0,0,458,469,5,55,0,0,459,466,3,78,39,0,460,
        462,5,21,0,0,461,460,1,0,0,0,461,462,1,0,0,0,462,463,1,0,0,0,463,
        465,3,78,39,0,464,461,1,0,0,0,465,468,1,0,0,0,466,464,1,0,0,0,466,
        467,1,0,0,0,467,470,1,0,0,0,468,466,1,0,0,0,469,459,1,0,0,0,469,
        470,1,0,0,0,470,471,1,0,0,0,471,472,5,5,0,0,472,473,5,55,0,0,473,
        77,1,0,0,0,474,475,3,80,40,0,475,476,5,13,0,0,476,477,3,34,17,0,
        477,79,1,0,0,0,478,484,3,82,41,0,479,484,5,72,0,0,480,484,5,18,0,
        0,481,484,5,15,0,0,482,484,5,52,0,0,483,478,1,0,0,0,483,479,1,0,
        0,0,483,480,1,0,0,0,483,481,1,0,0,0,483,482,1,0,0,0,484,81,1,0,0,
        0,485,486,7,4,0,0,486,83,1,0,0,0,487,488,5,56,0,0,488,495,3,78,39,
        0,489,491,5,21,0,0,490,489,1,0,0,0,490,491,1,0,0,0,491,492,1,0,0,
        0,492,494,3,78,39,0,493,490,1,0,0,0,494,497,1,0,0,0,495,493,1,0,
        0,0,495,496,1,0,0,0,496,498,1,0,0,0,497,495,1,0,0,0,498,499,5,5,
        0,0,499,500,5,56,0,0,500,85,1,0,0,0,501,502,5,57,0,0,502,503,5,70,
        0,0,503,504,5,8,0,0,504,505,3,56,28,0,505,87,1,0,0,0,506,507,5,58,
        0,0,507,516,5,46,0,0,508,513,3,34,17,0,509,510,5,21,0,0,510,512,
        3,34,17,0,511,509,1,0,0,0,512,515,1,0,0,0,513,511,1,0,0,0,513,514,
        1,0,0,0,514,517,1,0,0,0,515,513,1,0,0,0,516,508,1,0,0,0,516,517,
        1,0,0,0,517,518,1,0,0,0,518,519,5,47,0,0,519,89,1,0,0,0,520,529,
        5,46,0,0,521,526,3,34,17,0,522,523,5,21,0,0,523,525,3,34,17,0,524,
        522,1,0,0,0,525,528,1,0,0,0,526,524,1,0,0,0,526,527,1,0,0,0,527,
        530,1,0,0,0,528,526,1,0,0,0,529,521,1,0,0,0,529,530,1,0,0,0,530,
        531,1,0,0,0,531,532,5,47,0,0,532,91,1,0,0,0,533,542,5,59,0,0,534,
        539,3,94,47,0,535,536,5,21,0,0,536,538,3,94,47,0,537,535,1,0,0,0,
        538,541,1,0,0,0,539,537,1,0,0,0,539,540,1,0,0,0,540,543,1,0,0,0,
        541,539,1,0,0,0,542,534,1,0,0,0,542,543,1,0,0,0,543,544,1,0,0,0,
        544,545,5,5,0,0,545,546,5,59,0,0,546,93,1,0,0,0,547,548,3,34,17,
        0,548,549,5,60,0,0,549,550,3,34,17,0,550,95,1,0,0,0,551,552,5,61,
        0,0,552,553,7,5,0,0,553,556,3,98,49,0,554,555,5,63,0,0,555,557,3,
        34,17,0,556,554,1,0,0,0,556,557,1,0,0,0,557,558,1,0,0,0,558,559,
        5,64,0,0,559,560,3,34,17,0,560,561,5,5,0,0,561,562,5,61,0,0,562,
        578,1,0,0,0,563,564,5,61,0,0,564,565,5,59,0,0,565,568,3,98,49,0,
        566,567,5,63,0,0,567,569,3,34,17,0,568,566,1,0,0,0,568,569,1,0,0,
        0,569,570,1,0,0,0,570,571,5,64,0,0,571,572,3,34,17,0,572,573,5,60,
        0,0,573,574,3,34,17,0,574,575,5,5,0,0,575,576,5,61,0,0,576,578,1,
        0,0,0,577,551,1,0,0,0,577,563,1,0,0,0,578,97,1,0,0,0,579,584,3,100,
        50,0,580,581,5,21,0,0,581,583,3,100,50,0,582,580,1,0,0,0,583,586,
        1,0,0,0,584,582,1,0,0,0,584,585,1,0,0,0,585,99,1,0,0,0,586,584,1,
        0,0,0,587,588,5,70,0,0,588,589,5,24,0,0,589,595,3,56,28,0,590,591,
        3,102,51,0,591,592,5,65,0,0,592,593,3,56,28,0,593,595,1,0,0,0,594,
        587,1,0,0,0,594,590,1,0,0,0,595,101,1,0,0,0,596,600,7,6,0,0,597,
        598,5,20,0,0,598,599,5,70,0,0,599,601,5,22,0,0,600,597,1,0,0,0,600,
        601,1,0,0,0,601,103,1,0,0,0,602,603,5,66,0,0,603,605,3,56,28,0,604,
        606,3,106,53,0,605,604,1,0,0,0,606,607,1,0,0,0,607,605,1,0,0,0,607,
        608,1,0,0,0,608,609,1,0,0,0,609,610,5,5,0,0,610,611,5,66,0,0,611,
        105,1,0,0,0,612,613,5,67,0,0,613,614,3,102,51,0,614,615,5,26,0,0,
        615,616,3,34,17,0,616,617,5,5,0,0,617,618,5,67,0,0,618,107,1,0,0,
        0,619,620,5,68,0,0,620,621,3,112,56,0,621,622,5,63,0,0,622,623,3,
        34,17,0,623,624,5,5,0,0,624,625,5,68,0,0,625,109,1,0,0,0,626,627,
        5,69,0,0,627,628,3,112,56,0,628,629,5,63,0,0,629,630,3,34,17,0,630,
        631,5,5,0,0,631,632,5,69,0,0,632,111,1,0,0,0,633,638,3,114,57,0,
        634,635,5,21,0,0,635,637,3,114,57,0,636,634,1,0,0,0,637,640,1,0,
        0,0,638,636,1,0,0,0,638,639,1,0,0,0,639,113,1,0,0,0,640,638,1,0,
        0,0,641,646,5,70,0,0,642,643,5,13,0,0,643,647,3,56,28,0,644,645,
        5,24,0,0,645,647,3,56,28,0,646,642,1,0,0,0,646,644,1,0,0,0,647,115,
        1,0,0,0,62,119,126,129,137,144,151,156,161,163,172,189,194,204,216,
        226,244,255,258,269,286,300,308,310,317,325,331,337,353,362,370,
        378,384,390,399,402,411,415,424,427,453,456,461,466,469,483,490,
        495,513,516,526,529,539,542,556,568,577,584,594,600,607,638,646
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
    public topLevel(): TopLevelContext[];
    public topLevel(i: number): TopLevelContext | null;
    public topLevel(i?: number): TopLevelContext[] | TopLevelContext | null {
        if (i === undefined) {
            return this.getRuleContexts(TopLevelContext);
        }

        return this.getRuleContext(i, TopLevelContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_program;
    }
}


export class TopLevelContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public importDecl(): ImportDeclContext | null {
        return this.getRuleContext(0, ImportDeclContext);
    }
    public moduleDecl(): ModuleDeclContext | null {
        return this.getRuleContext(0, ModuleDeclContext);
    }
    public metadata(): MetadataContext | null {
        return this.getRuleContext(0, MetadataContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_topLevel;
    }
}


export class MetadataContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public STRING(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.STRING, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_metadata;
    }
}


export class ImportDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public wildcard(): WildcardContext | null {
        return this.getRuleContext(0, WildcardContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_importDecl;
    }
}


export class ModuleDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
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
    public metadata(): MetadataContext | null {
        return this.getRuleContext(0, MetadataContext);
    }
    public requiresBlock(): RequiresBlockContext | null {
        return this.getRuleContext(0, RequiresBlockContext);
    }
    public providesBlock(): ProvidesBlockContext | null {
        return this.getRuleContext(0, ProvidesBlockContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_moduleMember;
    }
}


export class RequiresBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public qualifiedSymbol(): QualifiedSymbolContext[];
    public qualifiedSymbol(i: number): QualifiedSymbolContext | null;
    public qualifiedSymbol(i?: number): QualifiedSymbolContext[] | QualifiedSymbolContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedSymbolContext);
        }

        return this.getRuleContext(i, QualifiedSymbolContext);
    }
    public wildcard(): WildcardContext[];
    public wildcard(i: number): WildcardContext | null;
    public wildcard(i?: number): WildcardContext[] | WildcardContext | null {
        if (i === undefined) {
            return this.getRuleContexts(WildcardContext);
        }

        return this.getRuleContext(i, WildcardContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_requiresBlock;
    }
}


export class ProvidesBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode[];
    public IDENT(i: number): antlr.TerminalNode | null;
    public IDENT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.IDENT);
    	} else {
    		return this.getToken(UnvibeParser.IDENT, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_providesBlock;
    }
}


export class QualifiedSymbolContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode[];
    public IDENT(i: number): antlr.TerminalNode | null;
    public IDENT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.IDENT);
    	} else {
    		return this.getToken(UnvibeParser.IDENT, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_qualifiedSymbol;
    }
}


export class WildcardContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_wildcard;
    }
}


export class DeclarationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeDecl(): TypeDeclContext | null {
        return this.getRuleContext(0, TypeDeclContext);
    }
    public termDecl(): TermDeclContext | null {
        return this.getRuleContext(0, TermDeclContext);
    }
    public predicateDecl(): PredicateDeclContext | null {
        return this.getRuleContext(0, PredicateDeclContext);
    }
    public refinementDecl(): RefinementDeclContext | null {
        return this.getRuleContext(0, RefinementDeclContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_declaration;
    }
}


export class TypeDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public parameters(): ParametersContext | null {
        return this.getRuleContext(0, ParametersContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_typeDecl;
    }
}


export class TermDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public valueExpression(): ValueExpressionContext {
        return this.getRuleContext(0, ValueExpressionContext)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public parameters(): ParametersContext | null {
        return this.getRuleContext(0, ParametersContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_termDecl;
    }
}


export class PredicateDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public parameters(): ParametersContext | null {
        return this.getRuleContext(0, ParametersContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_predicateDecl;
    }
}


export class RefinementDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public valueExpression(): ValueExpressionContext[];
    public valueExpression(i: number): ValueExpressionContext | null;
    public valueExpression(i?: number): ValueExpressionContext[] | ValueExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ValueExpressionContext);
        }

        return this.getRuleContext(i, ValueExpressionContext);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public parameters(): ParametersContext | null {
        return this.getRuleContext(0, ParametersContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_refinementDecl;
    }
}


export class ParametersContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public parameter(): ParameterContext[];
    public parameter(i: number): ParameterContext | null;
    public parameter(i?: number): ParameterContext[] | ParameterContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ParameterContext);
        }

        return this.getRuleContext(i, ParameterContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_parameters;
    }
}


export class ParameterContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public valueExpression(): ValueExpressionContext {
        return this.getRuleContext(0, ValueExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_parameter;
    }
}


export class ExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public letExpression(): LetExpressionContext | null {
        return this.getRuleContext(0, LetExpressionContext);
    }
    public ifExpression(): IfExpressionContext | null {
        return this.getRuleContext(0, IfExpressionContext);
    }
    public iffExpression(): IffExpressionContext | null {
        return this.getRuleContext(0, IffExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_expression;
    }
}


export class LetExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public valueName(): ValueNameContext {
        return this.getRuleContext(0, ValueNameContext)!;
    }
    public letValue(): LetValueContext {
        return this.getRuleContext(0, LetValueContext)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_letExpression;
    }
}


export class LetValueContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public valueExpression(): ValueExpressionContext | null {
        return this.getRuleContext(0, ValueExpressionContext);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public letValue(): LetValueContext[];
    public letValue(i: number): LetValueContext | null;
    public letValue(i?: number): LetValueContext[] | LetValueContext | null {
        if (i === undefined) {
            return this.getRuleContexts(LetValueContext);
        }

        return this.getRuleContext(i, LetValueContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_letValue;
    }
}


export class IfExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expression(): ExpressionContext[];
    public expression(i: number): ExpressionContext | null;
    public expression(i?: number): ExpressionContext[] | ExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExpressionContext);
        }

        return this.getRuleContext(i, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_ifExpression;
    }
}


export class IffExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public implication(): ImplicationContext[];
    public implication(i: number): ImplicationContext | null;
    public implication(i?: number): ImplicationContext[] | ImplicationContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ImplicationContext);
        }

        return this.getRuleContext(i, ImplicationContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_iffExpression;
    }
}


export class ImplicationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public disjunction(): DisjunctionContext {
        return this.getRuleContext(0, DisjunctionContext)!;
    }
    public letExpression(): LetExpressionContext | null {
        return this.getRuleContext(0, LetExpressionContext);
    }
    public ifExpression(): IfExpressionContext | null {
        return this.getRuleContext(0, IfExpressionContext);
    }
    public implication(): ImplicationContext | null {
        return this.getRuleContext(0, ImplicationContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_implication;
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
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_conjunction;
    }
}


export class NegationContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public negation(): NegationContext | null {
        return this.getRuleContext(0, NegationContext);
    }
    public comparison(): ComparisonContext | null {
        return this.getRuleContext(0, ComparisonContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_negation;
    }
}


export class ComparisonContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public valueExpression(): ValueExpressionContext[];
    public valueExpression(i: number): ValueExpressionContext | null;
    public valueExpression(i?: number): ValueExpressionContext[] | ValueExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ValueExpressionContext);
        }

        return this.getRuleContext(i, ValueExpressionContext);
    }
    public comparisonOperator(): ComparisonOperatorContext | null {
        return this.getRuleContext(0, ComparisonOperatorContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_comparison;
    }
}


export class ComparisonOperatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_comparisonOperator;
    }
}


export class ValueExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public collectionExpression(): CollectionExpressionContext {
        return this.getRuleContext(0, CollectionExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_valueExpression;
    }
}


export class CollectionExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public additive(): AdditiveContext[];
    public additive(i: number): AdditiveContext | null;
    public additive(i?: number): AdditiveContext[] | AdditiveContext | null {
        if (i === undefined) {
            return this.getRuleContexts(AdditiveContext);
        }

        return this.getRuleContext(i, AdditiveContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_collectionExpression;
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
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_multiplicative;
    }
}


export class UnaryContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public unary(): UnaryContext | null {
        return this.getRuleContext(0, UnaryContext);
    }
    public postfix(): PostfixContext | null {
        return this.getRuleContext(0, PostfixContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_unary;
    }
}


export class PostfixContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public primary(): PrimaryContext {
        return this.getRuleContext(0, PrimaryContext)!;
    }
    public postfixSuffix(): PostfixSuffixContext[];
    public postfixSuffix(i: number): PostfixSuffixContext | null;
    public postfixSuffix(i?: number): PostfixSuffixContext[] | PostfixSuffixContext | null {
        if (i === undefined) {
            return this.getRuleContexts(PostfixSuffixContext);
        }

        return this.getRuleContext(i, PostfixSuffixContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_postfix;
    }
}


export class PostfixSuffixContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public argument(): ArgumentContext[];
    public argument(i: number): ArgumentContext | null;
    public argument(i?: number): ArgumentContext[] | ArgumentContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ArgumentContext);
        }

        return this.getRuleContext(i, ArgumentContext);
    }
    public fieldName(): FieldNameContext | null {
        return this.getRuleContext(0, FieldNameContext);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_postfixSuffix;
    }
}


export class ArgumentContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public binderBody(): BinderBodyContext | null {
        return this.getRuleContext(0, BinderBodyContext);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_argument;
    }
}


export class BinderBodyContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public IDENT(): antlr.TerminalNode[];
    public IDENT(i: number): antlr.TerminalNode | null;
    public IDENT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.IDENT);
    	} else {
    		return this.getToken(UnvibeParser.IDENT, i);
    	}
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_binderBody;
    }
}


export class PrimaryContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public valueName(): ValueNameContext | null {
        return this.getRuleContext(0, ValueNameContext);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public INTEGER(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.INTEGER, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public productBlock(): ProductBlockContext | null {
        return this.getRuleContext(0, ProductBlockContext);
    }
    public sumBlock(): SumBlockContext | null {
        return this.getRuleContext(0, SumBlockContext);
    }
    public recursiveType(): RecursiveTypeContext | null {
        return this.getRuleContext(0, RecursiveTypeContext);
    }
    public setLiteral(): SetLiteralContext | null {
        return this.getRuleContext(0, SetLiteralContext);
    }
    public listLiteral(): ListLiteralContext | null {
        return this.getRuleContext(0, ListLiteralContext);
    }
    public mapBlock(): MapBlockContext | null {
        return this.getRuleContext(0, MapBlockContext);
    }
    public collectBlock(): CollectBlockContext | null {
        return this.getRuleContext(0, CollectBlockContext);
    }
    public matchBlock(): MatchBlockContext | null {
        return this.getRuleContext(0, MatchBlockContext);
    }
    public forallBlock(): ForallBlockContext | null {
        return this.getRuleContext(0, ForallBlockContext);
    }
    public existsBlock(): ExistsBlockContext | null {
        return this.getRuleContext(0, ExistsBlockContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_primary;
    }
}


export class ProductBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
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
        return UnvibeParser.RULE_productBlock;
    }
}


export class FieldContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public fieldName(): FieldNameContext {
        return this.getRuleContext(0, FieldNameContext)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_field;
    }
}


export class FieldNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public valueName(): ValueNameContext | null {
        return this.getRuleContext(0, ValueNameContext);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_fieldName;
    }
}


export class ValueNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_valueName;
    }
}


export class SumBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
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
        return UnvibeParser.RULE_sumBlock;
    }
}


export class RecursiveTypeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public valueExpression(): ValueExpressionContext {
        return this.getRuleContext(0, ValueExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_recursiveType;
    }
}


export class SetLiteralContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expression(): ExpressionContext[];
    public expression(i: number): ExpressionContext | null;
    public expression(i?: number): ExpressionContext[] | ExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExpressionContext);
        }

        return this.getRuleContext(i, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_setLiteral;
    }
}


export class ListLiteralContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expression(): ExpressionContext[];
    public expression(i: number): ExpressionContext | null;
    public expression(i?: number): ExpressionContext[] | ExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExpressionContext);
        }

        return this.getRuleContext(i, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_listLiteral;
    }
}


export class MapBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public mapEntry(): MapEntryContext[];
    public mapEntry(i: number): MapEntryContext | null;
    public mapEntry(i?: number): MapEntryContext[] | MapEntryContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MapEntryContext);
        }

        return this.getRuleContext(i, MapEntryContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_mapBlock;
    }
}


export class MapEntryContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public expression(): ExpressionContext[];
    public expression(i: number): ExpressionContext | null;
    public expression(i?: number): ExpressionContext[] | ExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExpressionContext);
        }

        return this.getRuleContext(i, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_mapEntry;
    }
}


export class CollectBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public generators(): GeneratorsContext {
        return this.getRuleContext(0, GeneratorsContext)!;
    }
    public expression(): ExpressionContext[];
    public expression(i: number): ExpressionContext | null;
    public expression(i?: number): ExpressionContext[] | ExpressionContext | null {
        if (i === undefined) {
            return this.getRuleContexts(ExpressionContext);
        }

        return this.getRuleContext(i, ExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_collectBlock;
    }
}


export class GeneratorsContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public generator(): GeneratorContext[];
    public generator(i: number): GeneratorContext | null;
    public generator(i?: number): GeneratorContext[] | GeneratorContext | null {
        if (i === undefined) {
            return this.getRuleContexts(GeneratorContext);
        }

        return this.getRuleContext(i, GeneratorContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_generators;
    }
}


export class GeneratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.IDENT, 0);
    }
    public valueExpression(): ValueExpressionContext {
        return this.getRuleContext(0, ValueExpressionContext)!;
    }
    public pattern(): PatternContext | null {
        return this.getRuleContext(0, PatternContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_generator;
    }
}


export class PatternContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode[];
    public IDENT(i: number): antlr.TerminalNode | null;
    public IDENT(i?: number): antlr.TerminalNode | null | antlr.TerminalNode[] {
    	if (i === undefined) {
    		return this.getTokens(UnvibeParser.IDENT);
    	} else {
    		return this.getToken(UnvibeParser.IDENT, i);
    	}
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_pattern;
    }
}


export class MatchBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public valueExpression(): ValueExpressionContext {
        return this.getRuleContext(0, ValueExpressionContext)!;
    }
    public matchCase(): MatchCaseContext[];
    public matchCase(i: number): MatchCaseContext | null;
    public matchCase(i?: number): MatchCaseContext[] | MatchCaseContext | null {
        if (i === undefined) {
            return this.getRuleContexts(MatchCaseContext);
        }

        return this.getRuleContext(i, MatchCaseContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_matchBlock;
    }
}


export class MatchCaseContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public pattern(): PatternContext {
        return this.getRuleContext(0, PatternContext)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_matchCase;
    }
}


export class ForallBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public binders(): BindersContext {
        return this.getRuleContext(0, BindersContext)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_forallBlock;
    }
}


export class ExistsBlockContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public binders(): BindersContext {
        return this.getRuleContext(0, BindersContext)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_existsBlock;
    }
}


export class BindersContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public binder(): BinderContext[];
    public binder(i: number): BinderContext | null;
    public binder(i?: number): BinderContext[] | BinderContext | null {
        if (i === undefined) {
            return this.getRuleContexts(BinderContext);
        }

        return this.getRuleContext(i, BinderContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_binders;
    }
}


export class BinderContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public valueExpression(): ValueExpressionContext | null {
        return this.getRuleContext(0, ValueExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_binder;
    }
}
