
import * as antlr from "antlr4ng";
import { Token } from "antlr4ng";

// for running tests with parameters, TODO: discuss strategy for typed parameters in CI
// eslint-disable-next-line no-unused-vars
type int = number;


export class Unvibe_v8Parser extends antlr.Parser {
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
    public static readonly IDENT = 61;
    public static readonly INTEGER = 62;
    public static readonly STRING = 63;
    public static readonly LINE_COMMENT = 64;
    public static readonly BLOCK_COMMENT = 65;
    public static readonly WS = 66;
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
    public static readonly RULE_typeDecl = 10;
    public static readonly RULE_parameters = 11;
    public static readonly RULE_parameter = 12;
    public static readonly RULE_expression = 13;
    public static readonly RULE_letExpression = 14;
    public static readonly RULE_letValue = 15;
    public static readonly RULE_ifExpression = 16;
    public static readonly RULE_iffExpression = 17;
    public static readonly RULE_implication = 18;
    public static readonly RULE_disjunction = 19;
    public static readonly RULE_conjunction = 20;
    public static readonly RULE_negation = 21;
    public static readonly RULE_comparison = 22;
    public static readonly RULE_comparisonOperator = 23;
    public static readonly RULE_valueExpression = 24;
    public static readonly RULE_collectionExpression = 25;
    public static readonly RULE_additive = 26;
    public static readonly RULE_multiplicative = 27;
    public static readonly RULE_unary = 28;
    public static readonly RULE_postfix = 29;
    public static readonly RULE_postfixSuffix = 30;
    public static readonly RULE_argument = 31;
    public static readonly RULE_binderBody = 32;
    public static readonly RULE_primary = 33;
    public static readonly RULE_productBlock = 34;
    public static readonly RULE_recordBlock = 35;
    public static readonly RULE_field = 36;
    public static readonly RULE_fieldName = 37;
    public static readonly RULE_name = 38;
    public static readonly RULE_sumBlock = 39;
    public static readonly RULE_recursiveType = 40;
    public static readonly RULE_setLiteral = 41;
    public static readonly RULE_listLiteral = 42;
    public static readonly RULE_mapBlock = 43;
    public static readonly RULE_mapEntry = 44;
    public static readonly RULE_collectBlock = 45;
    public static readonly RULE_generators = 46;
    public static readonly RULE_generator = 47;
    public static readonly RULE_pattern = 48;
    public static readonly RULE_matchBlock = 49;
    public static readonly RULE_matchCase = 50;
    public static readonly RULE_forallBlock = 51;
    public static readonly RULE_existsBlock = 52;
    public static readonly RULE_binders = 53;
    public static readonly RULE_binder = 54;

    public static readonly literalNames = [
        null, "'describe'", "'import'", "'module'", "'end'", "'requires'", 
        "'provides'", "'.'", "'*'", "'type'", "':'", "'='", "'('", "','", 
        "')'", "'let'", "'in'", "'if'", "'then'", "'else'", "'iff'", "'implies'", 
        "'or'", "'and'", "'not'", "'!='", "'<'", "'<='", "'>'", "'>='", 
        "'belongs'", "'to'", "'union'", "'intersection'", "'difference'", 
        "'+'", "'-'", "'++'", "'['", "']'", "'=>'", "'true'", "'false'", 
        "'null'", "'unit'", "'product'", "'record'", "'sum'", "'recursive'", 
        "'set'", "'map'", "'->'", "'collect'", "'list'", "'where'", "'yield'", 
        "'matches'", "'match'", "'case'", "'forall'", "'exists'"
    ];

    public static readonly symbolicNames = [
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, null, null, null, null, null, 
        null, null, null, null, null, null, "IDENT", "INTEGER", "STRING", 
        "LINE_COMMENT", "BLOCK_COMMENT", "WS"
    ];
    public static readonly ruleNames = [
        "program", "topLevel", "metadata", "importDecl", "moduleDecl", "moduleMember", 
        "requiresBlock", "providesBlock", "qualifiedSymbol", "wildcard", 
        "typeDecl", "parameters", "parameter", "expression", "letExpression", 
        "letValue", "ifExpression", "iffExpression", "implication", "disjunction", 
        "conjunction", "negation", "comparison", "comparisonOperator", "valueExpression", 
        "collectionExpression", "additive", "multiplicative", "unary", "postfix", 
        "postfixSuffix", "argument", "binderBody", "primary", "productBlock", 
        "recordBlock", "field", "fieldName", "name", "sumBlock", "recursiveType", 
        "setLiteral", "listLiteral", "mapBlock", "mapEntry", "collectBlock", 
        "generators", "generator", "pattern", "matchBlock", "matchCase", 
        "forallBlock", "existsBlock", "binders", "binder",
    ];

    public get grammarFileName(): string { return "Unvibe_v8.g4"; }
    public get literalNames(): (string | null)[] { return Unvibe_v8Parser.literalNames; }
    public get symbolicNames(): (string | null)[] { return Unvibe_v8Parser.symbolicNames; }
    public get ruleNames(): string[] { return Unvibe_v8Parser.ruleNames; }
    public get serializedATN(): number[] { return Unvibe_v8Parser._serializedATN; }

    protected createFailedPredicateException(predicate?: string, message?: string): antlr.FailedPredicateException {
        return new antlr.FailedPredicateException(this, predicate, message);
    }

