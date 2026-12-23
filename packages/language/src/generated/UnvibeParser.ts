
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
    public static readonly RULE_refinementDecl = 6;
    public static readonly RULE_refinementAbstract = 7;
    public static readonly RULE_refinementClaim = 8;
    public static readonly RULE_refinementConcrete = 9;
    public static readonly RULE_refinementGluing = 10;
    public static readonly RULE_requiresBlock = 11;
    public static readonly RULE_providesBlock = 12;
    public static readonly RULE_qualifiedSymbol = 13;
    public static readonly RULE_wildcard = 14;
    public static readonly RULE_typeDecl = 15;
    public static readonly RULE_parameters = 16;
    public static readonly RULE_parameter = 17;
    public static readonly RULE_expression = 18;
    public static readonly RULE_letExpression = 19;
    public static readonly RULE_letValue = 20;
    public static readonly RULE_ifExpression = 21;
    public static readonly RULE_iffExpression = 22;
    public static readonly RULE_implication = 23;
    public static readonly RULE_disjunction = 24;
    public static readonly RULE_conjunction = 25;
    public static readonly RULE_negation = 26;
    public static readonly RULE_comparison = 27;
    public static readonly RULE_comparisonOperator = 28;
    public static readonly RULE_valueExpression = 29;
    public static readonly RULE_collectionExpression = 30;
    public static readonly RULE_additive = 31;
    public static readonly RULE_multiplicative = 32;
    public static readonly RULE_unary = 33;
    public static readonly RULE_postfix = 34;
    public static readonly RULE_postfixSuffix = 35;
    public static readonly RULE_argument = 36;
    public static readonly RULE_binderBody = 37;
    public static readonly RULE_primary = 38;
    public static readonly RULE_productBlock = 39;
    public static readonly RULE_recordBlock = 40;
    public static readonly RULE_field = 41;
    public static readonly RULE_fieldName = 42;
    public static readonly RULE_name = 43;
    public static readonly RULE_sumBlock = 44;
    public static readonly RULE_recursiveType = 45;
    public static readonly RULE_setLiteral = 46;
    public static readonly RULE_listLiteral = 47;
    public static readonly RULE_mapBlock = 48;
    public static readonly RULE_mapEntry = 49;
    public static readonly RULE_collectBlock = 50;
    public static readonly RULE_generators = 51;
    public static readonly RULE_generator = 52;
    public static readonly RULE_pattern = 53;
    public static readonly RULE_matchBlock = 54;
    public static readonly RULE_matchCase = 55;
    public static readonly RULE_forallBlock = 56;
    public static readonly RULE_existsBlock = 57;
    public static readonly RULE_binders = 58;
    public static readonly RULE_binder = 59;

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
        "refinementDecl", "refinementAbstract", "refinementClaim", "refinementConcrete", 
        "refinementGluing", "requiresBlock", "providesBlock", "qualifiedSymbol", 
        "wildcard", "typeDecl", "parameters", "parameter", "expression", 
        "letExpression", "letValue", "ifExpression", "iffExpression", "implication", 
        "disjunction", "conjunction", "negation", "comparison", "comparisonOperator", 
        "valueExpression", "collectionExpression", "additive", "multiplicative", 
        "unary", "postfix", "postfixSuffix", "argument", "binderBody", "primary", 
        "productBlock", "recordBlock", "field", "fieldName", "name", "sumBlock", 
        "recursiveType", "setLiteral", "listLiteral", "mapBlock", "mapEntry", 
        "collectBlock", "generators", "generator", "pattern", "matchBlock", 
        "matchCase", "forallBlock", "existsBlock", "binders", "binder",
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
            this.state = 123;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 14) !== 0)) {
                {
                {
                this.state = 120;
                this.topLevel();
                }
                }
                this.state = 125;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 126;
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
            this.state = 133;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 128;
                this.importDecl();
                }
                break;
            case UnvibeParser.T__0:
            case UnvibeParser.T__2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 130;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 129;
                    this.metadata();
                    }
                }

                this.state = 132;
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
            this.state = 135;
            this.match(UnvibeParser.T__0);
            this.state = 136;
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
            this.state = 138;
            this.match(UnvibeParser.T__1);
            this.state = 141;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.STRING:
                {
                this.state = 139;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.IDENT:
                {
                this.state = 140;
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
            this.state = 143;
            this.match(UnvibeParser.T__2);
            this.state = 144;
            this.match(UnvibeParser.IDENT);
            this.state = 148;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 610) !== 0) || _la === 62) {
                {
                {
                this.state = 145;
                this.moduleMember();
                }
                }
                this.state = 150;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 151;
            this.match(UnvibeParser.T__3);
            this.state = 152;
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
            this.state = 164;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 7, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 155;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 154;
                    this.metadata();
                    }
                }

                this.state = 157;
                this.typeDecl();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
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

                this.state = 161;
                this.refinementDecl();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 162;
                this.requiresBlock();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 163;
                this.providesBlock();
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
    public refinementDecl(): RefinementDeclContext {
        let localContext = new RefinementDeclContext(this.context, this.state);
        this.enterRule(localContext, 12, UnvibeParser.RULE_refinementDecl);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 166;
            this.match(UnvibeParser.IDENT);
            this.state = 167;
            this.match(UnvibeParser.IDENT);
            this.state = 175;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 8, this.context) ) {
            case 1:
                {
                this.state = 168;
                this.refinementAbstract();
                this.state = 169;
                this.refinementConcrete();
                this.state = 170;
                this.refinementGluing();
                }
                break;
            case 2:
                {
                this.state = 172;
                this.refinementClaim();
                this.state = 173;
                this.refinementConcrete();
                }
                break;
            }
            this.state = 177;
            this.match(UnvibeParser.T__3);
            this.state = 178;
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
    public refinementAbstract(): RefinementAbstractContext {
        let localContext = new RefinementAbstractContext(this.context, this.state);
        this.enterRule(localContext, 14, UnvibeParser.RULE_refinementAbstract);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 180;
            this.match(UnvibeParser.IDENT);
            this.state = 181;
            this.match(UnvibeParser.IDENT);
            this.state = 182;
            this.qualifiedSymbol();
            this.state = 183;
            this.match(UnvibeParser.IDENT);
            this.state = 184;
            this.qualifiedSymbol();
            this.state = 185;
            this.match(UnvibeParser.T__3);
            this.state = 186;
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
    public refinementClaim(): RefinementClaimContext {
        let localContext = new RefinementClaimContext(this.context, this.state);
        this.enterRule(localContext, 16, UnvibeParser.RULE_refinementClaim);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 188;
            this.match(UnvibeParser.IDENT);
            this.state = 189;
            this.match(UnvibeParser.IDENT);
            this.state = 190;
            this.qualifiedSymbol();
            this.state = 191;
            this.match(UnvibeParser.T__3);
            this.state = 192;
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
    public refinementConcrete(): RefinementConcreteContext {
        let localContext = new RefinementConcreteContext(this.context, this.state);
        this.enterRule(localContext, 18, UnvibeParser.RULE_refinementConcrete);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 194;
            this.match(UnvibeParser.IDENT);
            this.state = 195;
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
    public refinementGluing(): RefinementGluingContext {
        let localContext = new RefinementGluingContext(this.context, this.state);
        this.enterRule(localContext, 20, UnvibeParser.RULE_refinementGluing);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 197;
            this.match(UnvibeParser.IDENT);
            this.state = 198;
            this.qualifiedSymbol();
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
        this.enterRule(localContext, 22, UnvibeParser.RULE_requiresBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 200;
            this.match(UnvibeParser.T__4);
            this.state = 203;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 203;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 9, this.context) ) {
                case 1:
                    {
                    this.state = 201;
                    this.qualifiedSymbol();
                    }
                    break;
                case 2:
                    {
                    this.state = 202;
                    this.wildcard();
                    }
                    break;
                }
                }
                this.state = 205;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 62);
            this.state = 207;
            this.match(UnvibeParser.T__3);
            this.state = 208;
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
        this.enterRule(localContext, 24, UnvibeParser.RULE_providesBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 210;
            this.match(UnvibeParser.T__5);
            this.state = 212;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 211;
                this.match(UnvibeParser.IDENT);
                }
                }
                this.state = 214;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 62);
            this.state = 216;
            this.match(UnvibeParser.T__3);
            this.state = 217;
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
        this.enterRule(localContext, 26, UnvibeParser.RULE_qualifiedSymbol);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 219;
            this.match(UnvibeParser.IDENT);
            this.state = 220;
            this.match(UnvibeParser.T__6);
            this.state = 221;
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
        this.enterRule(localContext, 28, UnvibeParser.RULE_wildcard);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 223;
            this.match(UnvibeParser.IDENT);
            this.state = 224;
            this.match(UnvibeParser.T__6);
            this.state = 225;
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
        this.enterRule(localContext, 30, UnvibeParser.RULE_typeDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 227;
            this.match(UnvibeParser.T__8);
            this.state = 228;
            this.match(UnvibeParser.IDENT);
            this.state = 230;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 13) {
                {
                this.state = 229;
                this.parameters();
                }
            }

            this.state = 237;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10) {
                {
                this.state = 232;
                this.match(UnvibeParser.T__9);
                this.state = 234;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 11) {
                    {
                    this.state = 233;
                    this.match(UnvibeParser.T__10);
                    }
                }

                this.state = 236;
                this.valueExpression();
                }
            }

            this.state = 239;
            this.match(UnvibeParser.T__11);
            this.state = 240;
            this.expression();
            this.state = 241;
            this.match(UnvibeParser.T__3);
            this.state = 242;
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
        this.enterRule(localContext, 32, UnvibeParser.RULE_parameters);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 244;
            this.match(UnvibeParser.T__12);
            this.state = 253;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 62) {
                {
                this.state = 245;
                this.parameter();
                this.state = 250;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 246;
                    this.match(UnvibeParser.T__13);
                    this.state = 247;
                    this.parameter();
                    }
                    }
                    this.state = 252;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 255;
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
        this.enterRule(localContext, 34, UnvibeParser.RULE_parameter);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 257;
            this.match(UnvibeParser.IDENT);
            this.state = 258;
            this.match(UnvibeParser.T__9);
            this.state = 259;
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
        this.enterRule(localContext, 36, UnvibeParser.RULE_expression);
        try {
            this.state = 264;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__15:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 261;
                this.letExpression();
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 262;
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
                this.state = 263;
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
        this.enterRule(localContext, 38, UnvibeParser.RULE_letExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 266;
            this.match(UnvibeParser.T__15);
            this.state = 267;
            this.name();
            this.state = 268;
            this.match(UnvibeParser.T__11);
            this.state = 269;
            this.letValue();
            this.state = 270;
            this.match(UnvibeParser.T__16);
            this.state = 271;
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
        this.enterRule(localContext, 40, UnvibeParser.RULE_letValue);
        try {
            this.state = 281;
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
                this.state = 273;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 274;
                this.match(UnvibeParser.T__17);
                this.state = 275;
                this.expression();
                this.state = 276;
                this.match(UnvibeParser.T__18);
                this.state = 277;
                this.letValue();
                this.state = 278;
                this.match(UnvibeParser.T__19);
                this.state = 279;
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
        this.enterRule(localContext, 42, UnvibeParser.RULE_ifExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 283;
            this.match(UnvibeParser.T__17);
            this.state = 284;
            this.expression();
            this.state = 285;
            this.match(UnvibeParser.T__18);
            this.state = 286;
            this.expression();
            this.state = 287;
            this.match(UnvibeParser.T__19);
            this.state = 288;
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
        this.enterRule(localContext, 44, UnvibeParser.RULE_iffExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 290;
            this.implication();
            this.state = 293;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 19, this.context) ) {
            case 1:
                {
                this.state = 291;
                this.match(UnvibeParser.T__20);
                this.state = 292;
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
        this.enterRule(localContext, 46, UnvibeParser.RULE_implication);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 295;
            this.disjunction();
            this.state = 302;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 22) {
                {
                this.state = 296;
                this.match(UnvibeParser.T__21);
                this.state = 300;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.T__15:
                    {
                    this.state = 297;
                    this.letExpression();
                    }
                    break;
                case UnvibeParser.T__17:
                    {
                    this.state = 298;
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
                    this.state = 299;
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
        this.enterRule(localContext, 48, UnvibeParser.RULE_disjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 304;
            this.conjunction();
            this.state = 309;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 23) {
                {
                {
                this.state = 305;
                this.match(UnvibeParser.T__22);
                this.state = 306;
                this.conjunction();
                }
                }
                this.state = 311;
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
        this.enterRule(localContext, 50, UnvibeParser.RULE_conjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 312;
            this.negation();
            this.state = 317;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 24) {
                {
                {
                this.state = 313;
                this.match(UnvibeParser.T__23);
                this.state = 314;
                this.negation();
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
    public negation(): NegationContext {
        let localContext = new NegationContext(this.context, this.state);
        this.enterRule(localContext, 52, UnvibeParser.RULE_negation);
        try {
            this.state = 323;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__24:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 320;
                this.match(UnvibeParser.T__24);
                this.state = 321;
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
                this.state = 322;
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
        this.enterRule(localContext, 54, UnvibeParser.RULE_comparison);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 325;
            this.valueExpression();
            this.state = 329;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4261548032) !== 0)) {
                {
                this.state = 326;
                this.comparisonOperator();
                this.state = 327;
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
        this.enterRule(localContext, 56, UnvibeParser.RULE_comparisonOperator);
        try {
            this.state = 345;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 26, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 331;
                this.match(UnvibeParser.T__11);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 332;
                this.match(UnvibeParser.T__25);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 333;
                this.match(UnvibeParser.T__26);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 334;
                this.match(UnvibeParser.T__27);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 335;
                this.match(UnvibeParser.T__28);
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 336;
                this.match(UnvibeParser.T__29);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 337;
                this.match(UnvibeParser.T__16);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 338;
                this.match(UnvibeParser.T__24);
                this.state = 339;
                this.match(UnvibeParser.T__16);
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 340;
                this.match(UnvibeParser.T__30);
                this.state = 341;
                this.match(UnvibeParser.T__31);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 342;
                this.match(UnvibeParser.T__24);
                this.state = 343;
                this.match(UnvibeParser.T__30);
                this.state = 344;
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
        this.enterRule(localContext, 58, UnvibeParser.RULE_valueExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 347;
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
        this.enterRule(localContext, 60, UnvibeParser.RULE_collectionExpression);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 349;
            this.additive();
            this.state = 354;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 27, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 350;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 33)) & ~0x1F) === 0 && ((1 << (_la - 33)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 351;
                    this.additive();
                    }
                    }
                }
                this.state = 356;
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
    public additive(): AdditiveContext {
        let localContext = new AdditiveContext(this.context, this.state);
        this.enterRule(localContext, 62, UnvibeParser.RULE_additive);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 357;
            this.multiplicative();
            this.state = 362;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 28, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 358;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 359;
                    this.multiplicative();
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
    public multiplicative(): MultiplicativeContext {
        let localContext = new MultiplicativeContext(this.context, this.state);
        this.enterRule(localContext, 64, UnvibeParser.RULE_multiplicative);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 365;
            this.unary();
            this.state = 370;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 29, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 366;
                    this.match(UnvibeParser.T__7);
                    this.state = 367;
                    this.unary();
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
    public unary(): UnaryContext {
        let localContext = new UnaryContext(this.context, this.state);
        this.enterRule(localContext, 66, UnvibeParser.RULE_unary);
        try {
            this.state = 376;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__36:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 373;
                this.match(UnvibeParser.T__36);
                this.state = 374;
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
                this.state = 375;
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
        this.enterRule(localContext, 68, UnvibeParser.RULE_postfix);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 378;
            this.primary();
            this.state = 382;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 31, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 379;
                    this.postfixSuffix();
                    }
                    }
                }
                this.state = 384;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 31, this.context);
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
        this.enterRule(localContext, 70, UnvibeParser.RULE_postfixSuffix);
        let _la: number;
        try {
            this.state = 403;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__12:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 385;
                this.match(UnvibeParser.T__12);
                this.state = 394;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                    {
                    this.state = 386;
                    this.argument();
                    this.state = 391;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 14) {
                        {
                        {
                        this.state = 387;
                        this.match(UnvibeParser.T__13);
                        this.state = 388;
                        this.argument();
                        }
                        }
                        this.state = 393;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 396;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__6:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 397;
                this.match(UnvibeParser.T__6);
                this.state = 398;
                this.fieldName();
                }
                break;
            case UnvibeParser.T__38:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 399;
                this.match(UnvibeParser.T__38);
                this.state = 400;
                this.expression();
                this.state = 401;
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
        this.enterRule(localContext, 72, UnvibeParser.RULE_argument);
        try {
            this.state = 407;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 35, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 405;
                this.binderBody();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 406;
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
        this.enterRule(localContext, 74, UnvibeParser.RULE_binderBody);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 419;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                {
                this.state = 409;
                this.match(UnvibeParser.IDENT);
                }
                break;
            case UnvibeParser.T__12:
                {
                this.state = 410;
                this.match(UnvibeParser.T__12);
                this.state = 411;
                this.match(UnvibeParser.IDENT);
                this.state = 414;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 412;
                    this.match(UnvibeParser.T__13);
                    this.state = 413;
                    this.match(UnvibeParser.IDENT);
                    }
                    }
                    this.state = 416;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 14);
                this.state = 418;
                this.match(UnvibeParser.T__14);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 421;
            this.match(UnvibeParser.T__40);
            this.state = 422;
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
        this.enterRule(localContext, 76, UnvibeParser.RULE_primary);
        try {
            this.state = 446;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 424;
                this.name();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 425;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.INTEGER:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 426;
                this.match(UnvibeParser.INTEGER);
                }
                break;
            case UnvibeParser.T__41:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 427;
                this.match(UnvibeParser.T__41);
                }
                break;
            case UnvibeParser.T__42:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 428;
                this.match(UnvibeParser.T__42);
                }
                break;
            case UnvibeParser.T__43:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 429;
                this.match(UnvibeParser.T__43);
                }
                break;
            case UnvibeParser.T__44:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 430;
                this.match(UnvibeParser.T__44);
                }
                break;
            case UnvibeParser.T__12:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 431;
                this.match(UnvibeParser.T__12);
                this.state = 432;
                this.expression();
                this.state = 433;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__45:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 435;
                this.productBlock();
                }
                break;
            case UnvibeParser.T__46:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 436;
                this.recordBlock();
                }
                break;
            case UnvibeParser.T__47:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 437;
                this.sumBlock();
                }
                break;
            case UnvibeParser.T__48:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 438;
                this.recursiveType();
                }
                break;
            case UnvibeParser.T__49:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 439;
                this.setLiteral();
                }
                break;
            case UnvibeParser.T__38:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 440;
                this.listLiteral();
                }
                break;
            case UnvibeParser.T__50:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 441;
                this.mapBlock();
                }
                break;
            case UnvibeParser.T__52:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 442;
                this.collectBlock();
                }
                break;
            case UnvibeParser.T__57:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 443;
                this.matchBlock();
                }
                break;
            case UnvibeParser.T__59:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 444;
                this.forallBlock();
                }
                break;
            case UnvibeParser.T__60:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 445;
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
        this.enterRule(localContext, 78, UnvibeParser.RULE_productBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 448;
            this.match(UnvibeParser.T__45);
            this.state = 457;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 655361) !== 0)) {
                {
                this.state = 449;
                this.field();
                this.state = 454;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 450;
                    this.match(UnvibeParser.T__13);
                    this.state = 451;
                    this.field();
                    }
                    }
                    this.state = 456;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 459;
            this.match(UnvibeParser.T__3);
            this.state = 460;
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
        this.enterRule(localContext, 80, UnvibeParser.RULE_recordBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 462;
            this.match(UnvibeParser.T__46);
            this.state = 471;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 655361) !== 0)) {
                {
                this.state = 463;
                this.field();
                this.state = 468;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 464;
                    this.match(UnvibeParser.T__13);
                    this.state = 465;
                    this.field();
                    }
                    }
                    this.state = 470;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 473;
            this.match(UnvibeParser.T__3);
            this.state = 474;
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
        this.enterRule(localContext, 82, UnvibeParser.RULE_field);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 476;
            this.fieldName();
            this.state = 477;
            this.match(UnvibeParser.T__9);
            this.state = 478;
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
        this.enterRule(localContext, 84, UnvibeParser.RULE_fieldName);
        try {
            this.state = 483;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 480;
                this.name();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 481;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.T__44:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 482;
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
        this.enterRule(localContext, 86, UnvibeParser.RULE_name);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 485;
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
        this.enterRule(localContext, 88, UnvibeParser.RULE_sumBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 487;
            this.match(UnvibeParser.T__47);
            this.state = 488;
            this.field();
            this.state = 493;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 489;
                this.match(UnvibeParser.T__13);
                this.state = 490;
                this.field();
                }
                }
                this.state = 495;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 496;
            this.match(UnvibeParser.T__3);
            this.state = 497;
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
        this.enterRule(localContext, 90, UnvibeParser.RULE_recursiveType);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 499;
            this.match(UnvibeParser.T__48);
            this.state = 500;
            this.match(UnvibeParser.IDENT);
            this.state = 501;
            this.match(UnvibeParser.T__6);
            this.state = 502;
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
        this.enterRule(localContext, 92, UnvibeParser.RULE_setLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 504;
            this.match(UnvibeParser.T__49);
            this.state = 505;
            this.match(UnvibeParser.T__38);
            this.state = 514;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 506;
                this.expression();
                this.state = 511;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 507;
                    this.match(UnvibeParser.T__13);
                    this.state = 508;
                    this.expression();
                    }
                    }
                    this.state = 513;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 516;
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
        this.enterRule(localContext, 94, UnvibeParser.RULE_listLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 518;
            this.match(UnvibeParser.T__38);
            this.state = 527;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 519;
                this.expression();
                this.state = 524;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 520;
                    this.match(UnvibeParser.T__13);
                    this.state = 521;
                    this.expression();
                    }
                    }
                    this.state = 526;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 529;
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
        this.enterRule(localContext, 96, UnvibeParser.RULE_mapBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 531;
            this.match(UnvibeParser.T__50);
            this.state = 540;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 532;
                this.mapEntry();
                this.state = 537;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 533;
                    this.match(UnvibeParser.T__13);
                    this.state = 534;
                    this.mapEntry();
                    }
                    }
                    this.state = 539;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 542;
            this.match(UnvibeParser.T__3);
            this.state = 543;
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
        this.enterRule(localContext, 98, UnvibeParser.RULE_mapEntry);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 545;
            this.expression();
            this.state = 546;
            this.match(UnvibeParser.T__51);
            this.state = 547;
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
        this.enterRule(localContext, 100, UnvibeParser.RULE_collectBlock);
        let _la: number;
        try {
            this.state = 575;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 53, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 549;
                this.match(UnvibeParser.T__52);
                this.state = 550;
                _la = this.tokenStream.LA(1);
                if(!(_la === 50 || _la === 54)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 551;
                this.generators();
                this.state = 554;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 55) {
                    {
                    this.state = 552;
                    this.match(UnvibeParser.T__54);
                    this.state = 553;
                    this.expression();
                    }
                }

                this.state = 556;
                this.match(UnvibeParser.T__55);
                this.state = 557;
                this.expression();
                this.state = 558;
                this.match(UnvibeParser.T__3);
                this.state = 559;
                this.match(UnvibeParser.T__52);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 561;
                this.match(UnvibeParser.T__52);
                this.state = 562;
                this.match(UnvibeParser.T__50);
                this.state = 563;
                this.generators();
                this.state = 566;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 55) {
                    {
                    this.state = 564;
                    this.match(UnvibeParser.T__54);
                    this.state = 565;
                    this.expression();
                    }
                }

                this.state = 568;
                this.match(UnvibeParser.T__55);
                this.state = 569;
                this.expression();
                this.state = 570;
                this.match(UnvibeParser.T__51);
                this.state = 571;
                this.expression();
                this.state = 572;
                this.match(UnvibeParser.T__3);
                this.state = 573;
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
        this.enterRule(localContext, 102, UnvibeParser.RULE_generators);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 577;
            this.generator();
            this.state = 582;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 578;
                this.match(UnvibeParser.T__13);
                this.state = 579;
                this.generator();
                }
                }
                this.state = 584;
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
        this.enterRule(localContext, 104, UnvibeParser.RULE_generator);
        try {
            this.state = 592;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 55, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 585;
                this.match(UnvibeParser.IDENT);
                this.state = 586;
                this.match(UnvibeParser.T__16);
                this.state = 587;
                this.valueExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 588;
                this.pattern();
                this.state = 589;
                this.match(UnvibeParser.T__56);
                this.state = 590;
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
        this.enterRule(localContext, 106, UnvibeParser.RULE_pattern);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 594;
            _la = this.tokenStream.LA(1);
            if(!(_la === 62 || _la === 64)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 598;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 13) {
                {
                this.state = 595;
                this.match(UnvibeParser.T__12);
                this.state = 596;
                this.match(UnvibeParser.IDENT);
                this.state = 597;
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
        this.enterRule(localContext, 108, UnvibeParser.RULE_matchBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 600;
            this.match(UnvibeParser.T__57);
            this.state = 601;
            this.valueExpression();
            this.state = 603;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 602;
                this.matchCase();
                }
                }
                this.state = 605;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 59);
            this.state = 607;
            this.match(UnvibeParser.T__3);
            this.state = 608;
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
        this.enterRule(localContext, 110, UnvibeParser.RULE_matchCase);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 610;
            this.match(UnvibeParser.T__58);
            this.state = 611;
            this.pattern();
            this.state = 612;
            this.match(UnvibeParser.T__18);
            this.state = 613;
            this.expression();
            this.state = 614;
            this.match(UnvibeParser.T__3);
            this.state = 615;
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
        this.enterRule(localContext, 112, UnvibeParser.RULE_forallBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 617;
            this.match(UnvibeParser.T__59);
            this.state = 618;
            this.binders();
            this.state = 619;
            this.match(UnvibeParser.T__54);
            this.state = 620;
            this.expression();
            this.state = 621;
            this.match(UnvibeParser.T__3);
            this.state = 622;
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
        this.enterRule(localContext, 114, UnvibeParser.RULE_existsBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 624;
            this.match(UnvibeParser.T__60);
            this.state = 625;
            this.binders();
            this.state = 626;
            this.match(UnvibeParser.T__54);
            this.state = 627;
            this.expression();
            this.state = 628;
            this.match(UnvibeParser.T__3);
            this.state = 629;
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
        this.enterRule(localContext, 116, UnvibeParser.RULE_binders);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 631;
            this.binder();
            this.state = 636;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 632;
                this.match(UnvibeParser.T__13);
                this.state = 633;
                this.binder();
                }
                }
                this.state = 638;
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
        this.enterRule(localContext, 118, UnvibeParser.RULE_binder);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 639;
            this.match(UnvibeParser.IDENT);
            this.state = 644;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__9:
                {
                this.state = 640;
                this.match(UnvibeParser.T__9);
                this.state = 641;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__16:
                {
                this.state = 642;
                this.match(UnvibeParser.T__16);
                this.state = 643;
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
        4,1,67,647,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,7,
        6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,2,12,7,12,2,13,7,13,
        2,14,7,14,2,15,7,15,2,16,7,16,2,17,7,17,2,18,7,18,2,19,7,19,2,20,
        7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,24,2,25,7,25,2,26,7,26,
        2,27,7,27,2,28,7,28,2,29,7,29,2,30,7,30,2,31,7,31,2,32,7,32,2,33,
        7,33,2,34,7,34,2,35,7,35,2,36,7,36,2,37,7,37,2,38,7,38,2,39,7,39,
        2,40,7,40,2,41,7,41,2,42,7,42,2,43,7,43,2,44,7,44,2,45,7,45,2,46,
        7,46,2,47,7,47,2,48,7,48,2,49,7,49,2,50,7,50,2,51,7,51,2,52,7,52,
        2,53,7,53,2,54,7,54,2,55,7,55,2,56,7,56,2,57,7,57,2,58,7,58,2,59,
        7,59,1,0,5,0,122,8,0,10,0,12,0,125,9,0,1,0,1,0,1,1,1,1,3,1,131,8,
        1,1,1,3,1,134,8,1,1,2,1,2,1,2,1,3,1,3,1,3,3,3,142,8,3,1,4,1,4,1,
        4,5,4,147,8,4,10,4,12,4,150,9,4,1,4,1,4,1,4,1,5,3,5,156,8,5,1,5,
        1,5,3,5,160,8,5,1,5,1,5,1,5,3,5,165,8,5,1,6,1,6,1,6,1,6,1,6,1,6,
        1,6,1,6,1,6,3,6,176,8,6,1,6,1,6,1,6,1,7,1,7,1,7,1,7,1,7,1,7,1,7,
        1,7,1,8,1,8,1,8,1,8,1,8,1,8,1,9,1,9,1,9,1,10,1,10,1,10,1,11,1,11,
        1,11,4,11,204,8,11,11,11,12,11,205,1,11,1,11,1,11,1,12,1,12,4,12,
        213,8,12,11,12,12,12,214,1,12,1,12,1,12,1,13,1,13,1,13,1,13,1,14,
        1,14,1,14,1,14,1,15,1,15,1,15,3,15,231,8,15,1,15,1,15,3,15,235,8,
        15,1,15,3,15,238,8,15,1,15,1,15,1,15,1,15,1,15,1,16,1,16,1,16,1,
        16,5,16,249,8,16,10,16,12,16,252,9,16,3,16,254,8,16,1,16,1,16,1,
        17,1,17,1,17,1,17,1,18,1,18,1,18,3,18,265,8,18,1,19,1,19,1,19,1,
        19,1,19,1,19,1,19,1,20,1,20,1,20,1,20,1,20,1,20,1,20,1,20,3,20,282,
        8,20,1,21,1,21,1,21,1,21,1,21,1,21,1,21,1,22,1,22,1,22,3,22,294,
        8,22,1,23,1,23,1,23,1,23,1,23,3,23,301,8,23,3,23,303,8,23,1,24,1,
        24,1,24,5,24,308,8,24,10,24,12,24,311,9,24,1,25,1,25,1,25,5,25,316,
        8,25,10,25,12,25,319,9,25,1,26,1,26,1,26,3,26,324,8,26,1,27,1,27,
        1,27,1,27,3,27,330,8,27,1,28,1,28,1,28,1,28,1,28,1,28,1,28,1,28,
        1,28,1,28,1,28,1,28,1,28,1,28,3,28,346,8,28,1,29,1,29,1,30,1,30,
        1,30,5,30,353,8,30,10,30,12,30,356,9,30,1,31,1,31,1,31,5,31,361,
        8,31,10,31,12,31,364,9,31,1,32,1,32,1,32,5,32,369,8,32,10,32,12,
        32,372,9,32,1,33,1,33,1,33,3,33,377,8,33,1,34,1,34,5,34,381,8,34,
        10,34,12,34,384,9,34,1,35,1,35,1,35,1,35,5,35,390,8,35,10,35,12,
        35,393,9,35,3,35,395,8,35,1,35,1,35,1,35,1,35,1,35,1,35,1,35,3,35,
        404,8,35,1,36,1,36,3,36,408,8,36,1,37,1,37,1,37,1,37,1,37,4,37,415,
        8,37,11,37,12,37,416,1,37,3,37,420,8,37,1,37,1,37,1,37,1,38,1,38,
        1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,
        1,38,1,38,1,38,1,38,1,38,1,38,1,38,3,38,447,8,38,1,39,1,39,1,39,
        1,39,5,39,453,8,39,10,39,12,39,456,9,39,3,39,458,8,39,1,39,1,39,
        1,39,1,40,1,40,1,40,1,40,5,40,467,8,40,10,40,12,40,470,9,40,3,40,
        472,8,40,1,40,1,40,1,40,1,41,1,41,1,41,1,41,1,42,1,42,1,42,3,42,
        484,8,42,1,43,1,43,1,44,1,44,1,44,1,44,5,44,492,8,44,10,44,12,44,
        495,9,44,1,44,1,44,1,44,1,45,1,45,1,45,1,45,1,45,1,46,1,46,1,46,
        1,46,1,46,5,46,510,8,46,10,46,12,46,513,9,46,3,46,515,8,46,1,46,
        1,46,1,47,1,47,1,47,1,47,5,47,523,8,47,10,47,12,47,526,9,47,3,47,
        528,8,47,1,47,1,47,1,48,1,48,1,48,1,48,5,48,536,8,48,10,48,12,48,
        539,9,48,3,48,541,8,48,1,48,1,48,1,48,1,49,1,49,1,49,1,49,1,50,1,
        50,1,50,1,50,1,50,3,50,555,8,50,1,50,1,50,1,50,1,50,1,50,1,50,1,
        50,1,50,1,50,1,50,3,50,567,8,50,1,50,1,50,1,50,1,50,1,50,1,50,1,
        50,3,50,576,8,50,1,51,1,51,1,51,5,51,581,8,51,10,51,12,51,584,9,
        51,1,52,1,52,1,52,1,52,1,52,1,52,1,52,3,52,593,8,52,1,53,1,53,1,
        53,1,53,3,53,599,8,53,1,54,1,54,1,54,4,54,604,8,54,11,54,12,54,605,
        1,54,1,54,1,54,1,55,1,55,1,55,1,55,1,55,1,55,1,55,1,56,1,56,1,56,
        1,56,1,56,1,56,1,56,1,57,1,57,1,57,1,57,1,57,1,57,1,57,1,58,1,58,
        1,58,5,58,635,8,58,10,58,12,58,638,9,58,1,59,1,59,1,59,1,59,1,59,
        3,59,645,8,59,1,59,0,0,60,0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,
        30,32,34,36,38,40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,
        74,76,78,80,82,84,86,88,90,92,94,96,98,100,102,104,106,108,110,112,
        114,116,118,0,4,1,0,33,35,1,0,36,38,2,0,50,50,54,54,2,0,62,62,64,
        64,677,0,123,1,0,0,0,2,133,1,0,0,0,4,135,1,0,0,0,6,138,1,0,0,0,8,
        143,1,0,0,0,10,164,1,0,0,0,12,166,1,0,0,0,14,180,1,0,0,0,16,188,
        1,0,0,0,18,194,1,0,0,0,20,197,1,0,0,0,22,200,1,0,0,0,24,210,1,0,
        0,0,26,219,1,0,0,0,28,223,1,0,0,0,30,227,1,0,0,0,32,244,1,0,0,0,
        34,257,1,0,0,0,36,264,1,0,0,0,38,266,1,0,0,0,40,281,1,0,0,0,42,283,
        1,0,0,0,44,290,1,0,0,0,46,295,1,0,0,0,48,304,1,0,0,0,50,312,1,0,
        0,0,52,323,1,0,0,0,54,325,1,0,0,0,56,345,1,0,0,0,58,347,1,0,0,0,
        60,349,1,0,0,0,62,357,1,0,0,0,64,365,1,0,0,0,66,376,1,0,0,0,68,378,
        1,0,0,0,70,403,1,0,0,0,72,407,1,0,0,0,74,419,1,0,0,0,76,446,1,0,
        0,0,78,448,1,0,0,0,80,462,1,0,0,0,82,476,1,0,0,0,84,483,1,0,0,0,
        86,485,1,0,0,0,88,487,1,0,0,0,90,499,1,0,0,0,92,504,1,0,0,0,94,518,
        1,0,0,0,96,531,1,0,0,0,98,545,1,0,0,0,100,575,1,0,0,0,102,577,1,
        0,0,0,104,592,1,0,0,0,106,594,1,0,0,0,108,600,1,0,0,0,110,610,1,
        0,0,0,112,617,1,0,0,0,114,624,1,0,0,0,116,631,1,0,0,0,118,639,1,
        0,0,0,120,122,3,2,1,0,121,120,1,0,0,0,122,125,1,0,0,0,123,121,1,
        0,0,0,123,124,1,0,0,0,124,126,1,0,0,0,125,123,1,0,0,0,126,127,5,
        0,0,1,127,1,1,0,0,0,128,134,3,6,3,0,129,131,3,4,2,0,130,129,1,0,
        0,0,130,131,1,0,0,0,131,132,1,0,0,0,132,134,3,8,4,0,133,128,1,0,
        0,0,133,130,1,0,0,0,134,3,1,0,0,0,135,136,5,1,0,0,136,137,5,64,0,
        0,137,5,1,0,0,0,138,141,5,2,0,0,139,142,5,64,0,0,140,142,3,28,14,
        0,141,139,1,0,0,0,141,140,1,0,0,0,142,7,1,0,0,0,143,144,5,3,0,0,
        144,148,5,62,0,0,145,147,3,10,5,0,146,145,1,0,0,0,147,150,1,0,0,
        0,148,146,1,0,0,0,148,149,1,0,0,0,149,151,1,0,0,0,150,148,1,0,0,
        0,151,152,5,4,0,0,152,153,5,3,0,0,153,9,1,0,0,0,154,156,3,4,2,0,
        155,154,1,0,0,0,155,156,1,0,0,0,156,157,1,0,0,0,157,165,3,30,15,
        0,158,160,3,4,2,0,159,158,1,0,0,0,159,160,1,0,0,0,160,161,1,0,0,
        0,161,165,3,12,6,0,162,165,3,22,11,0,163,165,3,24,12,0,164,155,1,
        0,0,0,164,159,1,0,0,0,164,162,1,0,0,0,164,163,1,0,0,0,165,11,1,0,
        0,0,166,167,5,62,0,0,167,175,5,62,0,0,168,169,3,14,7,0,169,170,3,
        18,9,0,170,171,3,20,10,0,171,176,1,0,0,0,172,173,3,16,8,0,173,174,
        3,18,9,0,174,176,1,0,0,0,175,168,1,0,0,0,175,172,1,0,0,0,176,177,
        1,0,0,0,177,178,5,4,0,0,178,179,5,62,0,0,179,13,1,0,0,0,180,181,
        5,62,0,0,181,182,5,62,0,0,182,183,3,26,13,0,183,184,5,62,0,0,184,
        185,3,26,13,0,185,186,5,4,0,0,186,187,5,62,0,0,187,15,1,0,0,0,188,
        189,5,62,0,0,189,190,5,62,0,0,190,191,3,26,13,0,191,192,5,4,0,0,
        192,193,5,62,0,0,193,17,1,0,0,0,194,195,5,62,0,0,195,196,5,64,0,
        0,196,19,1,0,0,0,197,198,5,62,0,0,198,199,3,26,13,0,199,21,1,0,0,
        0,200,203,5,5,0,0,201,204,3,26,13,0,202,204,3,28,14,0,203,201,1,
        0,0,0,203,202,1,0,0,0,204,205,1,0,0,0,205,203,1,0,0,0,205,206,1,
        0,0,0,206,207,1,0,0,0,207,208,5,4,0,0,208,209,5,5,0,0,209,23,1,0,
        0,0,210,212,5,6,0,0,211,213,5,62,0,0,212,211,1,0,0,0,213,214,1,0,
        0,0,214,212,1,0,0,0,214,215,1,0,0,0,215,216,1,0,0,0,216,217,5,4,
        0,0,217,218,5,6,0,0,218,25,1,0,0,0,219,220,5,62,0,0,220,221,5,7,
        0,0,221,222,5,62,0,0,222,27,1,0,0,0,223,224,5,62,0,0,224,225,5,7,
        0,0,225,226,5,8,0,0,226,29,1,0,0,0,227,228,5,9,0,0,228,230,5,62,
        0,0,229,231,3,32,16,0,230,229,1,0,0,0,230,231,1,0,0,0,231,237,1,
        0,0,0,232,234,5,10,0,0,233,235,5,11,0,0,234,233,1,0,0,0,234,235,
        1,0,0,0,235,236,1,0,0,0,236,238,3,58,29,0,237,232,1,0,0,0,237,238,
        1,0,0,0,238,239,1,0,0,0,239,240,5,12,0,0,240,241,3,36,18,0,241,242,
        5,4,0,0,242,243,5,9,0,0,243,31,1,0,0,0,244,253,5,13,0,0,245,250,
        3,34,17,0,246,247,5,14,0,0,247,249,3,34,17,0,248,246,1,0,0,0,249,
        252,1,0,0,0,250,248,1,0,0,0,250,251,1,0,0,0,251,254,1,0,0,0,252,
        250,1,0,0,0,253,245,1,0,0,0,253,254,1,0,0,0,254,255,1,0,0,0,255,
        256,5,15,0,0,256,33,1,0,0,0,257,258,5,62,0,0,258,259,5,10,0,0,259,
        260,3,58,29,0,260,35,1,0,0,0,261,265,3,38,19,0,262,265,3,42,21,0,
        263,265,3,44,22,0,264,261,1,0,0,0,264,262,1,0,0,0,264,263,1,0,0,
        0,265,37,1,0,0,0,266,267,5,16,0,0,267,268,3,86,43,0,268,269,5,12,
        0,0,269,270,3,40,20,0,270,271,5,17,0,0,271,272,3,36,18,0,272,39,
        1,0,0,0,273,282,3,58,29,0,274,275,5,18,0,0,275,276,3,36,18,0,276,
        277,5,19,0,0,277,278,3,40,20,0,278,279,5,20,0,0,279,280,3,40,20,
        0,280,282,1,0,0,0,281,273,1,0,0,0,281,274,1,0,0,0,282,41,1,0,0,0,
        283,284,5,18,0,0,284,285,3,36,18,0,285,286,5,19,0,0,286,287,3,36,
        18,0,287,288,5,20,0,0,288,289,3,36,18,0,289,43,1,0,0,0,290,293,3,
        46,23,0,291,292,5,21,0,0,292,294,3,46,23,0,293,291,1,0,0,0,293,294,
        1,0,0,0,294,45,1,0,0,0,295,302,3,48,24,0,296,300,5,22,0,0,297,301,
        3,38,19,0,298,301,3,42,21,0,299,301,3,46,23,0,300,297,1,0,0,0,300,
        298,1,0,0,0,300,299,1,0,0,0,301,303,1,0,0,0,302,296,1,0,0,0,302,
        303,1,0,0,0,303,47,1,0,0,0,304,309,3,50,25,0,305,306,5,23,0,0,306,
        308,3,50,25,0,307,305,1,0,0,0,308,311,1,0,0,0,309,307,1,0,0,0,309,
        310,1,0,0,0,310,49,1,0,0,0,311,309,1,0,0,0,312,317,3,52,26,0,313,
        314,5,24,0,0,314,316,3,52,26,0,315,313,1,0,0,0,316,319,1,0,0,0,317,
        315,1,0,0,0,317,318,1,0,0,0,318,51,1,0,0,0,319,317,1,0,0,0,320,321,
        5,25,0,0,321,324,3,52,26,0,322,324,3,54,27,0,323,320,1,0,0,0,323,
        322,1,0,0,0,324,53,1,0,0,0,325,329,3,58,29,0,326,327,3,56,28,0,327,
        328,3,58,29,0,328,330,1,0,0,0,329,326,1,0,0,0,329,330,1,0,0,0,330,
        55,1,0,0,0,331,346,5,12,0,0,332,346,5,26,0,0,333,346,5,27,0,0,334,
        346,5,28,0,0,335,346,5,29,0,0,336,346,5,30,0,0,337,346,5,17,0,0,
        338,339,5,25,0,0,339,346,5,17,0,0,340,341,5,31,0,0,341,346,5,32,
        0,0,342,343,5,25,0,0,343,344,5,31,0,0,344,346,5,32,0,0,345,331,1,
        0,0,0,345,332,1,0,0,0,345,333,1,0,0,0,345,334,1,0,0,0,345,335,1,
        0,0,0,345,336,1,0,0,0,345,337,1,0,0,0,345,338,1,0,0,0,345,340,1,
        0,0,0,345,342,1,0,0,0,346,57,1,0,0,0,347,348,3,60,30,0,348,59,1,
        0,0,0,349,354,3,62,31,0,350,351,7,0,0,0,351,353,3,62,31,0,352,350,
        1,0,0,0,353,356,1,0,0,0,354,352,1,0,0,0,354,355,1,0,0,0,355,61,1,
        0,0,0,356,354,1,0,0,0,357,362,3,64,32,0,358,359,7,1,0,0,359,361,
        3,64,32,0,360,358,1,0,0,0,361,364,1,0,0,0,362,360,1,0,0,0,362,363,
        1,0,0,0,363,63,1,0,0,0,364,362,1,0,0,0,365,370,3,66,33,0,366,367,
        5,8,0,0,367,369,3,66,33,0,368,366,1,0,0,0,369,372,1,0,0,0,370,368,
        1,0,0,0,370,371,1,0,0,0,371,65,1,0,0,0,372,370,1,0,0,0,373,374,5,
        37,0,0,374,377,3,66,33,0,375,377,3,68,34,0,376,373,1,0,0,0,376,375,
        1,0,0,0,377,67,1,0,0,0,378,382,3,76,38,0,379,381,3,70,35,0,380,379,
        1,0,0,0,381,384,1,0,0,0,382,380,1,0,0,0,382,383,1,0,0,0,383,69,1,
        0,0,0,384,382,1,0,0,0,385,394,5,13,0,0,386,391,3,72,36,0,387,388,
        5,14,0,0,388,390,3,72,36,0,389,387,1,0,0,0,390,393,1,0,0,0,391,389,
        1,0,0,0,391,392,1,0,0,0,392,395,1,0,0,0,393,391,1,0,0,0,394,386,
        1,0,0,0,394,395,1,0,0,0,395,396,1,0,0,0,396,404,5,15,0,0,397,398,
        5,7,0,0,398,404,3,84,42,0,399,400,5,39,0,0,400,401,3,36,18,0,401,
        402,5,40,0,0,402,404,1,0,0,0,403,385,1,0,0,0,403,397,1,0,0,0,403,
        399,1,0,0,0,404,71,1,0,0,0,405,408,3,74,37,0,406,408,3,36,18,0,407,
        405,1,0,0,0,407,406,1,0,0,0,408,73,1,0,0,0,409,420,5,62,0,0,410,
        411,5,13,0,0,411,414,5,62,0,0,412,413,5,14,0,0,413,415,5,62,0,0,
        414,412,1,0,0,0,415,416,1,0,0,0,416,414,1,0,0,0,416,417,1,0,0,0,
        417,418,1,0,0,0,418,420,5,15,0,0,419,409,1,0,0,0,419,410,1,0,0,0,
        420,421,1,0,0,0,421,422,5,41,0,0,422,423,3,36,18,0,423,75,1,0,0,
        0,424,447,3,86,43,0,425,447,5,64,0,0,426,447,5,63,0,0,427,447,5,
        42,0,0,428,447,5,43,0,0,429,447,5,44,0,0,430,447,5,45,0,0,431,432,
        5,13,0,0,432,433,3,36,18,0,433,434,5,15,0,0,434,447,1,0,0,0,435,
        447,3,78,39,0,436,447,3,80,40,0,437,447,3,88,44,0,438,447,3,90,45,
        0,439,447,3,92,46,0,440,447,3,94,47,0,441,447,3,96,48,0,442,447,
        3,100,50,0,443,447,3,108,54,0,444,447,3,112,56,0,445,447,3,114,57,
        0,446,424,1,0,0,0,446,425,1,0,0,0,446,426,1,0,0,0,446,427,1,0,0,
        0,446,428,1,0,0,0,446,429,1,0,0,0,446,430,1,0,0,0,446,431,1,0,0,
        0,446,435,1,0,0,0,446,436,1,0,0,0,446,437,1,0,0,0,446,438,1,0,0,
        0,446,439,1,0,0,0,446,440,1,0,0,0,446,441,1,0,0,0,446,442,1,0,0,
        0,446,443,1,0,0,0,446,444,1,0,0,0,446,445,1,0,0,0,447,77,1,0,0,0,
        448,457,5,46,0,0,449,454,3,82,41,0,450,451,5,14,0,0,451,453,3,82,
        41,0,452,450,1,0,0,0,453,456,1,0,0,0,454,452,1,0,0,0,454,455,1,0,
        0,0,455,458,1,0,0,0,456,454,1,0,0,0,457,449,1,0,0,0,457,458,1,0,
        0,0,458,459,1,0,0,0,459,460,5,4,0,0,460,461,5,46,0,0,461,79,1,0,
        0,0,462,471,5,47,0,0,463,468,3,82,41,0,464,465,5,14,0,0,465,467,
        3,82,41,0,466,464,1,0,0,0,467,470,1,0,0,0,468,466,1,0,0,0,468,469,
        1,0,0,0,469,472,1,0,0,0,470,468,1,0,0,0,471,463,1,0,0,0,471,472,
        1,0,0,0,472,473,1,0,0,0,473,474,5,4,0,0,474,475,5,47,0,0,475,81,
        1,0,0,0,476,477,3,84,42,0,477,478,5,10,0,0,478,479,3,36,18,0,479,
        83,1,0,0,0,480,484,3,86,43,0,481,484,5,64,0,0,482,484,5,45,0,0,483,
        480,1,0,0,0,483,481,1,0,0,0,483,482,1,0,0,0,484,85,1,0,0,0,485,486,
        5,62,0,0,486,87,1,0,0,0,487,488,5,48,0,0,488,493,3,82,41,0,489,490,
        5,14,0,0,490,492,3,82,41,0,491,489,1,0,0,0,492,495,1,0,0,0,493,491,
        1,0,0,0,493,494,1,0,0,0,494,496,1,0,0,0,495,493,1,0,0,0,496,497,
        5,4,0,0,497,498,5,48,0,0,498,89,1,0,0,0,499,500,5,49,0,0,500,501,
        5,62,0,0,501,502,5,7,0,0,502,503,3,58,29,0,503,91,1,0,0,0,504,505,
        5,50,0,0,505,514,5,39,0,0,506,511,3,36,18,0,507,508,5,14,0,0,508,
        510,3,36,18,0,509,507,1,0,0,0,510,513,1,0,0,0,511,509,1,0,0,0,511,
        512,1,0,0,0,512,515,1,0,0,0,513,511,1,0,0,0,514,506,1,0,0,0,514,
        515,1,0,0,0,515,516,1,0,0,0,516,517,5,40,0,0,517,93,1,0,0,0,518,
        527,5,39,0,0,519,524,3,36,18,0,520,521,5,14,0,0,521,523,3,36,18,
        0,522,520,1,0,0,0,523,526,1,0,0,0,524,522,1,0,0,0,524,525,1,0,0,
        0,525,528,1,0,0,0,526,524,1,0,0,0,527,519,1,0,0,0,527,528,1,0,0,
        0,528,529,1,0,0,0,529,530,5,40,0,0,530,95,1,0,0,0,531,540,5,51,0,
        0,532,537,3,98,49,0,533,534,5,14,0,0,534,536,3,98,49,0,535,533,1,
        0,0,0,536,539,1,0,0,0,537,535,1,0,0,0,537,538,1,0,0,0,538,541,1,
        0,0,0,539,537,1,0,0,0,540,532,1,0,0,0,540,541,1,0,0,0,541,542,1,
        0,0,0,542,543,5,4,0,0,543,544,5,51,0,0,544,97,1,0,0,0,545,546,3,
        36,18,0,546,547,5,52,0,0,547,548,3,36,18,0,548,99,1,0,0,0,549,550,
        5,53,0,0,550,551,7,2,0,0,551,554,3,102,51,0,552,553,5,55,0,0,553,
        555,3,36,18,0,554,552,1,0,0,0,554,555,1,0,0,0,555,556,1,0,0,0,556,
        557,5,56,0,0,557,558,3,36,18,0,558,559,5,4,0,0,559,560,5,53,0,0,
        560,576,1,0,0,0,561,562,5,53,0,0,562,563,5,51,0,0,563,566,3,102,
        51,0,564,565,5,55,0,0,565,567,3,36,18,0,566,564,1,0,0,0,566,567,
        1,0,0,0,567,568,1,0,0,0,568,569,5,56,0,0,569,570,3,36,18,0,570,571,
        5,52,0,0,571,572,3,36,18,0,572,573,5,4,0,0,573,574,5,53,0,0,574,
        576,1,0,0,0,575,549,1,0,0,0,575,561,1,0,0,0,576,101,1,0,0,0,577,
        582,3,104,52,0,578,579,5,14,0,0,579,581,3,104,52,0,580,578,1,0,0,
        0,581,584,1,0,0,0,582,580,1,0,0,0,582,583,1,0,0,0,583,103,1,0,0,
        0,584,582,1,0,0,0,585,586,5,62,0,0,586,587,5,17,0,0,587,593,3,58,
        29,0,588,589,3,106,53,0,589,590,5,57,0,0,590,591,3,58,29,0,591,593,
        1,0,0,0,592,585,1,0,0,0,592,588,1,0,0,0,593,105,1,0,0,0,594,598,
        7,3,0,0,595,596,5,13,0,0,596,597,5,62,0,0,597,599,5,15,0,0,598,595,
        1,0,0,0,598,599,1,0,0,0,599,107,1,0,0,0,600,601,5,58,0,0,601,603,
        3,58,29,0,602,604,3,110,55,0,603,602,1,0,0,0,604,605,1,0,0,0,605,
        603,1,0,0,0,605,606,1,0,0,0,606,607,1,0,0,0,607,608,5,4,0,0,608,
        609,5,58,0,0,609,109,1,0,0,0,610,611,5,59,0,0,611,612,3,106,53,0,
        612,613,5,19,0,0,613,614,3,36,18,0,614,615,5,4,0,0,615,616,5,59,
        0,0,616,111,1,0,0,0,617,618,5,60,0,0,618,619,3,116,58,0,619,620,
        5,55,0,0,620,621,3,36,18,0,621,622,5,4,0,0,622,623,5,60,0,0,623,
        113,1,0,0,0,624,625,5,61,0,0,625,626,3,116,58,0,626,627,5,55,0,0,
        627,628,3,36,18,0,628,629,5,4,0,0,629,630,5,61,0,0,630,115,1,0,0,
        0,631,636,3,118,59,0,632,633,5,14,0,0,633,635,3,118,59,0,634,632,
        1,0,0,0,635,638,1,0,0,0,636,634,1,0,0,0,636,637,1,0,0,0,637,117,
        1,0,0,0,638,636,1,0,0,0,639,644,5,62,0,0,640,641,5,10,0,0,641,645,
        3,58,29,0,642,643,5,17,0,0,643,645,3,58,29,0,644,640,1,0,0,0,644,
        642,1,0,0,0,645,119,1,0,0,0,60,123,130,133,141,148,155,159,164,175,
        203,205,214,230,234,237,250,253,264,281,293,300,302,309,317,323,
        329,345,354,362,370,376,382,391,394,403,407,416,419,446,454,457,
        468,471,483,493,511,514,524,527,537,540,554,566,575,582,592,598,
        605,636,644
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
    public refinementDecl(): RefinementDeclContext | null {
        return this.getRuleContext(0, RefinementDeclContext);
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


export class RefinementDeclContext extends antlr.ParserRuleContext {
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
    public refinementAbstract(): RefinementAbstractContext | null {
        return this.getRuleContext(0, RefinementAbstractContext);
    }
    public refinementConcrete(): RefinementConcreteContext | null {
        return this.getRuleContext(0, RefinementConcreteContext);
    }
    public refinementGluing(): RefinementGluingContext | null {
        return this.getRuleContext(0, RefinementGluingContext);
    }
    public refinementClaim(): RefinementClaimContext | null {
        return this.getRuleContext(0, RefinementClaimContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_refinementDecl;
    }
}


export class RefinementAbstractContext extends antlr.ParserRuleContext {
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
    public qualifiedSymbol(): QualifiedSymbolContext[];
    public qualifiedSymbol(i: number): QualifiedSymbolContext | null;
    public qualifiedSymbol(i?: number): QualifiedSymbolContext[] | QualifiedSymbolContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedSymbolContext);
        }

        return this.getRuleContext(i, QualifiedSymbolContext);
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_refinementAbstract;
    }
}


export class RefinementClaimContext extends antlr.ParserRuleContext {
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
    public qualifiedSymbol(): QualifiedSymbolContext {
        return this.getRuleContext(0, QualifiedSymbolContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_refinementClaim;
    }
}


export class RefinementConcreteContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public STRING(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.STRING, 0)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_refinementConcrete;
    }
}


export class RefinementGluingContext extends antlr.ParserRuleContext {
    public constructor(parent: antlr.ParserRuleContext | null, invokingState: number) {
        super(parent, invokingState);
    }
    public IDENT(): antlr.TerminalNode {
        return this.getToken(UnvibeParser.IDENT, 0)!;
    }
    public qualifiedSymbol(): QualifiedSymbolContext {
        return this.getRuleContext(0, QualifiedSymbolContext)!;
    }
    public override get ruleIndex(): number {
        return UnvibeParser.RULE_refinementGluing;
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
