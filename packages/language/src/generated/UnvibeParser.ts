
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
    public static readonly IDENT = 62;
    public static readonly INTEGER = 63;
    public static readonly STRING = 64;
    public static readonly LINE_COMMENT = 65;
    public static readonly BLOCK_COMMENT = 66;
    public static readonly WS = 67;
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
        "'provides'", "'.'", "'*'", "'type'", "':'", "'point'", "'='", "'('", 
        "','", "')'", "'let'", "'in'", "'if'", "'then'", "'else'", "'iff'", 
        "'implies'", "'or'", "'and'", "'not'", "'!='", "'<'", "'<='", "'>'", 
        "'>='", "'belongs'", "'to'", "'union'", "'intersection'", "'difference'", 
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
        null, null, null, null, null, null, null, "IDENT", "INTEGER", "STRING", 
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
            this.state = 123;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 118;
                this.importDecl();
                }
                break;
            case UnvibeParser.T__0:
            case UnvibeParser.T__2:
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
        this.enterRule(localContext, 4, UnvibeParser.RULE_metadata);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 125;
            this.match(UnvibeParser.T__0);
            this.state = 126;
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
            this.state = 128;
            this.match(UnvibeParser.T__1);
            this.state = 131;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.STRING:
                {
                this.state = 129;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.IDENT:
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
        this.enterRule(localContext, 8, UnvibeParser.RULE_moduleDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 133;
            this.match(UnvibeParser.T__2);
            this.state = 134;
            this.match(UnvibeParser.IDENT);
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
            this.match(UnvibeParser.T__3);
            this.state = 142;
            this.match(UnvibeParser.T__2);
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
            this.state = 150;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__0:
            case UnvibeParser.T__8:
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
            case UnvibeParser.T__4:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 148;
                this.requiresBlock();
                }
                break;
            case UnvibeParser.T__5:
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
        this.enterRule(localContext, 12, UnvibeParser.RULE_requiresBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 152;
            this.match(UnvibeParser.T__4);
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
            } while (_la === 62);
            this.state = 159;
            this.match(UnvibeParser.T__3);
            this.state = 160;
            this.match(UnvibeParser.T__4);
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
            this.state = 162;
            this.match(UnvibeParser.T__5);
            this.state = 164;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 163;
                this.match(UnvibeParser.IDENT);
                }
                }
                this.state = 166;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 62);
            this.state = 168;
            this.match(UnvibeParser.T__3);
            this.state = 169;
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
    public qualifiedSymbol(): QualifiedSymbolContext {
        let localContext = new QualifiedSymbolContext(this.context, this.state);
        this.enterRule(localContext, 16, UnvibeParser.RULE_qualifiedSymbol);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 171;
            this.match(UnvibeParser.IDENT);
            this.state = 172;
            this.match(UnvibeParser.T__6);
            this.state = 173;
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
            this.state = 175;
            this.match(UnvibeParser.IDENT);
            this.state = 176;
            this.match(UnvibeParser.T__6);
            this.state = 177;
            this.match(UnvibeParser.T__7);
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
        this.enterRule(localContext, 20, UnvibeParser.RULE_typeDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 179;
            this.match(UnvibeParser.T__8);
            this.state = 180;
            this.match(UnvibeParser.IDENT);
            this.state = 182;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 13) {
                {
                this.state = 181;
                this.parameters();
                }
            }

            this.state = 189;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10) {
                {
                this.state = 184;
                this.match(UnvibeParser.T__9);
                this.state = 186;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 11) {
                    {
                    this.state = 185;
                    this.match(UnvibeParser.T__10);
                    }
                }

                this.state = 188;
                this.valueExpression();
                }
            }

            this.state = 191;
            this.match(UnvibeParser.T__11);
            this.state = 192;
            this.expression();
            this.state = 193;
            this.match(UnvibeParser.T__3);
            this.state = 194;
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
    public parameters(): ParametersContext {
        let localContext = new ParametersContext(this.context, this.state);
        this.enterRule(localContext, 22, UnvibeParser.RULE_parameters);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 196;
            this.match(UnvibeParser.T__12);
            this.state = 205;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 62) {
                {
                this.state = 197;
                this.parameter();
                this.state = 202;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 198;
                    this.match(UnvibeParser.T__13);
                    this.state = 199;
                    this.parameter();
                    }
                    }
                    this.state = 204;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 207;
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
    public parameter(): ParameterContext {
        let localContext = new ParameterContext(this.context, this.state);
        this.enterRule(localContext, 24, UnvibeParser.RULE_parameter);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 209;
            this.match(UnvibeParser.IDENT);
            this.state = 210;
            this.match(UnvibeParser.T__9);
            this.state = 211;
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
        this.enterRule(localContext, 26, UnvibeParser.RULE_expression);
        try {
            this.state = 216;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__15:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 213;
                this.letExpression();
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 214;
                this.ifExpression();
                }
                break;
            case UnvibeParser.T__12:
            case UnvibeParser.T__24:
            case UnvibeParser.T__36:
            case UnvibeParser.T__38:
            case UnvibeParser.T__41:
            case UnvibeParser.T__42:
            case UnvibeParser.T__43:
            case UnvibeParser.T__44:
            case UnvibeParser.T__45:
            case UnvibeParser.T__46:
            case UnvibeParser.T__47:
            case UnvibeParser.T__48:
            case UnvibeParser.T__49:
            case UnvibeParser.T__50:
            case UnvibeParser.T__52:
            case UnvibeParser.T__57:
            case UnvibeParser.T__59:
            case UnvibeParser.T__60:
            case UnvibeParser.IDENT:
            case UnvibeParser.INTEGER:
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 215;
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
        this.enterRule(localContext, 28, UnvibeParser.RULE_letExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 218;
            this.match(UnvibeParser.T__15);
            this.state = 219;
            this.name();
            this.state = 220;
            this.match(UnvibeParser.T__11);
            this.state = 221;
            this.letValue();
            this.state = 222;
            this.match(UnvibeParser.T__16);
            this.state = 223;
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
        this.enterRule(localContext, 30, UnvibeParser.RULE_letValue);
        try {
            this.state = 233;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__12:
            case UnvibeParser.T__36:
            case UnvibeParser.T__38:
            case UnvibeParser.T__41:
            case UnvibeParser.T__42:
            case UnvibeParser.T__43:
            case UnvibeParser.T__44:
            case UnvibeParser.T__45:
            case UnvibeParser.T__46:
            case UnvibeParser.T__47:
            case UnvibeParser.T__48:
            case UnvibeParser.T__49:
            case UnvibeParser.T__50:
            case UnvibeParser.T__52:
            case UnvibeParser.T__57:
            case UnvibeParser.T__59:
            case UnvibeParser.T__60:
            case UnvibeParser.IDENT:
            case UnvibeParser.INTEGER:
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 225;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 226;
                this.match(UnvibeParser.T__17);
                this.state = 227;
                this.expression();
                this.state = 228;
                this.match(UnvibeParser.T__18);
                this.state = 229;
                this.letValue();
                this.state = 230;
                this.match(UnvibeParser.T__19);
                this.state = 231;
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
        this.enterRule(localContext, 32, UnvibeParser.RULE_ifExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 235;
            this.match(UnvibeParser.T__17);
            this.state = 236;
            this.expression();
            this.state = 237;
            this.match(UnvibeParser.T__18);
            this.state = 238;
            this.expression();
            this.state = 239;
            this.match(UnvibeParser.T__19);
            this.state = 240;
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
        this.enterRule(localContext, 34, UnvibeParser.RULE_iffExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 242;
            this.implication();
            this.state = 245;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 17, this.context) ) {
            case 1:
                {
                this.state = 243;
                this.match(UnvibeParser.T__20);
                this.state = 244;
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
        this.enterRule(localContext, 36, UnvibeParser.RULE_implication);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 247;
            this.disjunction();
            this.state = 254;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 22) {
                {
                this.state = 248;
                this.match(UnvibeParser.T__21);
                this.state = 252;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.T__15:
                    {
                    this.state = 249;
                    this.letExpression();
                    }
                    break;
                case UnvibeParser.T__17:
                    {
                    this.state = 250;
                    this.ifExpression();
                    }
                    break;
                case UnvibeParser.T__12:
                case UnvibeParser.T__24:
                case UnvibeParser.T__36:
                case UnvibeParser.T__38:
                case UnvibeParser.T__41:
                case UnvibeParser.T__42:
                case UnvibeParser.T__43:
                case UnvibeParser.T__44:
                case UnvibeParser.T__45:
                case UnvibeParser.T__46:
                case UnvibeParser.T__47:
                case UnvibeParser.T__48:
                case UnvibeParser.T__49:
                case UnvibeParser.T__50:
                case UnvibeParser.T__52:
                case UnvibeParser.T__57:
                case UnvibeParser.T__59:
                case UnvibeParser.T__60:
                case UnvibeParser.IDENT:
                case UnvibeParser.INTEGER:
                case UnvibeParser.STRING:
                    {
                    this.state = 251;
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
        this.enterRule(localContext, 38, UnvibeParser.RULE_disjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 256;
            this.conjunction();
            this.state = 261;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 23) {
                {
                {
                this.state = 257;
                this.match(UnvibeParser.T__22);
                this.state = 258;
                this.conjunction();
                }
                }
                this.state = 263;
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
        this.enterRule(localContext, 40, UnvibeParser.RULE_conjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 264;
            this.negation();
            this.state = 269;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 24) {
                {
                {
                this.state = 265;
                this.match(UnvibeParser.T__23);
                this.state = 266;
                this.negation();
                }
                }
                this.state = 271;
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
        this.enterRule(localContext, 42, UnvibeParser.RULE_negation);
        try {
            this.state = 275;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__24:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 272;
                this.match(UnvibeParser.T__24);
                this.state = 273;
                this.negation();
                }
                break;
            case UnvibeParser.T__12:
            case UnvibeParser.T__36:
            case UnvibeParser.T__38:
            case UnvibeParser.T__41:
            case UnvibeParser.T__42:
            case UnvibeParser.T__43:
            case UnvibeParser.T__44:
            case UnvibeParser.T__45:
            case UnvibeParser.T__46:
            case UnvibeParser.T__47:
            case UnvibeParser.T__48:
            case UnvibeParser.T__49:
            case UnvibeParser.T__50:
            case UnvibeParser.T__52:
            case UnvibeParser.T__57:
            case UnvibeParser.T__59:
            case UnvibeParser.T__60:
            case UnvibeParser.IDENT:
            case UnvibeParser.INTEGER:
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 274;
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
        this.enterRule(localContext, 44, UnvibeParser.RULE_comparison);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 277;
            this.valueExpression();
            this.state = 281;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4261548032) !== 0)) {
                {
                this.state = 278;
                this.comparisonOperator();
                this.state = 279;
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
        this.enterRule(localContext, 46, UnvibeParser.RULE_comparisonOperator);
        try {
            this.state = 297;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 24, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 283;
                this.match(UnvibeParser.T__11);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 284;
                this.match(UnvibeParser.T__25);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 285;
                this.match(UnvibeParser.T__26);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 286;
                this.match(UnvibeParser.T__27);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 287;
                this.match(UnvibeParser.T__28);
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 288;
                this.match(UnvibeParser.T__29);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 289;
                this.match(UnvibeParser.T__16);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 290;
                this.match(UnvibeParser.T__24);
                this.state = 291;
                this.match(UnvibeParser.T__16);
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 292;
                this.match(UnvibeParser.T__30);
                this.state = 293;
                this.match(UnvibeParser.T__31);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 294;
                this.match(UnvibeParser.T__24);
                this.state = 295;
                this.match(UnvibeParser.T__30);
                this.state = 296;
                this.match(UnvibeParser.T__31);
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
        this.enterRule(localContext, 48, UnvibeParser.RULE_valueExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 299;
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
        this.enterRule(localContext, 50, UnvibeParser.RULE_collectionExpression);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 301;
            this.additive();
            this.state = 306;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 25, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 302;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 33)) & ~0x1F) === 0 && ((1 << (_la - 33)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 303;
                    this.additive();
                    }
                    }
                }
                this.state = 308;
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
    public additive(): AdditiveContext {
        let localContext = new AdditiveContext(this.context, this.state);
        this.enterRule(localContext, 52, UnvibeParser.RULE_additive);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 309;
            this.multiplicative();
            this.state = 314;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 26, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 310;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 311;
                    this.multiplicative();
                    }
                    }
                }
                this.state = 316;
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
    public multiplicative(): MultiplicativeContext {
        let localContext = new MultiplicativeContext(this.context, this.state);
        this.enterRule(localContext, 54, UnvibeParser.RULE_multiplicative);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 317;
            this.unary();
            this.state = 322;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 27, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 318;
                    this.match(UnvibeParser.T__7);
                    this.state = 319;
                    this.unary();
                    }
                    }
                }
                this.state = 324;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 27, this.context);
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
        this.enterRule(localContext, 56, UnvibeParser.RULE_unary);
        try {
            this.state = 328;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__36:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 325;
                this.match(UnvibeParser.T__36);
                this.state = 326;
                this.unary();
                }
                break;
            case UnvibeParser.T__12:
            case UnvibeParser.T__38:
            case UnvibeParser.T__41:
            case UnvibeParser.T__42:
            case UnvibeParser.T__43:
            case UnvibeParser.T__44:
            case UnvibeParser.T__45:
            case UnvibeParser.T__46:
            case UnvibeParser.T__47:
            case UnvibeParser.T__48:
            case UnvibeParser.T__49:
            case UnvibeParser.T__50:
            case UnvibeParser.T__52:
            case UnvibeParser.T__57:
            case UnvibeParser.T__59:
            case UnvibeParser.T__60:
            case UnvibeParser.IDENT:
            case UnvibeParser.INTEGER:
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 327;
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
        this.enterRule(localContext, 58, UnvibeParser.RULE_postfix);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 330;
            this.primary();
            this.state = 334;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 29, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 331;
                    this.postfixSuffix();
                    }
                    }
                }
                this.state = 336;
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
    public postfixSuffix(): PostfixSuffixContext {
        let localContext = new PostfixSuffixContext(this.context, this.state);
        this.enterRule(localContext, 60, UnvibeParser.RULE_postfixSuffix);
        let _la: number;
        try {
            this.state = 355;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__12:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 337;
                this.match(UnvibeParser.T__12);
                this.state = 346;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                    {
                    this.state = 338;
                    this.argument();
                    this.state = 343;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 14) {
                        {
                        {
                        this.state = 339;
                        this.match(UnvibeParser.T__13);
                        this.state = 340;
                        this.argument();
                        }
                        }
                        this.state = 345;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 348;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__6:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 349;
                this.match(UnvibeParser.T__6);
                this.state = 350;
                this.fieldName();
                }
                break;
            case UnvibeParser.T__38:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 351;
                this.match(UnvibeParser.T__38);
                this.state = 352;
                this.expression();
                this.state = 353;
                this.match(UnvibeParser.T__39);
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
        this.enterRule(localContext, 62, UnvibeParser.RULE_argument);
        try {
            this.state = 359;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 33, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 357;
                this.binderBody();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 358;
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
        this.enterRule(localContext, 64, UnvibeParser.RULE_binderBody);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 371;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                {
                this.state = 361;
                this.match(UnvibeParser.IDENT);
                }
                break;
            case UnvibeParser.T__12:
                {
                this.state = 362;
                this.match(UnvibeParser.T__12);
                this.state = 363;
                this.match(UnvibeParser.IDENT);
                this.state = 366;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 364;
                    this.match(UnvibeParser.T__13);
                    this.state = 365;
                    this.match(UnvibeParser.IDENT);
                    }
                    }
                    this.state = 368;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 14);
                this.state = 370;
                this.match(UnvibeParser.T__14);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 373;
            this.match(UnvibeParser.T__40);
            this.state = 374;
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
        this.enterRule(localContext, 66, UnvibeParser.RULE_primary);
        try {
            this.state = 398;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 376;
                this.name();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 377;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.INTEGER:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 378;
                this.match(UnvibeParser.INTEGER);
                }
                break;
            case UnvibeParser.T__41:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 379;
                this.match(UnvibeParser.T__41);
                }
                break;
            case UnvibeParser.T__42:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 380;
                this.match(UnvibeParser.T__42);
                }
                break;
            case UnvibeParser.T__43:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 381;
                this.match(UnvibeParser.T__43);
                }
                break;
            case UnvibeParser.T__44:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 382;
                this.match(UnvibeParser.T__44);
                }
                break;
            case UnvibeParser.T__12:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 383;
                this.match(UnvibeParser.T__12);
                this.state = 384;
                this.expression();
                this.state = 385;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__45:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 387;
                this.productBlock();
                }
                break;
            case UnvibeParser.T__46:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 388;
                this.recordBlock();
                }
                break;
            case UnvibeParser.T__47:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 389;
                this.sumBlock();
                }
                break;
            case UnvibeParser.T__48:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 390;
                this.recursiveType();
                }
                break;
            case UnvibeParser.T__49:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 391;
                this.setLiteral();
                }
                break;
            case UnvibeParser.T__38:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 392;
                this.listLiteral();
                }
                break;
            case UnvibeParser.T__50:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 393;
                this.mapBlock();
                }
                break;
            case UnvibeParser.T__52:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 394;
                this.collectBlock();
                }
                break;
            case UnvibeParser.T__57:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 395;
                this.matchBlock();
                }
                break;
            case UnvibeParser.T__59:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 396;
                this.forallBlock();
                }
                break;
            case UnvibeParser.T__60:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 397;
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
        this.enterRule(localContext, 68, UnvibeParser.RULE_productBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 400;
            this.match(UnvibeParser.T__45);
            this.state = 409;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 655361) !== 0)) {
                {
                this.state = 401;
                this.field();
                this.state = 406;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 402;
                    this.match(UnvibeParser.T__13);
                    this.state = 403;
                    this.field();
                    }
                    }
                    this.state = 408;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 411;
            this.match(UnvibeParser.T__3);
            this.state = 412;
            this.match(UnvibeParser.T__45);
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
        this.enterRule(localContext, 70, UnvibeParser.RULE_recordBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 414;
            this.match(UnvibeParser.T__46);
            this.state = 423;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 655361) !== 0)) {
                {
                this.state = 415;
                this.field();
                this.state = 420;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 416;
                    this.match(UnvibeParser.T__13);
                    this.state = 417;
                    this.field();
                    }
                    }
                    this.state = 422;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 425;
            this.match(UnvibeParser.T__3);
            this.state = 426;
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
    public field(): FieldContext {
        let localContext = new FieldContext(this.context, this.state);
        this.enterRule(localContext, 72, UnvibeParser.RULE_field);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 428;
            this.fieldName();
            this.state = 429;
            this.match(UnvibeParser.T__9);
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
    public fieldName(): FieldNameContext {
        let localContext = new FieldNameContext(this.context, this.state);
        this.enterRule(localContext, 74, UnvibeParser.RULE_fieldName);
        try {
            this.state = 435;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 432;
                this.name();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 433;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.T__44:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 434;
                this.match(UnvibeParser.T__44);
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
        this.enterRule(localContext, 76, UnvibeParser.RULE_name);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 437;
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
    public sumBlock(): SumBlockContext {
        let localContext = new SumBlockContext(this.context, this.state);
        this.enterRule(localContext, 78, UnvibeParser.RULE_sumBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 439;
            this.match(UnvibeParser.T__47);
            this.state = 440;
            this.field();
            this.state = 445;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 441;
                this.match(UnvibeParser.T__13);
                this.state = 442;
                this.field();
                }
                }
                this.state = 447;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 448;
            this.match(UnvibeParser.T__3);
            this.state = 449;
            this.match(UnvibeParser.T__47);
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
        this.enterRule(localContext, 80, UnvibeParser.RULE_recursiveType);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 451;
            this.match(UnvibeParser.T__48);
            this.state = 452;
            this.match(UnvibeParser.IDENT);
            this.state = 453;
            this.match(UnvibeParser.T__6);
            this.state = 454;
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
        this.enterRule(localContext, 82, UnvibeParser.RULE_setLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 456;
            this.match(UnvibeParser.T__49);
            this.state = 457;
            this.match(UnvibeParser.T__38);
            this.state = 466;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 458;
                this.expression();
                this.state = 463;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 459;
                    this.match(UnvibeParser.T__13);
                    this.state = 460;
                    this.expression();
                    }
                    }
                    this.state = 465;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 468;
            this.match(UnvibeParser.T__39);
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
        this.enterRule(localContext, 84, UnvibeParser.RULE_listLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 470;
            this.match(UnvibeParser.T__38);
            this.state = 479;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 471;
                this.expression();
                this.state = 476;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 472;
                    this.match(UnvibeParser.T__13);
                    this.state = 473;
                    this.expression();
                    }
                    }
                    this.state = 478;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 481;
            this.match(UnvibeParser.T__39);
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
        this.enterRule(localContext, 86, UnvibeParser.RULE_mapBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 483;
            this.match(UnvibeParser.T__50);
            this.state = 492;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 484;
                this.mapEntry();
                this.state = 489;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 485;
                    this.match(UnvibeParser.T__13);
                    this.state = 486;
                    this.mapEntry();
                    }
                    }
                    this.state = 491;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 494;
            this.match(UnvibeParser.T__3);
            this.state = 495;
            this.match(UnvibeParser.T__50);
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
        this.enterRule(localContext, 88, UnvibeParser.RULE_mapEntry);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 497;
            this.expression();
            this.state = 498;
            this.match(UnvibeParser.T__51);
            this.state = 499;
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
        this.enterRule(localContext, 90, UnvibeParser.RULE_collectBlock);
        let _la: number;
        try {
            this.state = 527;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 51, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 501;
                this.match(UnvibeParser.T__52);
                this.state = 502;
                _la = this.tokenStream.LA(1);
                if(!(_la === 50 || _la === 54)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 503;
                this.generators();
                this.state = 506;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 55) {
                    {
                    this.state = 504;
                    this.match(UnvibeParser.T__54);
                    this.state = 505;
                    this.expression();
                    }
                }

                this.state = 508;
                this.match(UnvibeParser.T__55);
                this.state = 509;
                this.expression();
                this.state = 510;
                this.match(UnvibeParser.T__3);
                this.state = 511;
                this.match(UnvibeParser.T__52);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 513;
                this.match(UnvibeParser.T__52);
                this.state = 514;
                this.match(UnvibeParser.T__50);
                this.state = 515;
                this.generators();
                this.state = 518;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 55) {
                    {
                    this.state = 516;
                    this.match(UnvibeParser.T__54);
                    this.state = 517;
                    this.expression();
                    }
                }

                this.state = 520;
                this.match(UnvibeParser.T__55);
                this.state = 521;
                this.expression();
                this.state = 522;
                this.match(UnvibeParser.T__51);
                this.state = 523;
                this.expression();
                this.state = 524;
                this.match(UnvibeParser.T__3);
                this.state = 525;
                this.match(UnvibeParser.T__52);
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
        this.enterRule(localContext, 92, UnvibeParser.RULE_generators);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 529;
            this.generator();
            this.state = 534;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 530;
                this.match(UnvibeParser.T__13);
                this.state = 531;
                this.generator();
                }
                }
                this.state = 536;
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
        this.enterRule(localContext, 94, UnvibeParser.RULE_generator);
        try {
            this.state = 544;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 53, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 537;
                this.match(UnvibeParser.IDENT);
                this.state = 538;
                this.match(UnvibeParser.T__16);
                this.state = 539;
                this.valueExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 540;
                this.pattern();
                this.state = 541;
                this.match(UnvibeParser.T__56);
                this.state = 542;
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
        this.enterRule(localContext, 96, UnvibeParser.RULE_pattern);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 546;
            _la = this.tokenStream.LA(1);
            if(!(_la === 62 || _la === 64)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 550;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 13) {
                {
                this.state = 547;
                this.match(UnvibeParser.T__12);
                this.state = 548;
                this.match(UnvibeParser.IDENT);
                this.state = 549;
                this.match(UnvibeParser.T__14);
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
        this.enterRule(localContext, 98, UnvibeParser.RULE_matchBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 552;
            this.match(UnvibeParser.T__57);
            this.state = 553;
            this.valueExpression();
            this.state = 555;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 554;
                this.matchCase();
                }
                }
                this.state = 557;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 59);
            this.state = 559;
            this.match(UnvibeParser.T__3);
            this.state = 560;
            this.match(UnvibeParser.T__57);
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
        this.enterRule(localContext, 100, UnvibeParser.RULE_matchCase);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 562;
            this.match(UnvibeParser.T__58);
            this.state = 563;
            this.pattern();
            this.state = 564;
            this.match(UnvibeParser.T__18);
            this.state = 565;
            this.expression();
            this.state = 566;
            this.match(UnvibeParser.T__3);
            this.state = 567;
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
    public forallBlock(): ForallBlockContext {
        let localContext = new ForallBlockContext(this.context, this.state);
        this.enterRule(localContext, 102, UnvibeParser.RULE_forallBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 569;
            this.match(UnvibeParser.T__59);
            this.state = 570;
            this.binders();
            this.state = 571;
            this.match(UnvibeParser.T__54);
            this.state = 572;
            this.expression();
            this.state = 573;
            this.match(UnvibeParser.T__3);
            this.state = 574;
            this.match(UnvibeParser.T__59);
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
        this.enterRule(localContext, 104, UnvibeParser.RULE_existsBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 576;
            this.match(UnvibeParser.T__60);
            this.state = 577;
            this.binders();
            this.state = 578;
            this.match(UnvibeParser.T__54);
            this.state = 579;
            this.expression();
            this.state = 580;
            this.match(UnvibeParser.T__3);
            this.state = 581;
            this.match(UnvibeParser.T__60);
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
        this.enterRule(localContext, 106, UnvibeParser.RULE_binders);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 583;
            this.binder();
            this.state = 588;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 584;
                this.match(UnvibeParser.T__13);
                this.state = 585;
                this.binder();
                }
                }
                this.state = 590;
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
        this.enterRule(localContext, 108, UnvibeParser.RULE_binder);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 591;
            this.match(UnvibeParser.IDENT);
            this.state = 596;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__9:
                {
                this.state = 592;
                this.match(UnvibeParser.T__9);
                this.state = 593;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__16:
                {
                this.state = 594;
                this.match(UnvibeParser.T__16);
                this.state = 595;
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
        4,1,67,599,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,7,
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
        1,10,3,10,187,8,10,1,10,3,10,190,8,10,1,10,1,10,1,10,1,10,1,10,1,
        11,1,11,1,11,1,11,5,11,201,8,11,10,11,12,11,204,9,11,3,11,206,8,
        11,1,11,1,11,1,12,1,12,1,12,1,12,1,13,1,13,1,13,3,13,217,8,13,1,
        14,1,14,1,14,1,14,1,14,1,14,1,14,1,15,1,15,1,15,1,15,1,15,1,15,1,
        15,1,15,3,15,234,8,15,1,16,1,16,1,16,1,16,1,16,1,16,1,16,1,17,1,
        17,1,17,3,17,246,8,17,1,18,1,18,1,18,1,18,1,18,3,18,253,8,18,3,18,
        255,8,18,1,19,1,19,1,19,5,19,260,8,19,10,19,12,19,263,9,19,1,20,
        1,20,1,20,5,20,268,8,20,10,20,12,20,271,9,20,1,21,1,21,1,21,3,21,
        276,8,21,1,22,1,22,1,22,1,22,3,22,282,8,22,1,23,1,23,1,23,1,23,1,
        23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,1,23,3,23,298,8,23,1,
        24,1,24,1,25,1,25,1,25,5,25,305,8,25,10,25,12,25,308,9,25,1,26,1,
        26,1,26,5,26,313,8,26,10,26,12,26,316,9,26,1,27,1,27,1,27,5,27,321,
        8,27,10,27,12,27,324,9,27,1,28,1,28,1,28,3,28,329,8,28,1,29,1,29,
        5,29,333,8,29,10,29,12,29,336,9,29,1,30,1,30,1,30,1,30,5,30,342,
        8,30,10,30,12,30,345,9,30,3,30,347,8,30,1,30,1,30,1,30,1,30,1,30,
        1,30,1,30,3,30,356,8,30,1,31,1,31,3,31,360,8,31,1,32,1,32,1,32,1,
        32,1,32,4,32,367,8,32,11,32,12,32,368,1,32,3,32,372,8,32,1,32,1,
        32,1,32,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,
        33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,1,33,3,33,399,8,
        33,1,34,1,34,1,34,1,34,5,34,405,8,34,10,34,12,34,408,9,34,3,34,410,
        8,34,1,34,1,34,1,34,1,35,1,35,1,35,1,35,5,35,419,8,35,10,35,12,35,
        422,9,35,3,35,424,8,35,1,35,1,35,1,35,1,36,1,36,1,36,1,36,1,37,1,
        37,1,37,3,37,436,8,37,1,38,1,38,1,39,1,39,1,39,1,39,5,39,444,8,39,
        10,39,12,39,447,9,39,1,39,1,39,1,39,1,40,1,40,1,40,1,40,1,40,1,41,
        1,41,1,41,1,41,1,41,5,41,462,8,41,10,41,12,41,465,9,41,3,41,467,
        8,41,1,41,1,41,1,42,1,42,1,42,1,42,5,42,475,8,42,10,42,12,42,478,
        9,42,3,42,480,8,42,1,42,1,42,1,43,1,43,1,43,1,43,5,43,488,8,43,10,
        43,12,43,491,9,43,3,43,493,8,43,1,43,1,43,1,43,1,44,1,44,1,44,1,
        44,1,45,1,45,1,45,1,45,1,45,3,45,507,8,45,1,45,1,45,1,45,1,45,1,
        45,1,45,1,45,1,45,1,45,1,45,3,45,519,8,45,1,45,1,45,1,45,1,45,1,
        45,1,45,1,45,3,45,528,8,45,1,46,1,46,1,46,5,46,533,8,46,10,46,12,
        46,536,9,46,1,47,1,47,1,47,1,47,1,47,1,47,1,47,3,47,545,8,47,1,48,
        1,48,1,48,1,48,3,48,551,8,48,1,49,1,49,1,49,4,49,556,8,49,11,49,
        12,49,557,1,49,1,49,1,49,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,51,
        1,51,1,51,1,51,1,51,1,51,1,51,1,52,1,52,1,52,1,52,1,52,1,52,1,52,
        1,53,1,53,1,53,5,53,587,8,53,10,53,12,53,590,9,53,1,54,1,54,1,54,
        1,54,1,54,3,54,597,8,54,1,54,0,0,55,0,2,4,6,8,10,12,14,16,18,20,
        22,24,26,28,30,32,34,36,38,40,42,44,46,48,50,52,54,56,58,60,62,64,
        66,68,70,72,74,76,78,80,82,84,86,88,90,92,94,96,98,100,102,104,106,
        108,0,4,1,0,33,35,1,0,36,38,2,0,50,50,54,54,2,0,62,62,64,64,631,
        0,113,1,0,0,0,2,123,1,0,0,0,4,125,1,0,0,0,6,128,1,0,0,0,8,133,1,
        0,0,0,10,150,1,0,0,0,12,152,1,0,0,0,14,162,1,0,0,0,16,171,1,0,0,
        0,18,175,1,0,0,0,20,179,1,0,0,0,22,196,1,0,0,0,24,209,1,0,0,0,26,
        216,1,0,0,0,28,218,1,0,0,0,30,233,1,0,0,0,32,235,1,0,0,0,34,242,
        1,0,0,0,36,247,1,0,0,0,38,256,1,0,0,0,40,264,1,0,0,0,42,275,1,0,
        0,0,44,277,1,0,0,0,46,297,1,0,0,0,48,299,1,0,0,0,50,301,1,0,0,0,
        52,309,1,0,0,0,54,317,1,0,0,0,56,328,1,0,0,0,58,330,1,0,0,0,60,355,
        1,0,0,0,62,359,1,0,0,0,64,371,1,0,0,0,66,398,1,0,0,0,68,400,1,0,
        0,0,70,414,1,0,0,0,72,428,1,0,0,0,74,435,1,0,0,0,76,437,1,0,0,0,
        78,439,1,0,0,0,80,451,1,0,0,0,82,456,1,0,0,0,84,470,1,0,0,0,86,483,
        1,0,0,0,88,497,1,0,0,0,90,527,1,0,0,0,92,529,1,0,0,0,94,544,1,0,
        0,0,96,546,1,0,0,0,98,552,1,0,0,0,100,562,1,0,0,0,102,569,1,0,0,
        0,104,576,1,0,0,0,106,583,1,0,0,0,108,591,1,0,0,0,110,112,3,2,1,
        0,111,110,1,0,0,0,112,115,1,0,0,0,113,111,1,0,0,0,113,114,1,0,0,
        0,114,116,1,0,0,0,115,113,1,0,0,0,116,117,5,0,0,1,117,1,1,0,0,0,
        118,124,3,6,3,0,119,121,3,4,2,0,120,119,1,0,0,0,120,121,1,0,0,0,
        121,122,1,0,0,0,122,124,3,8,4,0,123,118,1,0,0,0,123,120,1,0,0,0,
        124,3,1,0,0,0,125,126,5,1,0,0,126,127,5,64,0,0,127,5,1,0,0,0,128,
        131,5,2,0,0,129,132,5,64,0,0,130,132,3,18,9,0,131,129,1,0,0,0,131,
        130,1,0,0,0,132,7,1,0,0,0,133,134,5,3,0,0,134,138,5,62,0,0,135,137,
        3,10,5,0,136,135,1,0,0,0,137,140,1,0,0,0,138,136,1,0,0,0,138,139,
        1,0,0,0,139,141,1,0,0,0,140,138,1,0,0,0,141,142,5,4,0,0,142,143,
        5,3,0,0,143,9,1,0,0,0,144,146,3,4,2,0,145,144,1,0,0,0,145,146,1,
        0,0,0,146,147,1,0,0,0,147,151,3,20,10,0,148,151,3,12,6,0,149,151,
        3,14,7,0,150,145,1,0,0,0,150,148,1,0,0,0,150,149,1,0,0,0,151,11,
        1,0,0,0,152,155,5,5,0,0,153,156,3,16,8,0,154,156,3,18,9,0,155,153,
        1,0,0,0,155,154,1,0,0,0,156,157,1,0,0,0,157,155,1,0,0,0,157,158,
        1,0,0,0,158,159,1,0,0,0,159,160,5,4,0,0,160,161,5,5,0,0,161,13,1,
        0,0,0,162,164,5,6,0,0,163,165,5,62,0,0,164,163,1,0,0,0,165,166,1,
        0,0,0,166,164,1,0,0,0,166,167,1,0,0,0,167,168,1,0,0,0,168,169,5,
        4,0,0,169,170,5,6,0,0,170,15,1,0,0,0,171,172,5,62,0,0,172,173,5,
        7,0,0,173,174,5,62,0,0,174,17,1,0,0,0,175,176,5,62,0,0,176,177,5,
        7,0,0,177,178,5,8,0,0,178,19,1,0,0,0,179,180,5,9,0,0,180,182,5,62,
        0,0,181,183,3,22,11,0,182,181,1,0,0,0,182,183,1,0,0,0,183,189,1,
        0,0,0,184,186,5,10,0,0,185,187,5,11,0,0,186,185,1,0,0,0,186,187,
        1,0,0,0,187,188,1,0,0,0,188,190,3,48,24,0,189,184,1,0,0,0,189,190,
        1,0,0,0,190,191,1,0,0,0,191,192,5,12,0,0,192,193,3,26,13,0,193,194,
        5,4,0,0,194,195,5,9,0,0,195,21,1,0,0,0,196,205,5,13,0,0,197,202,
        3,24,12,0,198,199,5,14,0,0,199,201,3,24,12,0,200,198,1,0,0,0,201,
        204,1,0,0,0,202,200,1,0,0,0,202,203,1,0,0,0,203,206,1,0,0,0,204,
        202,1,0,0,0,205,197,1,0,0,0,205,206,1,0,0,0,206,207,1,0,0,0,207,
        208,5,15,0,0,208,23,1,0,0,0,209,210,5,62,0,0,210,211,5,10,0,0,211,
        212,3,48,24,0,212,25,1,0,0,0,213,217,3,28,14,0,214,217,3,32,16,0,
        215,217,3,34,17,0,216,213,1,0,0,0,216,214,1,0,0,0,216,215,1,0,0,
        0,217,27,1,0,0,0,218,219,5,16,0,0,219,220,3,76,38,0,220,221,5,12,
        0,0,221,222,3,30,15,0,222,223,5,17,0,0,223,224,3,26,13,0,224,29,
        1,0,0,0,225,234,3,48,24,0,226,227,5,18,0,0,227,228,3,26,13,0,228,
        229,5,19,0,0,229,230,3,30,15,0,230,231,5,20,0,0,231,232,3,30,15,
        0,232,234,1,0,0,0,233,225,1,0,0,0,233,226,1,0,0,0,234,31,1,0,0,0,
        235,236,5,18,0,0,236,237,3,26,13,0,237,238,5,19,0,0,238,239,3,26,
        13,0,239,240,5,20,0,0,240,241,3,26,13,0,241,33,1,0,0,0,242,245,3,
        36,18,0,243,244,5,21,0,0,244,246,3,36,18,0,245,243,1,0,0,0,245,246,
        1,0,0,0,246,35,1,0,0,0,247,254,3,38,19,0,248,252,5,22,0,0,249,253,
        3,28,14,0,250,253,3,32,16,0,251,253,3,36,18,0,252,249,1,0,0,0,252,
        250,1,0,0,0,252,251,1,0,0,0,253,255,1,0,0,0,254,248,1,0,0,0,254,
        255,1,0,0,0,255,37,1,0,0,0,256,261,3,40,20,0,257,258,5,23,0,0,258,
        260,3,40,20,0,259,257,1,0,0,0,260,263,1,0,0,0,261,259,1,0,0,0,261,
        262,1,0,0,0,262,39,1,0,0,0,263,261,1,0,0,0,264,269,3,42,21,0,265,
        266,5,24,0,0,266,268,3,42,21,0,267,265,1,0,0,0,268,271,1,0,0,0,269,
        267,1,0,0,0,269,270,1,0,0,0,270,41,1,0,0,0,271,269,1,0,0,0,272,273,
        5,25,0,0,273,276,3,42,21,0,274,276,3,44,22,0,275,272,1,0,0,0,275,
        274,1,0,0,0,276,43,1,0,0,0,277,281,3,48,24,0,278,279,3,46,23,0,279,
        280,3,48,24,0,280,282,1,0,0,0,281,278,1,0,0,0,281,282,1,0,0,0,282,
        45,1,0,0,0,283,298,5,12,0,0,284,298,5,26,0,0,285,298,5,27,0,0,286,
        298,5,28,0,0,287,298,5,29,0,0,288,298,5,30,0,0,289,298,5,17,0,0,
        290,291,5,25,0,0,291,298,5,17,0,0,292,293,5,31,0,0,293,298,5,32,
        0,0,294,295,5,25,0,0,295,296,5,31,0,0,296,298,5,32,0,0,297,283,1,
        0,0,0,297,284,1,0,0,0,297,285,1,0,0,0,297,286,1,0,0,0,297,287,1,
        0,0,0,297,288,1,0,0,0,297,289,1,0,0,0,297,290,1,0,0,0,297,292,1,
        0,0,0,297,294,1,0,0,0,298,47,1,0,0,0,299,300,3,50,25,0,300,49,1,
        0,0,0,301,306,3,52,26,0,302,303,7,0,0,0,303,305,3,52,26,0,304,302,
        1,0,0,0,305,308,1,0,0,0,306,304,1,0,0,0,306,307,1,0,0,0,307,51,1,
        0,0,0,308,306,1,0,0,0,309,314,3,54,27,0,310,311,7,1,0,0,311,313,
        3,54,27,0,312,310,1,0,0,0,313,316,1,0,0,0,314,312,1,0,0,0,314,315,
        1,0,0,0,315,53,1,0,0,0,316,314,1,0,0,0,317,322,3,56,28,0,318,319,
        5,8,0,0,319,321,3,56,28,0,320,318,1,0,0,0,321,324,1,0,0,0,322,320,
        1,0,0,0,322,323,1,0,0,0,323,55,1,0,0,0,324,322,1,0,0,0,325,326,5,
        37,0,0,326,329,3,56,28,0,327,329,3,58,29,0,328,325,1,0,0,0,328,327,
        1,0,0,0,329,57,1,0,0,0,330,334,3,66,33,0,331,333,3,60,30,0,332,331,
        1,0,0,0,333,336,1,0,0,0,334,332,1,0,0,0,334,335,1,0,0,0,335,59,1,
        0,0,0,336,334,1,0,0,0,337,346,5,13,0,0,338,343,3,62,31,0,339,340,
        5,14,0,0,340,342,3,62,31,0,341,339,1,0,0,0,342,345,1,0,0,0,343,341,
        1,0,0,0,343,344,1,0,0,0,344,347,1,0,0,0,345,343,1,0,0,0,346,338,
        1,0,0,0,346,347,1,0,0,0,347,348,1,0,0,0,348,356,5,15,0,0,349,350,
        5,7,0,0,350,356,3,74,37,0,351,352,5,39,0,0,352,353,3,26,13,0,353,
        354,5,40,0,0,354,356,1,0,0,0,355,337,1,0,0,0,355,349,1,0,0,0,355,
        351,1,0,0,0,356,61,1,0,0,0,357,360,3,64,32,0,358,360,3,26,13,0,359,
        357,1,0,0,0,359,358,1,0,0,0,360,63,1,0,0,0,361,372,5,62,0,0,362,
        363,5,13,0,0,363,366,5,62,0,0,364,365,5,14,0,0,365,367,5,62,0,0,
        366,364,1,0,0,0,367,368,1,0,0,0,368,366,1,0,0,0,368,369,1,0,0,0,
        369,370,1,0,0,0,370,372,5,15,0,0,371,361,1,0,0,0,371,362,1,0,0,0,
        372,373,1,0,0,0,373,374,5,41,0,0,374,375,3,26,13,0,375,65,1,0,0,
        0,376,399,3,76,38,0,377,399,5,64,0,0,378,399,5,63,0,0,379,399,5,
        42,0,0,380,399,5,43,0,0,381,399,5,44,0,0,382,399,5,45,0,0,383,384,
        5,13,0,0,384,385,3,26,13,0,385,386,5,15,0,0,386,399,1,0,0,0,387,
        399,3,68,34,0,388,399,3,70,35,0,389,399,3,78,39,0,390,399,3,80,40,
        0,391,399,3,82,41,0,392,399,3,84,42,0,393,399,3,86,43,0,394,399,
        3,90,45,0,395,399,3,98,49,0,396,399,3,102,51,0,397,399,3,104,52,
        0,398,376,1,0,0,0,398,377,1,0,0,0,398,378,1,0,0,0,398,379,1,0,0,
        0,398,380,1,0,0,0,398,381,1,0,0,0,398,382,1,0,0,0,398,383,1,0,0,
        0,398,387,1,0,0,0,398,388,1,0,0,0,398,389,1,0,0,0,398,390,1,0,0,
        0,398,391,1,0,0,0,398,392,1,0,0,0,398,393,1,0,0,0,398,394,1,0,0,
        0,398,395,1,0,0,0,398,396,1,0,0,0,398,397,1,0,0,0,399,67,1,0,0,0,
        400,409,5,46,0,0,401,406,3,72,36,0,402,403,5,14,0,0,403,405,3,72,
        36,0,404,402,1,0,0,0,405,408,1,0,0,0,406,404,1,0,0,0,406,407,1,0,
        0,0,407,410,1,0,0,0,408,406,1,0,0,0,409,401,1,0,0,0,409,410,1,0,
        0,0,410,411,1,0,0,0,411,412,5,4,0,0,412,413,5,46,0,0,413,69,1,0,
        0,0,414,423,5,47,0,0,415,420,3,72,36,0,416,417,5,14,0,0,417,419,
        3,72,36,0,418,416,1,0,0,0,419,422,1,0,0,0,420,418,1,0,0,0,420,421,
        1,0,0,0,421,424,1,0,0,0,422,420,1,0,0,0,423,415,1,0,0,0,423,424,
        1,0,0,0,424,425,1,0,0,0,425,426,5,4,0,0,426,427,5,47,0,0,427,71,
        1,0,0,0,428,429,3,74,37,0,429,430,5,10,0,0,430,431,3,26,13,0,431,
        73,1,0,0,0,432,436,3,76,38,0,433,436,5,64,0,0,434,436,5,45,0,0,435,
        432,1,0,0,0,435,433,1,0,0,0,435,434,1,0,0,0,436,75,1,0,0,0,437,438,
        5,62,0,0,438,77,1,0,0,0,439,440,5,48,0,0,440,445,3,72,36,0,441,442,
        5,14,0,0,442,444,3,72,36,0,443,441,1,0,0,0,444,447,1,0,0,0,445,443,
        1,0,0,0,445,446,1,0,0,0,446,448,1,0,0,0,447,445,1,0,0,0,448,449,
        5,4,0,0,449,450,5,48,0,0,450,79,1,0,0,0,451,452,5,49,0,0,452,453,
        5,62,0,0,453,454,5,7,0,0,454,455,3,48,24,0,455,81,1,0,0,0,456,457,
        5,50,0,0,457,466,5,39,0,0,458,463,3,26,13,0,459,460,5,14,0,0,460,
        462,3,26,13,0,461,459,1,0,0,0,462,465,1,0,0,0,463,461,1,0,0,0,463,
        464,1,0,0,0,464,467,1,0,0,0,465,463,1,0,0,0,466,458,1,0,0,0,466,
        467,1,0,0,0,467,468,1,0,0,0,468,469,5,40,0,0,469,83,1,0,0,0,470,
        479,5,39,0,0,471,476,3,26,13,0,472,473,5,14,0,0,473,475,3,26,13,
        0,474,472,1,0,0,0,475,478,1,0,0,0,476,474,1,0,0,0,476,477,1,0,0,
        0,477,480,1,0,0,0,478,476,1,0,0,0,479,471,1,0,0,0,479,480,1,0,0,
        0,480,481,1,0,0,0,481,482,5,40,0,0,482,85,1,0,0,0,483,492,5,51,0,
        0,484,489,3,88,44,0,485,486,5,14,0,0,486,488,3,88,44,0,487,485,1,
        0,0,0,488,491,1,0,0,0,489,487,1,0,0,0,489,490,1,0,0,0,490,493,1,
        0,0,0,491,489,1,0,0,0,492,484,1,0,0,0,492,493,1,0,0,0,493,494,1,
        0,0,0,494,495,5,4,0,0,495,496,5,51,0,0,496,87,1,0,0,0,497,498,3,
        26,13,0,498,499,5,52,0,0,499,500,3,26,13,0,500,89,1,0,0,0,501,502,
        5,53,0,0,502,503,7,2,0,0,503,506,3,92,46,0,504,505,5,55,0,0,505,
        507,3,26,13,0,506,504,1,0,0,0,506,507,1,0,0,0,507,508,1,0,0,0,508,
        509,5,56,0,0,509,510,3,26,13,0,510,511,5,4,0,0,511,512,5,53,0,0,
        512,528,1,0,0,0,513,514,5,53,0,0,514,515,5,51,0,0,515,518,3,92,46,
        0,516,517,5,55,0,0,517,519,3,26,13,0,518,516,1,0,0,0,518,519,1,0,
        0,0,519,520,1,0,0,0,520,521,5,56,0,0,521,522,3,26,13,0,522,523,5,
        52,0,0,523,524,3,26,13,0,524,525,5,4,0,0,525,526,5,53,0,0,526,528,
        1,0,0,0,527,501,1,0,0,0,527,513,1,0,0,0,528,91,1,0,0,0,529,534,3,
        94,47,0,530,531,5,14,0,0,531,533,3,94,47,0,532,530,1,0,0,0,533,536,
        1,0,0,0,534,532,1,0,0,0,534,535,1,0,0,0,535,93,1,0,0,0,536,534,1,
        0,0,0,537,538,5,62,0,0,538,539,5,17,0,0,539,545,3,48,24,0,540,541,
        3,96,48,0,541,542,5,57,0,0,542,543,3,48,24,0,543,545,1,0,0,0,544,
        537,1,0,0,0,544,540,1,0,0,0,545,95,1,0,0,0,546,550,7,3,0,0,547,548,
        5,13,0,0,548,549,5,62,0,0,549,551,5,15,0,0,550,547,1,0,0,0,550,551,
        1,0,0,0,551,97,1,0,0,0,552,553,5,58,0,0,553,555,3,48,24,0,554,556,
        3,100,50,0,555,554,1,0,0,0,556,557,1,0,0,0,557,555,1,0,0,0,557,558,
        1,0,0,0,558,559,1,0,0,0,559,560,5,4,0,0,560,561,5,58,0,0,561,99,
        1,0,0,0,562,563,5,59,0,0,563,564,3,96,48,0,564,565,5,19,0,0,565,
        566,3,26,13,0,566,567,5,4,0,0,567,568,5,59,0,0,568,101,1,0,0,0,569,
        570,5,60,0,0,570,571,3,106,53,0,571,572,5,55,0,0,572,573,3,26,13,
        0,573,574,5,4,0,0,574,575,5,60,0,0,575,103,1,0,0,0,576,577,5,61,
        0,0,577,578,3,106,53,0,578,579,5,55,0,0,579,580,3,26,13,0,580,581,
        5,4,0,0,581,582,5,61,0,0,582,105,1,0,0,0,583,588,3,108,54,0,584,
        585,5,14,0,0,585,587,3,108,54,0,586,584,1,0,0,0,587,590,1,0,0,0,
        588,586,1,0,0,0,588,589,1,0,0,0,589,107,1,0,0,0,590,588,1,0,0,0,
        591,596,5,62,0,0,592,593,5,10,0,0,593,597,3,48,24,0,594,595,5,17,
        0,0,595,597,3,48,24,0,596,592,1,0,0,0,596,594,1,0,0,0,597,109,1,
        0,0,0,58,113,120,123,131,138,145,150,155,157,166,182,186,189,202,
        205,216,233,245,252,254,261,269,275,281,297,306,314,322,328,334,
        343,346,355,359,368,371,398,406,409,420,423,435,445,463,466,476,
        479,489,492,506,518,527,534,544,550,557,588,596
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
    public valueExpression(): ValueExpressionContext | null {
        return this.getRuleContext(0, ValueExpressionContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_typeDecl;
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
    public name(): NameContext | null {
        return this.getRuleContext(0, NameContext);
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
        return UnvibeParser.RULE_recordBlock;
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
    public name(): NameContext | null {
        return this.getRuleContext(0, NameContext);
    }
    public STRING(): antlr.TerminalNode | null {
        return this.getToken(UnvibeParser.STRING, 0);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_fieldName;
    }
}


export class NameContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_name;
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