    public constructor(input: antlr.TokenStream) {
        super(input);
        this.interpreter = new antlr.ParserATNSimulator(this, Unvibe_v8Parser._ATN, Unvibe_v8Parser.decisionsToDFA, new antlr.PredictionContextCache());
    }
    public program(): ProgramContext {
        let localContext = new ProgramContext(this.context, this.state);
        this.enterRule(localContext, 0, Unvibe_v8Parser.RULE_program);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 113;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 14) !== 0)) {
                {
                {
                this.state = 110;
                this.topLevel();
                }
                }
                this.state = 115;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 116;
            this.match(Unvibe_v8Parser.EOF);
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
        this.enterRule(localContext, 2, Unvibe_v8Parser.RULE_topLevel);
        let _la: number;
        try {
            this.state = 123;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.T__1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 118;
                this.importDecl();
                }
                break;
            case Unvibe_v8Parser.T__0:
            case Unvibe_v8Parser.T__2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 120;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 119;
                    this.metadata();
                    }
                }

                this.state = 122;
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
        this.enterRule(localContext, 4, Unvibe_v8Parser.RULE_metadata);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 125;
            this.match(Unvibe_v8Parser.T__0);
            this.state = 126;
            this.match(Unvibe_v8Parser.STRING);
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
        this.enterRule(localContext, 6, Unvibe_v8Parser.RULE_importDecl);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 128;
            this.match(Unvibe_v8Parser.T__1);
            this.state = 131;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.STRING:
                {
                this.state = 129;
                this.match(Unvibe_v8Parser.STRING);
                }
                break;
            case Unvibe_v8Parser.IDENT:
                {
                this.state = 130;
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
        this.enterRule(localContext, 8, Unvibe_v8Parser.RULE_moduleDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 133;
            this.match(Unvibe_v8Parser.T__2);
            this.state = 134;
            this.match(Unvibe_v8Parser.IDENT);
            this.state = 138;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 610) !== 0)) {
                {
                {
                this.state = 135;
                this.moduleMember();
                }
                }
                this.state = 140;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 141;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 142;
            this.match(Unvibe_v8Parser.T__2);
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
        this.enterRule(localContext, 10, Unvibe_v8Parser.RULE_moduleMember);
        let _la: number;
        try {
            this.state = 150;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.T__0:
            case Unvibe_v8Parser.T__8:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 145;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 144;
                    this.metadata();
                    }
                }

                this.state = 147;
                this.typeDecl();
                }
                break;
            case Unvibe_v8Parser.T__4:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 148;
                this.requiresBlock();
                }
                break;
            case Unvibe_v8Parser.T__5:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 149;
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
        this.enterRule(localContext, 12, Unvibe_v8Parser.RULE_requiresBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 152;
            this.match(Unvibe_v8Parser.T__4);
            this.state = 155;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 155;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 7, this.context) ) {
                case 1:
                    {
                    this.state = 153;
                    this.qualifiedSymbol();
                    }
                    break;
                case 2:
                    {
                    this.state = 154;
                    this.wildcard();
                    }
                    break;
                }
                }
                this.state = 157;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 61);
            this.state = 159;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 160;
            this.match(Unvibe_v8Parser.T__4);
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
        this.enterRule(localContext, 14, Unvibe_v8Parser.RULE_providesBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 162;
            this.match(Unvibe_v8Parser.T__5);
            this.state = 164;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 163;
                this.match(Unvibe_v8Parser.IDENT);
                }
                }
                this.state = 166;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 61);
            this.state = 168;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 169;
            this.match(Unvibe_v8Parser.T__5);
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
        this.enterRule(localContext, 16, Unvibe_v8Parser.RULE_qualifiedSymbol);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 171;
            this.match(Unvibe_v8Parser.IDENT);
            this.state = 172;
            this.match(Unvibe_v8Parser.T__6);
            this.state = 173;
            this.match(Unvibe_v8Parser.IDENT);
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
        this.enterRule(localContext, 18, Unvibe_v8Parser.RULE_wildcard);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 175;
            this.match(Unvibe_v8Parser.IDENT);
            this.state = 176;
            this.match(Unvibe_v8Parser.T__6);
            this.state = 177;
            this.match(Unvibe_v8Parser.T__7);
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
        this.enterRule(localContext, 20, Unvibe_v8Parser.RULE_typeDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 179;
            this.match(Unvibe_v8Parser.T__8);
            this.state = 180;
            this.match(Unvibe_v8Parser.IDENT);
            this.state = 182;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 12) {
                {
                this.state = 181;
                this.parameters();
                }
            }

            this.state = 186;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10) {
                {
                this.state = 184;
                this.match(Unvibe_v8Parser.T__9);
                this.state = 185;
                this.valueExpression();
                }
            }

            this.state = 188;
            this.match(Unvibe_v8Parser.T__10);
            this.state = 189;
            this.expression();
            this.state = 190;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 191;
            this.match(Unvibe_v8Parser.T__8);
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
        this.enterRule(localContext, 22, Unvibe_v8Parser.RULE_parameters);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 193;
            this.match(Unvibe_v8Parser.T__11);
            this.state = 202;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 61) {
                {
                this.state = 194;
                this.parameter();
                this.state = 199;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 13) {
                    {
                    {
                    this.state = 195;
                    this.match(Unvibe_v8Parser.T__12);
                    this.state = 196;
                    this.parameter();
                    }
                    }
                    this.state = 201;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 204;
            this.match(Unvibe_v8Parser.T__13);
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
        this.enterRule(localContext, 24, Unvibe_v8Parser.RULE_parameter);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 206;
            this.match(Unvibe_v8Parser.IDENT);
            this.state = 207;
            this.match(Unvibe_v8Parser.T__9);
            this.state = 208;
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
        this.enterRule(localContext, 26, Unvibe_v8Parser.RULE_expression);
        try {
            this.state = 213;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.T__14:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 210;
                this.letExpression();
                }
                break;
            case Unvibe_v8Parser.T__16:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 211;
                this.ifExpression();
                }
                break;
            case Unvibe_v8Parser.T__11:
            case Unvibe_v8Parser.T__23:
            case Unvibe_v8Parser.T__35:
            case Unvibe_v8Parser.T__37:
            case Unvibe_v8Parser.T__40:
            case Unvibe_v8Parser.T__41:
            case Unvibe_v8Parser.T__42:
            case Unvibe_v8Parser.T__43:
            case Unvibe_v8Parser.T__44:
            case Unvibe_v8Parser.T__45:
            case Unvibe_v8Parser.T__46:
            case Unvibe_v8Parser.T__47:
            case Unvibe_v8Parser.T__48:
            case Unvibe_v8Parser.T__49:
            case Unvibe_v8Parser.T__51:
            case Unvibe_v8Parser.T__56:
            case Unvibe_v8Parser.T__58:
            case Unvibe_v8Parser.T__59:
            case Unvibe_v8Parser.IDENT:
            case Unvibe_v8Parser.INTEGER:
            case Unvibe_v8Parser.STRING:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 212;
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
        this.enterRule(localContext, 28, Unvibe_v8Parser.RULE_letExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 215;
            this.match(Unvibe_v8Parser.T__14);
            this.state = 216;
            this.name();
            this.state = 217;
            this.match(Unvibe_v8Parser.T__10);
            this.state = 218;
            this.letValue();
            this.state = 219;
            this.match(Unvibe_v8Parser.T__15);
            this.state = 220;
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
        this.enterRule(localContext, 30, Unvibe_v8Parser.RULE_letValue);
        try {
            this.state = 230;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.T__11:
            case Unvibe_v8Parser.T__35:
            case Unvibe_v8Parser.T__37:
            case Unvibe_v8Parser.T__40:
            case Unvibe_v8Parser.T__41:
            case Unvibe_v8Parser.T__42:
            case Unvibe_v8Parser.T__43:
            case Unvibe_v8Parser.T__44:
            case Unvibe_v8Parser.T__45:
            case Unvibe_v8Parser.T__46:
            case Unvibe_v8Parser.T__47:
            case Unvibe_v8Parser.T__48:
            case Unvibe_v8Parser.T__49:
            case Unvibe_v8Parser.T__51:
            case Unvibe_v8Parser.T__56:
            case Unvibe_v8Parser.T__58:
            case Unvibe_v8Parser.T__59:
            case Unvibe_v8Parser.IDENT:
            case Unvibe_v8Parser.INTEGER:
            case Unvibe_v8Parser.STRING:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 222;
                this.valueExpression();
                }
                break;
            case Unvibe_v8Parser.T__16:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 223;
                this.match(Unvibe_v8Parser.T__16);
                this.state = 224;
                this.expression();
                this.state = 225;
                this.match(Unvibe_v8Parser.T__17);
                this.state = 226;
                this.letValue();
                this.state = 227;
                this.match(Unvibe_v8Parser.T__18);
                this.state = 228;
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
        this.enterRule(localContext, 32, Unvibe_v8Parser.RULE_ifExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 232;
            this.match(Unvibe_v8Parser.T__16);
            this.state = 233;
            this.expression();
            this.state = 234;
            this.match(Unvibe_v8Parser.T__17);
            this.state = 235;
            this.expression();
            this.state = 236;
            this.match(Unvibe_v8Parser.T__18);
            this.state = 237;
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
        this.enterRule(localContext, 34, Unvibe_v8Parser.RULE_iffExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 239;
            this.implication();
            this.state = 242;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 16, this.context) ) {
            case 1:
                {
                this.state = 240;
                this.match(Unvibe_v8Parser.T__19);
                this.state = 241;
                this.implication();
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
    public implication(): ImplicationContext {
        let localContext = new ImplicationContext(this.context, this.state);
        this.enterRule(localContext, 36, Unvibe_v8Parser.RULE_implication);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 244;
            this.disjunction();
            this.state = 251;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 21) {
                {
                this.state = 245;
                this.match(Unvibe_v8Parser.T__20);
                this.state = 249;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case Unvibe_v8Parser.T__14:
                    {
                    this.state = 246;
                    this.letExpression();
                    }
                    break;
                case Unvibe_v8Parser.T__16:
                    {
                    this.state = 247;
                    this.ifExpression();
                    }
                    break;
                case Unvibe_v8Parser.T__11:
                case Unvibe_v8Parser.T__23:
                case Unvibe_v8Parser.T__35:
                case Unvibe_v8Parser.T__37:
                case Unvibe_v8Parser.T__40:
                case Unvibe_v8Parser.T__41:
                case Unvibe_v8Parser.T__42:
                case Unvibe_v8Parser.T__43:
                case Unvibe_v8Parser.T__44:
                case Unvibe_v8Parser.T__45:
                case Unvibe_v8Parser.T__46:
                case Unvibe_v8Parser.T__47:
                case Unvibe_v8Parser.T__48:
                case Unvibe_v8Parser.T__49:
                case Unvibe_v8Parser.T__51:
                case Unvibe_v8Parser.T__56:
                case Unvibe_v8Parser.T__58:
                case Unvibe_v8Parser.T__59:
                case Unvibe_v8Parser.IDENT:
                case Unvibe_v8Parser.INTEGER:
                case Unvibe_v8Parser.STRING:
                    {
                    this.state = 248;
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
        this.enterRule(localContext, 38, Unvibe_v8Parser.RULE_disjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 253;
            this.conjunction();
            this.state = 258;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 22) {
                {
                {
                this.state = 254;
                this.match(Unvibe_v8Parser.T__21);
                this.state = 255;
                this.conjunction();
                }
                }
                this.state = 260;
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
        this.enterRule(localContext, 40, Unvibe_v8Parser.RULE_conjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 261;
            this.negation();
            this.state = 266;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 23) {
                {
                {
                this.state = 262;
                this.match(Unvibe_v8Parser.T__22);
                this.state = 263;
                this.negation();
                }
                }
                this.state = 268;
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
        this.enterRule(localContext, 42, Unvibe_v8Parser.RULE_negation);
        try {
            this.state = 272;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.T__23:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 269;
                this.match(Unvibe_v8Parser.T__23);
                this.state = 270;
                this.negation();
                }
                break;
            case Unvibe_v8Parser.T__11:
            case Unvibe_v8Parser.T__35:
            case Unvibe_v8Parser.T__37:
            case Unvibe_v8Parser.T__40:
            case Unvibe_v8Parser.T__41:
            case Unvibe_v8Parser.T__42:
            case Unvibe_v8Parser.T__43:
            case Unvibe_v8Parser.T__44:
            case Unvibe_v8Parser.T__45:
            case Unvibe_v8Parser.T__46:
            case Unvibe_v8Parser.T__47:
            case Unvibe_v8Parser.T__48:
            case Unvibe_v8Parser.T__49:
            case Unvibe_v8Parser.T__51:
            case Unvibe_v8Parser.T__56:
            case Unvibe_v8Parser.T__58:
            case Unvibe_v8Parser.T__59:
            case Unvibe_v8Parser.IDENT:
            case Unvibe_v8Parser.INTEGER:
            case Unvibe_v8Parser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 271;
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
        this.enterRule(localContext, 44, Unvibe_v8Parser.RULE_comparison);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 274;
            this.valueExpression();
            this.state = 278;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 2130774016) !== 0)) {
                {
                this.state = 275;
                this.comparisonOperator();
                this.state = 276;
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
        this.enterRule(localContext, 46, Unvibe_v8Parser.RULE_comparisonOperator);
        try {
            this.state = 294;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 23, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 280;
                this.match(Unvibe_v8Parser.T__10);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 281;
                this.match(Unvibe_v8Parser.T__24);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 282;
                this.match(Unvibe_v8Parser.T__25);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 283;
                this.match(Unvibe_v8Parser.T__26);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 284;
                this.match(Unvibe_v8Parser.T__27);
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 285;
                this.match(Unvibe_v8Parser.T__28);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 286;
                this.match(Unvibe_v8Parser.T__15);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 287;
                this.match(Unvibe_v8Parser.T__23);
                this.state = 288;
                this.match(Unvibe_v8Parser.T__15);
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 289;
                this.match(Unvibe_v8Parser.T__29);
                this.state = 290;
                this.match(Unvibe_v8Parser.T__30);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 291;
                this.match(Unvibe_v8Parser.T__23);
                this.state = 292;
                this.match(Unvibe_v8Parser.T__29);
                this.state = 293;
                this.match(Unvibe_v8Parser.T__30);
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
        this.enterRule(localContext, 48, Unvibe_v8Parser.RULE_valueExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 296;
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
        this.enterRule(localContext, 50, Unvibe_v8Parser.RULE_collectionExpression);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 298;
            this.additive();
            this.state = 303;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 24, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 299;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 32)) & ~0x1F) === 0 && ((1 << (_la - 32)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 300;
                    this.additive();
                    }
                    }
                }
                this.state = 305;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 24, this.context);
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
        this.enterRule(localContext, 52, Unvibe_v8Parser.RULE_additive);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 306;
            this.multiplicative();
            this.state = 311;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 25, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 307;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 35)) & ~0x1F) === 0 && ((1 << (_la - 35)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 308;
                    this.multiplicative();
                    }
                    }
                }
                this.state = 313;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 25, this.context);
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
        this.enterRule(localContext, 54, Unvibe_v8Parser.RULE_multiplicative);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 314;
            this.unary();
            this.state = 319;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 26, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 315;
                    this.match(Unvibe_v8Parser.T__7);
                    this.state = 316;
                    this.unary();
                    }
                    }
                }
                this.state = 321;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 26, this.context);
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
        this.enterRule(localContext, 56, Unvibe_v8Parser.RULE_unary);
        try {
            this.state = 325;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.T__35:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 322;
                this.match(Unvibe_v8Parser.T__35);
                this.state = 323;
                this.unary();
                }
                break;
            case Unvibe_v8Parser.T__11:
            case Unvibe_v8Parser.T__37:
            case Unvibe_v8Parser.T__40:
            case Unvibe_v8Parser.T__41:
            case Unvibe_v8Parser.T__42:
            case Unvibe_v8Parser.T__43:
            case Unvibe_v8Parser.T__44:
            case Unvibe_v8Parser.T__45:
            case Unvibe_v8Parser.T__46:
            case Unvibe_v8Parser.T__47:
            case Unvibe_v8Parser.T__48:
            case Unvibe_v8Parser.T__49:
            case Unvibe_v8Parser.T__51:
            case Unvibe_v8Parser.T__56:
            case Unvibe_v8Parser.T__58:
            case Unvibe_v8Parser.T__59:
            case Unvibe_v8Parser.IDENT:
            case Unvibe_v8Parser.INTEGER:
            case Unvibe_v8Parser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 324;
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
        this.enterRule(localContext, 58, Unvibe_v8Parser.RULE_postfix);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 327;
            this.primary();
            this.state = 331;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 28, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 328;
                    this.postfixSuffix();
                    }
                    }
                }
                this.state = 333;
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
    public postfixSuffix(): PostfixSuffixContext {
        let localContext = new PostfixSuffixContext(this.context, this.state);
        this.enterRule(localContext, 60, Unvibe_v8Parser.RULE_postfixSuffix);
        let _la: number;
        try {
            this.state = 352;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.T__11:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 334;
                this.match(Unvibe_v8Parser.T__11);
                this.state = 343;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 16945152) !== 0) || ((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 262242277) !== 0)) {
                    {
                    this.state = 335;
                    this.argument();
                    this.state = 340;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 13) {
                        {
                        {
                        this.state = 336;
                        this.match(Unvibe_v8Parser.T__12);
                        this.state = 337;
                        this.argument();
                        }
                        }
                        this.state = 342;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 345;
                this.match(Unvibe_v8Parser.T__13);
                }
                break;
            case Unvibe_v8Parser.T__6:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 346;
                this.match(Unvibe_v8Parser.T__6);
                this.state = 347;
                this.fieldName();
                }
                break;
            case Unvibe_v8Parser.T__37:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 348;
                this.match(Unvibe_v8Parser.T__37);
                this.state = 349;
                this.expression();
                this.state = 350;
                this.match(Unvibe_v8Parser.T__38);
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
        this.enterRule(localContext, 62, Unvibe_v8Parser.RULE_argument);
        try {
            this.state = 356;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 32, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 354;
                this.binderBody();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 355;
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
        this.enterRule(localContext, 64, Unvibe_v8Parser.RULE_binderBody);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 368;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.IDENT:
                {
                this.state = 358;
                this.match(Unvibe_v8Parser.IDENT);
                }
                break;
            case Unvibe_v8Parser.T__11:
                {
                this.state = 359;
                this.match(Unvibe_v8Parser.T__11);
                this.state = 360;
                this.match(Unvibe_v8Parser.IDENT);
                this.state = 363;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 361;
                    this.match(Unvibe_v8Parser.T__12);
                    this.state = 362;
                    this.match(Unvibe_v8Parser.IDENT);
                    }
                    }
                    this.state = 365;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 13);
                this.state = 367;
                this.match(Unvibe_v8Parser.T__13);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 370;
            this.match(Unvibe_v8Parser.T__39);
            this.state = 371;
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
        this.enterRule(localContext, 66, Unvibe_v8Parser.RULE_primary);
        try {
            this.state = 395;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 373;
                this.name();
                }
                break;
            case Unvibe_v8Parser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 374;
                this.match(Unvibe_v8Parser.STRING);
                }
                break;
            case Unvibe_v8Parser.INTEGER:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 375;
                this.match(Unvibe_v8Parser.INTEGER);
                }
                break;
            case Unvibe_v8Parser.T__40:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 376;
                this.match(Unvibe_v8Parser.T__40);
                }
                break;
            case Unvibe_v8Parser.T__41:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 377;
                this.match(Unvibe_v8Parser.T__41);
                }
                break;
            case Unvibe_v8Parser.T__42:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 378;
                this.match(Unvibe_v8Parser.T__42);
                }
                break;
            case Unvibe_v8Parser.T__43:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 379;
                this.match(Unvibe_v8Parser.T__43);
                }
                break;
            case Unvibe_v8Parser.T__11:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 380;
                this.match(Unvibe_v8Parser.T__11);
                this.state = 381;
                this.expression();
                this.state = 382;
                this.match(Unvibe_v8Parser.T__13);
                }
                break;
            case Unvibe_v8Parser.T__44:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 384;
                this.productBlock();
                }
                break;
            case Unvibe_v8Parser.T__45:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 385;
                this.recordBlock();
                }
                break;
            case Unvibe_v8Parser.T__46:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 386;
                this.sumBlock();
                }
                break;
            case Unvibe_v8Parser.T__47:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 387;
                this.recursiveType();
                }
                break;
            case Unvibe_v8Parser.T__48:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 388;
                this.setLiteral();
                }
                break;
            case Unvibe_v8Parser.T__37:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 389;
                this.listLiteral();
                }
                break;
            case Unvibe_v8Parser.T__49:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 390;
                this.mapBlock();
                }
                break;
            case Unvibe_v8Parser.T__51:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 391;
                this.collectBlock();
                }
                break;
            case Unvibe_v8Parser.T__56:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 392;
                this.matchBlock();
                }
                break;
            case Unvibe_v8Parser.T__58:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 393;
                this.forallBlock();
                }
                break;
            case Unvibe_v8Parser.T__59:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 394;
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
        this.enterRule(localContext, 68, Unvibe_v8Parser.RULE_productBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 397;
            this.match(Unvibe_v8Parser.T__44);
            this.state = 406;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 44)) & ~0x1F) === 0 && ((1 << (_la - 44)) & 655361) !== 0)) {
                {
                this.state = 398;
                this.field();
                this.state = 403;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 13) {
                    {
                    {
                    this.state = 399;
                    this.match(Unvibe_v8Parser.T__12);
                    this.state = 400;
                    this.field();
                    }
                    }
                    this.state = 405;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 408;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 409;
            this.match(Unvibe_v8Parser.T__44);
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
    public recordBlock(): RecordBlockContext {
        let localContext = new RecordBlockContext(this.context, this.state);
        this.enterRule(localContext, 70, Unvibe_v8Parser.RULE_recordBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 411;
            this.match(Unvibe_v8Parser.T__45);
            this.state = 420;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 44)) & ~0x1F) === 0 && ((1 << (_la - 44)) & 655361) !== 0)) {
                {
                this.state = 412;
                this.field();
                this.state = 417;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 13) {
                    {
                    {
                    this.state = 413;
                    this.match(Unvibe_v8Parser.T__12);
                    this.state = 414;
                    this.field();
                    }
                    }
                    this.state = 419;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 422;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 423;
            this.match(Unvibe_v8Parser.T__45);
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
        this.enterRule(localContext, 72, Unvibe_v8Parser.RULE_field);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 425;
            this.fieldName();
            this.state = 426;
            this.match(Unvibe_v8Parser.T__9);
            this.state = 427;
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
        this.enterRule(localContext, 74, Unvibe_v8Parser.RULE_fieldName);
        try {
            this.state = 432;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 429;
                this.name();
                }
                break;
            case Unvibe_v8Parser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 430;
                this.match(Unvibe_v8Parser.STRING);
                }
                break;
            case Unvibe_v8Parser.T__43:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 431;
                this.match(Unvibe_v8Parser.T__43);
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
    public name(): NameContext {
        let localContext = new NameContext(this.context, this.state);
        this.enterRule(localContext, 76, Unvibe_v8Parser.RULE_name);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 434;
            this.match(Unvibe_v8Parser.IDENT);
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
        this.enterRule(localContext, 78, Unvibe_v8Parser.RULE_sumBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 436;
            this.match(Unvibe_v8Parser.T__46);
            this.state = 437;
            this.field();
            this.state = 442;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 13) {
                {
                {
                this.state = 438;
                this.match(Unvibe_v8Parser.T__12);
                this.state = 439;
                this.field();
                }
                }
                this.state = 444;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 445;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 446;
            this.match(Unvibe_v8Parser.T__46);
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
        this.enterRule(localContext, 80, Unvibe_v8Parser.RULE_recursiveType);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 448;
            this.match(Unvibe_v8Parser.T__47);
            this.state = 449;
            this.match(Unvibe_v8Parser.IDENT);
            this.state = 450;
            this.match(Unvibe_v8Parser.T__6);
            this.state = 451;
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
        this.enterRule(localContext, 82, Unvibe_v8Parser.RULE_setLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 453;
            this.match(Unvibe_v8Parser.T__48);
            this.state = 454;
            this.match(Unvibe_v8Parser.T__37);
            this.state = 463;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 16945152) !== 0) || ((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 262242277) !== 0)) {
                {
                this.state = 455;
                this.expression();
                this.state = 460;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 13) {
                    {
                    {
                    this.state = 456;
                    this.match(Unvibe_v8Parser.T__12);
                    this.state = 457;
                    this.expression();
                    }
                    }
                    this.state = 462;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 465;
            this.match(Unvibe_v8Parser.T__38);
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
        this.enterRule(localContext, 84, Unvibe_v8Parser.RULE_listLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 467;
            this.match(Unvibe_v8Parser.T__37);
            this.state = 476;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 16945152) !== 0) || ((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 262242277) !== 0)) {
                {
                this.state = 468;
                this.expression();
                this.state = 473;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 13) {
                    {
                    {
                    this.state = 469;
                    this.match(Unvibe_v8Parser.T__12);
                    this.state = 470;
                    this.expression();
                    }
                    }
                    this.state = 475;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 478;
            this.match(Unvibe_v8Parser.T__38);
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
        this.enterRule(localContext, 86, Unvibe_v8Parser.RULE_mapBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 480;
            this.match(Unvibe_v8Parser.T__49);
            this.state = 489;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 16945152) !== 0) || ((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 262242277) !== 0)) {
                {
                this.state = 481;
                this.mapEntry();
                this.state = 486;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 13) {
                    {
                    {
                    this.state = 482;
                    this.match(Unvibe_v8Parser.T__12);
                    this.state = 483;
                    this.mapEntry();
                    }
                    }
                    this.state = 488;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 491;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 492;
            this.match(Unvibe_v8Parser.T__49);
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
        this.enterRule(localContext, 88, Unvibe_v8Parser.RULE_mapEntry);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 494;
            this.expression();
            this.state = 495;
            this.match(Unvibe_v8Parser.T__50);
            this.state = 496;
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
        this.enterRule(localContext, 90, Unvibe_v8Parser.RULE_collectBlock);
        let _la: number;
        try {
            this.state = 524;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 50, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 498;
                this.match(Unvibe_v8Parser.T__51);
                this.state = 499;
                _la = this.tokenStream.LA(1);
                if(!(_la === 49 || _la === 53)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 500;
                this.generators();
                this.state = 503;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 54) {
                    {
                    this.state = 501;
                    this.match(Unvibe_v8Parser.T__53);
                    this.state = 502;
                    this.expression();
                    }
                }

                this.state = 505;
                this.match(Unvibe_v8Parser.T__54);
                this.state = 506;
                this.expression();
                this.state = 507;
                this.match(Unvibe_v8Parser.T__3);
                this.state = 508;
                this.match(Unvibe_v8Parser.T__51);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 510;
                this.match(Unvibe_v8Parser.T__51);
                this.state = 511;
                this.match(Unvibe_v8Parser.T__49);
                this.state = 512;
                this.generators();
                this.state = 515;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 54) {
                    {
                    this.state = 513;
                    this.match(Unvibe_v8Parser.T__53);
                    this.state = 514;
                    this.expression();
                    }
                }

                this.state = 517;
                this.match(Unvibe_v8Parser.T__54);
                this.state = 518;
                this.expression();
                this.state = 519;
                this.match(Unvibe_v8Parser.T__50);
                this.state = 520;
                this.expression();
                this.state = 521;
                this.match(Unvibe_v8Parser.T__3);
                this.state = 522;
                this.match(Unvibe_v8Parser.T__51);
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
        this.enterRule(localContext, 92, Unvibe_v8Parser.RULE_generators);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 526;
            this.generator();
            this.state = 531;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 13) {
                {
                {
                this.state = 527;
                this.match(Unvibe_v8Parser.T__12);
                this.state = 528;
                this.generator();
                }
                }
                this.state = 533;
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
        this.enterRule(localContext, 94, Unvibe_v8Parser.RULE_generator);
        try {
            this.state = 541;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 52, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 534;
                this.match(Unvibe_v8Parser.IDENT);
                this.state = 535;
                this.match(Unvibe_v8Parser.T__15);
                this.state = 536;
                this.valueExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 537;
                this.pattern();
                this.state = 538;
                this.match(Unvibe_v8Parser.T__55);
                this.state = 539;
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
        this.enterRule(localContext, 96, Unvibe_v8Parser.RULE_pattern);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 543;
            _la = this.tokenStream.LA(1);
            if(!(_la === 61 || _la === 63)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 547;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 12) {
                {
                this.state = 544;
                this.match(Unvibe_v8Parser.T__11);
                this.state = 545;
                this.match(Unvibe_v8Parser.IDENT);
                this.state = 546;
                this.match(Unvibe_v8Parser.T__13);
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
        this.enterRule(localContext, 98, Unvibe_v8Parser.RULE_matchBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 549;
            this.match(Unvibe_v8Parser.T__56);
            this.state = 550;
            this.valueExpression();
            this.state = 552;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 551;
                this.matchCase();
                }
                }
                this.state = 554;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 58);
            this.state = 556;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 557;
            this.match(Unvibe_v8Parser.T__56);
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
        this.enterRule(localContext, 100, Unvibe_v8Parser.RULE_matchCase);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 559;
            this.match(Unvibe_v8Parser.T__57);
            this.state = 560;
            this.pattern();
            this.state = 561;
            this.match(Unvibe_v8Parser.T__17);
            this.state = 562;
            this.expression();
            this.state = 563;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 564;
            this.match(Unvibe_v8Parser.T__57);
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
        this.enterRule(localContext, 102, Unvibe_v8Parser.RULE_forallBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 566;
            this.match(Unvibe_v8Parser.T__58);
            this.state = 567;
            this.binders();
            this.state = 568;
            this.match(Unvibe_v8Parser.T__53);
            this.state = 569;
            this.expression();
            this.state = 570;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 571;
            this.match(Unvibe_v8Parser.T__58);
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
        this.enterRule(localContext, 104, Unvibe_v8Parser.RULE_existsBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 573;
            this.match(Unvibe_v8Parser.T__59);
            this.state = 574;
            this.binders();
            this.state = 575;
            this.match(Unvibe_v8Parser.T__53);
            this.state = 576;
            this.expression();
            this.state = 577;
            this.match(Unvibe_v8Parser.T__3);
            this.state = 578;
            this.match(Unvibe_v8Parser.T__59);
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
        this.enterRule(localContext, 106, Unvibe_v8Parser.RULE_binders);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 580;
            this.binder();
            this.state = 585;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 13) {
                {
                {
                this.state = 581;
                this.match(Unvibe_v8Parser.T__12);
                this.state = 582;
                this.binder();
                }
                }
                this.state = 587;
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
        this.enterRule(localContext, 108, Unvibe_v8Parser.RULE_binder);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 588;
            this.match(Unvibe_v8Parser.IDENT);
            this.state = 593;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case Unvibe_v8Parser.T__9:
                {
                this.state = 589;
                this.match(Unvibe_v8Parser.T__9);
                this.state = 590;
                this.valueExpression();
                }
                break;
            case Unvibe_v8Parser.T__15:
                {
                this.state = 591;
                this.match(Unvibe_v8Parser.T__15);
                this.state = 592;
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
        4,1,66,596,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,7,
        6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,2,12,7,12,2,13,7,13,
        2,14,7,14,2,15,7,15,2,16,7,16,2,17,7,17,2,18,7,18,2,19,7,19,2,20,
        7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,24,2,25,7,25,2,26,7,26,
        2,27,7,27,2,28,7,28,2,29,7,29,2,30,7,30,2,31,7,31,2,32,7,32,2,33,
        7,33,2,34,7,34,2,35,7,35,2,36,7,36,2,37,7,37,2,38,7,38,2,39,7,39,
        2,40,7,40,2,41,7,41,2,42,7,42,2,43,7,43,2,44,7,44,2,45,7,45,2,46,
        7,46,2,47,7,47,2,48,7,48,2,49,7,49,2,50,7,50,2,51,7,51,2,52,7,52,
        2,53,7,53,2,54,7,54,1,0,5,0,112,8,0,10,0,12,0,115,9,0,1,0,1,0,1,
        1,1,1,3,1,121,8,1,1,1,3,1,124,8,1,1,2,1,2,1,2,1,3,1,3,1,3,3,3,132,
        8,3,1,4,1,4,1,4,5,4,137,8,4,10,4,12,4,140,9,4,1,4,1,4,1,4,1,5,3,
        5,146,8,5,1,5,1,5,1,5,3,5,151,8,5,1,6,1,6,1,6,4,6,156,8,6,11,6,12,
        6,157,1,6,1,6,1,6,1,7,1,7,4,7,165,8,7,11,7,12,7,166,1,7,1,7,1,7,
        1,8,1,8,1,8,1,8,1,9,1,9,1,9,1,9,1,10,1,10,1,10,3,10,183,8,10,1,10,
        1,10,3,10,187,8,10,1,10,1,10,1,10,1,10,1,10,1,11,1,11,1,11,1,11,
        5,11,198,8,11,10,11,12,11,201,9,11,3,11,203,8,11,1,11,1,11,1,12,
        1,12,1,12,1,12,1,13,1,13,1,13,3,13,214,8,13,1,14,1,14,1,14,1,14,
        1,14,1,14,1,14,1,15,1,15,1,15,1,15,1,15,1,15,1,15,1,15,3,15,231,
        8,15,1,16,1,16,1,16,1,16,1,16,1,16,1,16,1,17,1,17,1,17,3,17,243,
        8,17,1,18,1,18,1,18,1,18,1,18,3,18,250,8,18,3,18,252,8,18,1,19,1,
        19,1,19,5,19,257,8,19,10,19,12,19,260,9,19,1,20,1,20,1,20,5,20,265,
        8,20,10,20,12,20,268,9,20,1,21,1,21,1,21,3,21,273,8,21,1,22,1,22,
        1,22,1,22,3,22,279,8,22,1,23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,
        1,23,1,23,1,23,1,23,1,23,1,23,3,23,295,8,23,1,24,1,24,1,25,1,25,
        1,25,5,25,302,8,25,10,25,12,25,305,9,25,1,26,1,26,1,26,5,26,310,
        8,26,10,26,12,26,313,9,26,1,27,1,27,1,27,5,27,318,8,27,10,27,12,
        27,321,9,27,1,28,1,28,1,28,3,28,326,8,28,1,29,1,29,5,29,330,8,29,
        10,29,12,29,333,9,29,1,30,1,30,1,30,1,30,5,30,339,8,30,10,30,12,
        30,342,9,30,3,30,344,8,30,1,30,1,30,1,30,1,30,1,30,1,30,1,30,3,30,
        353,8,30,1,31,1,31,3,31,357,8,31,1,32,1,32,1,32,1,32,1,32,4,32,364,
        8,32,11,32,12,32,365,1,32,3,32,369,8,32,1,32,1,32,1,32,1,33,1,33,
        1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,
        1,33,1,33,1,33,1,33,1,33,1,33,1,33,3,33,396,8,33,1,34,1,34,1,34,
        1,34,5,34,402,8,34,10,34,12,34,405,9,34,3,34,407,8,34,1,34,1,34,
        1,34,1,35,1,35,1,35,1,35,5,35,416,8,35,10,35,12,35,419,9,35,3,35,
        421,8,35,1,35,1,35,1,35,1,36,1,36,1,36,1,36,1,37,1,37,1,37,3,37,
        433,8,37,1,38,1,38,1,39,1,39,1,39,1,39,5,39,441,8,39,10,39,12,39,
        444,9,39,1,39,1,39,1,39,1,40,1,40,1,40,1,40,1,40,1,41,1,41,1,41,
        1,41,1,41,5,41,459,8,41,10,41,12,41,462,9,41,3,41,464,8,41,1,41,
        1,41,1,42,1,42,1,42,1,42,5,42,472,8,42,10,42,12,42,475,9,42,3,42,
        477,8,42,1,42,1,42,1,43,1,43,1,43,1,43,5,43,485,8,43,10,43,12,43,
        488,9,43,3,43,490,8,43,1,43,1,43,1,43,1,44,1,44,1,44,1,44,1,45,1,
        45,1,45,1,45,1,45,3,45,504,8,45,1,45,1,45,1,45,1,45,1,45,1,45,1,
        45,1,45,1,45,1,45,3,45,516,8,45,1,45,1,45,1,45,1,45,1,45,1,45,1,
        45,3,45,525,8,45,1,46,1,46,1,46,5,46,530,8,46,10,46,12,46,533,9,
        46,1,47,1,47,1,47,1,47,1,47,1,47,1,47,3,47,542,8,47,1,48,1,48,1,
        48,1,48,3,48,548,8,48,1,49,1,49,1,49,4,49,553,8,49,11,49,12,49,554,
        1,49,1,49,1,49,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,51,1,51,1,51,
        1,51,1,51,1,51,1,51,1,52,1,52,1,52,1,52,1,52,1,52,1,52,1,53,1,53,
        1,53,5,53,584,8,53,10,53,12,53,587,9,53,1,54,1,54,1,54,1,54,1,54,
        3,54,594,8,54,1,54,0,0,55,0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,
        30,32,34,36,38,40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,
        74,76,78,80,82,84,86,88,90,92,94,96,98,100,102,104,106,108,0,4,1,
        0,32,34,1,0,35,37,2,0,49,49,53,53,2,0,61,61,63,63,627,0,113,1,0,
        0,0,2,123,1,0,0,0,4,125,1,0,0,0,6,128,1,0,0,0,8,133,1,0,0,0,10,150,
        1,0,0,0,12,152,1,0,0,0,14,162,1,0,0,0,16,171,1,0,0,0,18,175,1,0,
        0,0,20,179,1,0,0,0,22,193,1,0,0,0,24,206,1,0,0,0,26,213,1,0,0,0,
        28,215,1,0,0,0,30,230,1,0,0,0,32,232,1,0,0,0,34,239,1,0,0,0,36,244,
        1,0,0,0,38,253,1,0,0,0,40,261,1,0,0,0,42,272,1,0,0,0,44,274,1,0,
        0,0,46,294,1,0,0,0,48,296,1,0,0,0,50,298,1,0,0,0,52,306,1,0,0,0,
        54,314,1,0,0,0,56,325,1,0,0,0,58,327,1,0,0,0,60,352,1,0,0,0,62,356,
        1,0,0,0,64,368,1,0,0,0,66,395,1,0,0,0,68,397,1,0,0,0,70,411,1,0,
        0,0,72,425,1,0,0,0,74,432,1,0,0,0,76,434,1,0,0,0,78,436,1,0,0,0,
        80,448,1,0,0,0,82,453,1,0,0,0,84,467,1,0,0,0,86,480,1,0,0,0,88,494,
        1,0,0,0,90,524,1,0,0,0,92,526,1,0,0,0,94,541,1,0,0,0,96,543,1,0,
        0,0,98,549,1,0,0,0,100,559,1,0,0,0,102,566,1,0,0,0,104,573,1,0,0,
        0,106,580,1,0,0,0,108,588,1,0,0,0,110,112,3,2,1,0,111,110,1,0,0,
        0,112,115,1,0,0,0,113,111,1,0,0,0,113,114,1,0,0,0,114,116,1,0,0,
        0,115,113,1,0,0,0,116,117,5,0,0,1,117,1,1,0,0,0,118,124,3,6,3,0,
        119,121,3,4,2,0,120,119,1,0,0,0,120,121,1,0,0,0,121,122,1,0,0,0,
        122,124,3,8,4,0,123,118,1,0,0,0,123,120,1,0,0,0,124,3,1,0,0,0,125,
        126,5,1,0,0,126,127,5,63,0,0,127,5,1,0,0,0,128,131,5,2,0,0,129,132,
        5,63,0,0,130,132,3,18,9,0,131,129,1,0,0,0,131,130,1,0,0,0,132,7,
        1,0,0,0,133,134,5,3,0,0,134,138,5,61,0,0,135,137,3,10,5,0,136,135,
        1,0,0,0,137,140,1,0,0,0,138,136,1,0,0,0,138,139,1,0,0,0,139,141,
        1,0,0,0,140,138,1,0,0,0,141,142,5,4,0,0,142,143,5,3,0,0,143,9,1,
        0,0,0,144,146,3,4,2,0,145,144,1,0,0,0,145,146,1,0,0,0,146,147,1,
        0,0,0,147,151,3,20,10,0,148,151,3,12,6,0,149,151,3,14,7,0,150,145,
        1,0,0,0,150,148,1,0,0,0,150,149,1,0,0,0,151,11,1,0,0,0,152,155,5,
        5,0,0,153,156,3,16,8,0,154,156,3,18,9,0,155,153,1,0,0,0,155,154,
        1,0,0,0,156,157,1,0,0,0,157,155,1,0,0,0,157,158,1,0,0,0,158,159,
        1,0,0,0,159,160,5,4,0,0,160,161,5,5,0,0,161,13,1,0,0,0,162,164,5,
        6,0,0,163,165,5,61,0,0,164,163,1,0,0,0,165,166,1,0,0,0,166,164,1,
        0,0,0,166,167,1,0,0,0,167,168,1,0,0,0,168,169,5,4,0,0,169,170,5,
        6,0,0,170,15,1,0,0,0,171,172,5,61,0,0,172,173,5,7,0,0,173,174,5,
        61,0,0,174,17,1,0,0,0,175,176,5,61,0,0,176,177,5,7,0,0,177,178,5,
        8,0,0,178,19,1,0,0,0,179,180,5,9,0,0,180,182,5,61,0,0,181,183,3,
        22,11,0,182,181,1,0,0,0,182,183,1,0,0,0,183,186,1,0,0,0,184,185,
        5,10,0,0,185,187,3,48,24,0,186,184,1,0,0,0,186,187,1,0,0,0,187,188,
        1,0,0,0,188,189,5,11,0,0,189,190,3,26,13,0,190,191,5,4,0,0,191,192,
        5,9,0,0,192,21,1,0,0,0,193,202,5,12,0,0,194,199,3,24,12,0,195,196,
        5,13,0,0,196,198,3,24,12,0,197,195,1,0,0,0,198,201,1,0,0,0,199,197,
        1,0,0,0,199,200,1,0,0,0,200,203,1,0,0,0,201,199,1,0,0,0,202,194,
        1,0,0,0,202,203,1,0,0,0,203,204,1,0,0,0,204,205,5,14,0,0,205,23,
        1,0,0,0,206,207,5,61,0,0,207,208,5,10,0,0,208,209,3,48,24,0,209,
        25,1,0,0,0,210,214,3,28,14,0,211,214,3,32,16,0,212,214,3,34,17,0,
        213,210,1,0,0,0,213,211,1,0,0,0,213,212,1,0,0,0,214,27,1,0,0,0,215,
        216,5,15,0,0,216,217,3,76,38,0,217,218,5,11,0,0,218,219,3,30,15,
        0,219,220,5,16,0,0,220,221,3,26,13,0,221,29,1,0,0,0,222,231,3,48,
        24,0,223,224,5,17,0,0,224,225,3,26,13,0,225,226,5,18,0,0,226,227,
        3,30,15,0,227,228,5,19,0,0,228,229,3,30,15,0,229,231,1,0,0,0,230,
        222,1,0,0,0,230,223,1,0,0,0,231,31,1,0,0,0,232,233,5,17,0,0,233,
        234,3,26,13,0,234,235,5,18,0,0,235,236,3,26,13,0,236,237,5,19,0,
        0,237,238,3,26,13,0,238,33,1,0,0,0,239,242,3,36,18,0,240,241,5,20,
        0,0,241,243,3,36,18,0,242,240,1,0,0,0,242,243,1,0,0,0,243,35,1,0,
        0,0,244,251,3,38,19,0,245,249,5,21,0,0,246,250,3,28,14,0,247,250,
        3,32,16,0,248,250,3,36,18,0,249,246,1,0,0,0,249,247,1,0,0,0,249,
        248,1,0,0,0,250,252,1,0,0,0,251,245,1,0,0,0,251,252,1,0,0,0,252,
        37,1,0,0,0,253,258,3,40,20,0,254,255,5,22,0,0,255,257,3,40,20,0,
        256,254,1,0,0,0,257,260,1,0,0,0,258,256,1,0,0,0,258,259,1,0,0,0,
        259,39,1,0,0,0,260,258,1,0,0,0,261,266,3,42,21,0,262,263,5,23,0,
        0,263,265,3,42,21,0,264,262,1,0,0,0,265,268,1,0,0,0,266,264,1,0,
        0,0,266,267,1,0,0,0,267,41,1,0,0,0,268,266,1,0,0,0,269,270,5,24,
        0,0,270,273,3,42,21,0,271,273,3,44,22,0,272,269,1,0,0,0,272,271,
        1,0,0,0,273,43,1,0,0,0,274,278,3,48,24,0,275,276,3,46,23,0,276,277,
        3,48,24,0,277,279,1,0,0,0,278,275,1,0,0,0,278,279,1,0,0,0,279,45,
        1,0,0,0,280,295,5,11,0,0,281,295,5,25,0,0,282,295,5,26,0,0,283,295,
        5,27,0,0,284,295,5,28,0,0,285,295,5,29,0,0,286,295,5,16,0,0,287,
        288,5,24,0,0,288,295,5,16,0,0,289,290,5,30,0,0,290,295,5,31,0,0,
        291,292,5,24,0,0,292,293,5,30,0,0,293,295,5,31,0,0,294,280,1,0,0,
        0,294,281,1,0,0,0,294,282,1,0,0,0,294,283,1,0,0,0,294,284,1,0,0,
        0,294,285,1,0,0,0,294,286,1,0,0,0,294,287,1,0,0,0,294,289,1,0,0,
        0,294,291,1,0,0,0,295,47,1,0,0,0,296,297,3,50,25,0,297,49,1,0,0,
        0,298,303,3,52,26,0,299,300,7,0,0,0,300,302,3,52,26,0,301,299,1,
        0,0,0,302,305,1,0,0,0,303,301,1,0,0,0,303,304,1,0,0,0,304,51,1,0,
        0,0,305,303,1,0,0,0,306,311,3,54,27,0,307,308,7,1,0,0,308,310,3,
        54,27,0,309,307,1,0,0,0,310,313,1,0,0,0,311,309,1,0,0,0,311,312,
        1,0,0,0,312,53,1,0,0,0,313,311,1,0,0,0,314,319,3,56,28,0,315,316,
        5,8,0,0,316,318,3,56,28,0,317,315,1,0,0,0,318,321,1,0,0,0,319,317,
        1,0,0,0,319,320,1,0,0,0,320,55,1,0,0,0,321,319,1,0,0,0,322,323,5,
        36,0,0,323,326,3,56,28,0,324,326,3,58,29,0,325,322,1,0,0,0,325,324,
        1,0,0,0,326,57,1,0,0,0,327,331,3,66,33,0,328,330,3,60,30,0,329,328,
        1,0,0,0,330,333,1,0,0,0,331,329,1,0,0,0,331,332,1,0,0,0,332,59,1,
        0,0,0,333,331,1,0,0,0,334,343,5,12,0,0,335,340,3,62,31,0,336,337,
        5,13,0,0,337,339,3,62,31,0,338,336,1,0,0,0,339,342,1,0,0,0,340,338,
        1,0,0,0,340,341,1,0,0,0,341,344,1,0,0,0,342,340,1,0,0,0,343,335,
        1,0,0,0,343,344,1,0,0,0,344,345,1,0,0,0,345,353,5,14,0,0,346,347,
        5,7,0,0,347,353,3,74,37,0,348,349,5,38,0,0,349,350,3,26,13,0,350,
        351,5,39,0,0,351,353,1,0,0,0,352,334,1,0,0,0,352,346,1,0,0,0,352,
        348,1,0,0,0,353,61,1,0,0,0,354,357,3,64,32,0,355,357,3,26,13,0,356,
        354,1,0,0,0,356,355,1,0,0,0,357,63,1,0,0,0,358,369,5,61,0,0,359,
        360,5,12,0,0,360,363,5,61,0,0,361,362,5,13,0,0,362,364,5,61,0,0,
        363,361,1,0,0,0,364,365,1,0,0,0,365,363,1,0,0,0,365,366,1,0,0,0,
        366,367,1,0,0,0,367,369,5,14,0,0,368,358,1,0,0,0,368,359,1,0,0,0,
        369,370,1,0,0,0,370,371,5,40,0,0,371,372,3,26,13,0,372,65,1,0,0,
        0,373,396,3,76,38,0,374,396,5,63,0,0,375,396,5,62,0,0,376,396,5,
        41,0,0,377,396,5,42,0,0,378,396,5,43,0,0,379,396,5,44,0,0,380,381,
        5,12,0,0,381,382,3,26,13,0,382,383,5,14,0,0,383,396,1,0,0,0,384,
        396,3,68,34,0,385,396,3,70,35,0,386,396,3,78,39,0,387,396,3,80,40,
        0,388,396,3,82,41,0,389,396,3,84,42,0,390,396,3,86,43,0,391,396,
        3,90,45,0,392,396,3,98,49,0,393,396,3,102,51,0,394,396,3,104,52,
        0,395,373,1,0,0,0,395,374,1,0,0,0,395,375,1,0,0,0,395,376,1,0,0,
        0,395,377,1,0,0,0,395,378,1,0,0,0,395,379,1,0,0,0,395,380,1,0,0,
        0,395,384,1,0,0,0,395,385,1,0,0,0,395,386,1,0,0,0,395,387,1,0,0,
        0,395,388,1,0,0,0,395,389,1,0,0,0,395,390,1,0,0,0,395,391,1,0,0,
        0,395,392,1,0,0,0,395,393,1,0,0,0,395,394,1,0,0,0,396,67,1,0,0,0,
        397,406,5,45,0,0,398,403,3,72,36,0,399,400,5,13,0,0,400,402,3,72,
        36,0,401,399,1,0,0,0,402,405,1,0,0,0,403,401,1,0,0,0,403,404,1,0,
        0,0,404,407,1,0,0,0,405,403,1,0,0,0,406,398,1,0,0,0,406,407,1,0,
        0,0,407,408,1,0,0,0,408,409,5,4,0,0,409,410,5,45,0,0,410,69,1,0,
        0,0,411,420,5,46,0,0,412,417,3,72,36,0,413,414,5,13,0,0,414,416,
        3,72,36,0,415,413,1,0,0,0,416,419,1,0,0,0,417,415,1,0,0,0,417,418,
        1,0,0,0,418,421,1,0,0,0,419,417,1,0,0,0,420,412,1,0,0,0,420,421,
        1,0,0,0,421,422,1,0,0,0,422,423,5,4,0,0,423,424,5,46,0,0,424,71,
        1,0,0,0,425,426,3,74,37,0,426,427,5,10,0,0,427,428,3,26,13,0,428,
        73,1,0,0,0,429,433,3,76,38,0,430,433,5,63,0,0,431,433,5,44,0,0,432,
        429,1,0,0,0,432,430,1,0,0,0,432,431,1,0,0,0,433,75,1,0,0,0,434,435,
        5,61,0,0,435,77,1,0,0,0,436,437,5,47,0,0,437,442,3,72,36,0,438,439,
        5,13,0,0,439,441,3,72,36,0,440,438,1,0,0,0,441,444,1,0,0,0,442,440,
        1,0,0,0,442,443,1,0,0,0,443,445,1,0,0,0,444,442,1,0,0,0,445,446,
        5,4,0,0,446,447,5,47,0,0,447,79,1,0,0,0,448,449,5,48,0,0,449,450,
        5,61,0,0,450,451,5,7,0,0,451,452,3,48,24,0,452,81,1,0,0,0,453,454,
        5,49,0,0,454,463,5,38,0,0,455,460,3,26,13,0,456,457,5,13,0,0,457,
        459,3,26,13,0,458,456,1,0,0,0,459,462,1,0,0,0,460,458,1,0,0,0,460,
        461,1,0,0,0,461,464,1,0,0,0,462,460,1,0,0,0,463,455,1,0,0,0,463,
        464,1,0,0,0,464,465,1,0,0,0,465,466,5,39,0,0,466,83,1,0,0,0,467,
        476,5,38,0,0,468,473,3,26,13,0,469,470,5,13,0,0,470,472,3,26,13,
        0,471,469,1,0,0,0,472,475,1,0,0,0,473,471,1,0,0,0,473,474,1,0,0,
        0,474,477,1,0,0,0,475,473,1,0,0,0,476,468,1,0,0,0,476,477,1,0,0,
        0,477,478,1,0,0,0,478,479,5,39,0,0,479,85,1,0,0,0,480,489,5,50,0,
        0,481,486,3,88,44,0,482,483,5,13,0,0,483,485,3,88,44,0,484,482,1,
        0,0,0,485,488,1,0,0,0,486,484,1,0,0,0,486,487,1,0,0,0,487,490,1,
        0,0,0,488,486,1,0,0,0,489,481,1,0,0,0,489,490,1,0,0,0,490,491,1,
        0,0,0,491,492,5,4,0,0,492,493,5,50,0,0,493,87,1,0,0,0,494,495,3,
        26,13,0,495,496,5,51,0,0,496,497,3,26,13,0,497,89,1,0,0,0,498,499,
        5,52,0,0,499,500,7,2,0,0,500,503,3,92,46,0,501,502,5,54,0,0,502,
        504,3,26,13,0,503,501,1,0,0,0,503,504,1,0,0,0,504,505,1,0,0,0,505,
        506,5,55,0,0,506,507,3,26,13,0,507,508,5,4,0,0,508,509,5,52,0,0,
        509,525,1,0,0,0,510,511,5,52,0,0,511,512,5,50,0,0,512,515,3,92,46,
        0,513,514,5,54,0,0,514,516,3,26,13,0,515,513,1,0,0,0,515,516,1,0,
        0,0,516,517,1,0,0,0,517,518,5,55,0,0,518,519,3,26,13,0,519,520,5,
        51,0,0,520,521,3,26,13,0,521,522,5,4,0,0,522,523,5,52,0,0,523,525,
        1,0,0,0,524,498,1,0,0,0,524,510,1,0,0,0,525,91,1,0,0,0,526,531,3,
        94,47,0,527,528,5,13,0,0,528,530,3,94,47,0,529,527,1,0,0,0,530,533,
        1,0,0,0,531,529,1,0,0,0,531,532,1,0,0,0,532,93,1,0,0,0,533,531,1,
        0,0,0,534,535,5,61,0,0,535,536,5,16,0,0,536,542,3,48,24,0,537,538,
        3,96,48,0,538,539,5,56,0,0,539,540,3,48,24,0,540,542,1,0,0,0,541,
        534,1,0,0,0,541,537,1,0,0,0,542,95,1,0,0,0,543,547,7,3,0,0,544,545,
        5,12,0,0,545,546,5,61,0,0,546,548,5,14,0,0,547,544,1,0,0,0,547,548,
        1,0,0,0,548,97,1,0,0,0,549,550,5,57,0,0,550,552,3,48,24,0,551,553,
        3,100,50,0,552,551,1,0,0,0,553,554,1,0,0,0,554,552,1,0,0,0,554,555,
        1,0,0,0,555,556,1,0,0,0,556,557,5,4,0,0,557,558,5,57,0,0,558,99,
        1,0,0,0,559,560,5,58,0,0,560,561,3,96,48,0,561,562,5,18,0,0,562,
        563,3,26,13,0,563,564,5,4,0,0,564,565,5,58,0,0,565,101,1,0,0,0,566,
        567,5,59,0,0,567,568,3,106,53,0,568,569,5,54,0,0,569,570,3,26,13,
        0,570,571,5,4,0,0,571,572,5,59,0,0,572,103,1,0,0,0,573,574,5,60,
        0,0,574,575,3,106,53,0,575,576,5,54,0,0,576,577,3,26,13,0,577,578,
        5,4,0,0,578,579,5,60,0,0,579,105,1,0,0,0,580,585,3,108,54,0,581,
        582,5,13,0,0,582,584,3,108,54,0,583,581,1,0,0,0,584,587,1,0,0,0,
        585,583,1,0,0,0,585,586,1,0,0,0,586,107,1,0,0,0,587,585,1,0,0,0,
        588,593,5,61,0,0,589,590,5,10,0,0,590,594,3,48,24,0,591,592,5,16,
        0,0,592,594,3,48,24,0,593,589,1,0,0,0,593,591,1,0,0,0,594,109,1,
        0,0,0,57,113,120,123,131,138,145,150,155,157,166,182,186,199,202,
        213,230,242,249,251,258,266,272,278,294,303,311,319,325,331,340,
        343,352,356,365,368,395,403,406,417,420,432,442,460,463,473,476,
        486,489,503,515,524,531,541,547,554,585,593
    ];

    private static __ATN: antlr.ATN;
    public static get _ATN(): antlr.ATN {
        if (!Unvibe_v8Parser.__ATN) {
            Unvibe_v8Parser.__ATN = new antlr.ATNDeserializer().deserialize(Unvibe_v8Parser._serializedATN);
        }

        return Unvibe_v8Parser.__ATN;
    }


    private static readonly vocabulary = new antlr.Vocabulary(Unvibe_v8Parser.literalNames, Unvibe_v8Parser.symbolicNames, []);

    public override get vocabulary(): antlr.Vocabulary {
        return Unvibe_v8Parser.vocabulary;
    }

    private static readonly decisionsToDFA = Unvibe_v8Parser._ATN.decisionToState.map( (ds: antlr.DecisionState, index: number) => new antlr.DFA(ds, index) );
}

export class ProgramContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public EOF(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.EOF, 0)!;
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
        return Unvibe_v8Parser.RULE_program;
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
        return Unvibe_v8Parser.RULE_topLevel;
    }
}


export class MetadataContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public STRING(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.STRING, 0)!;
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_metadata;
    }
}


export class ImportDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(Unvibe_v8Parser.STRING, 0);
    }
    public wildcard(): WildcardContext | null {
        return this.getRuleContext(0, WildcardContext);
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_importDecl;
    }
}


export class ModuleDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.IDENT, 0)!;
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
        return Unvibe_v8Parser.RULE_moduleDecl;
    }
}


export class ModuleMemberContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public typeDecl(): TypeDeclContext | null {
        return this.getRuleContext(0, TypeDeclContext);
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
        return Unvibe_v8Parser.RULE_moduleMember;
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
        return Unvibe_v8Parser.RULE_requiresBlock;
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
    		return this.getTokens(Unvibe_v8Parser.IDENT);
    	} else {
    		return this.getToken(Unvibe_v8Parser.IDENT, i);
    	}
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_providesBlock;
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
    		return this.getTokens(Unvibe_v8Parser.IDENT);
    	} else {
    		return this.getToken(Unvibe_v8Parser.IDENT, i);
    	}
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_qualifiedSymbol;
    }
}


export class WildcardContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.IDENT, 0)!;
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_wildcard;
    }
}


export class TypeDeclContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.IDENT, 0)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public parameters(): ParametersContext | null {
        return this.getRuleContext(0, ParametersContext);
    }
    public valueExpression(): ValueExpressionContext | null {
        return this.getRuleContext(0, ValueExpressionContext);
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_typeDecl;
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
        return Unvibe_v8Parser.RULE_parameters;
    }
}


export class ParameterContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.IDENT, 0)!;
    }
    public valueExpression(): ValueExpressionContext {
        return this.getRuleContext(0, ValueExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_parameter;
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
        return Unvibe_v8Parser.RULE_expression;
    }
}


export class LetExpressionContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext {
        return this.getRuleContext(0, NameContext)!;
    }
    public letValue(): LetValueContext {
        return this.getRuleContext(0, LetValueContext)!;
    }
    public expression(): ExpressionContext {
        return this.getRuleContext(0, ExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_letExpression;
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
        return Unvibe_v8Parser.RULE_letValue;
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
        return Unvibe_v8Parser.RULE_ifExpression;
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
        return Unvibe_v8Parser.RULE_iffExpression;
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
        return Unvibe_v8Parser.RULE_implication;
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
        return Unvibe_v8Parser.RULE_disjunction;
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
        return Unvibe_v8Parser.RULE_conjunction;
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
        return Unvibe_v8Parser.RULE_negation;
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
        return Unvibe_v8Parser.RULE_comparison;
    }
}


export class ComparisonOperatorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_comparisonOperator;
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
        return Unvibe_v8Parser.RULE_valueExpression;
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
        return Unvibe_v8Parser.RULE_collectionExpression;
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
        return Unvibe_v8Parser.RULE_additive;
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
        return Unvibe_v8Parser.RULE_multiplicative;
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
        return Unvibe_v8Parser.RULE_unary;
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
        return Unvibe_v8Parser.RULE_postfix;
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
        return Unvibe_v8Parser.RULE_postfixSuffix;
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
        return Unvibe_v8Parser.RULE_argument;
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
    		return this.getTokens(Unvibe_v8Parser.IDENT);
    	} else {
    		return this.getToken(Unvibe_v8Parser.IDENT, i);
    	}
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_binderBody;
    }
}


export class PrimaryContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext | null {
        return this.getRuleContext(0, NameContext);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(Unvibe_v8Parser.STRING, 0);
    }
    public INTEGER(): antlr.TerminalNode | null {
        return this.getToken(Unvibe_v8Parser.INTEGER, 0);
    }
    public expression(): ExpressionContext | null {
        return this.getRuleContext(0, ExpressionContext);
    }
    public productBlock(): ProductBlockContext | null {
        return this.getRuleContext(0, ProductBlockContext);
    }
    public recordBlock(): RecordBlockContext | null {
        return this.getRuleContext(0, RecordBlockContext);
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
        return Unvibe_v8Parser.RULE_primary;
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
        return Unvibe_v8Parser.RULE_productBlock;
    }
}


export class RecordBlockContext extends antlr.ParserRuleContext {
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
        return Unvibe_v8Parser.RULE_recordBlock;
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
        return Unvibe_v8Parser.RULE_field;
    }
}


export class FieldNameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public name(): NameContext | null {
        return this.getRuleContext(0, NameContext);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(Unvibe_v8Parser.STRING, 0);
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_fieldName;
    }
}


export class NameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.IDENT, 0)!;
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_name;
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
        return Unvibe_v8Parser.RULE_sumBlock;
    }
}


export class RecursiveTypeContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.IDENT, 0)!;
    }
    public valueExpression(): ValueExpressionContext {
        return this.getRuleContext(0, ValueExpressionContext)!;
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_recursiveType;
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
        return Unvibe_v8Parser.RULE_setLiteral;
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
        return Unvibe_v8Parser.RULE_listLiteral;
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
        return Unvibe_v8Parser.RULE_mapBlock;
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
        return Unvibe_v8Parser.RULE_mapEntry;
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
        return Unvibe_v8Parser.RULE_collectBlock;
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
        return Unvibe_v8Parser.RULE_generators;
    }
}


export class GeneratorContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode | null {
        return this.getToken(Unvibe_v8Parser.IDENT, 0);
    }
    public valueExpression(): ValueExpressionContext {
        return this.getRuleContext(0, ValueExpressionContext)!;
    }
    public pattern(): PatternContext | null {
        return this.getRuleContext(0, PatternContext);
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_generator;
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
    		return this.getTokens(Unvibe_v8Parser.IDENT);
    	} else {
    		return this.getToken(Unvibe_v8Parser.IDENT, i);
    	}
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(Unvibe_v8Parser.STRING, 0);
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_pattern;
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
        return Unvibe_v8Parser.RULE_matchBlock;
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
        return Unvibe_v8Parser.RULE_matchCase;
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
        return Unvibe_v8Parser.RULE_forallBlock;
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
        return Unvibe_v8Parser.RULE_existsBlock;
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
        return Unvibe_v8Parser.RULE_binders;
    }
}


export class BinderContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(Unvibe_v8Parser.IDENT, 0)!;
    }
    public valueExpression(): ValueExpressionContext | null {
        return this.getRuleContext(0, ValueExpressionContext);
    }
    public override get ruleIndex(): number {
        return Unvibe_v8Parser.RULE_binder;
    }
}
