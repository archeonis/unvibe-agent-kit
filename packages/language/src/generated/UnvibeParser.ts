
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
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 166;
            this.match(UnvibeParser.IDENT);
            this.state = 167;
            this.match(UnvibeParser.IDENT);
            this.state = 179;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 10, this.context) ) {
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
                this.state = 177;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 62) {
                    {
                    this.state = 173;
                    this.refinementConcrete();
                    this.state = 175;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    if (_la === 62) {
                        {
                        this.state = 174;
                        this.refinementGluing();
                        }
                    }

                    }
                }

                }
                break;
            }
            this.state = 181;
            this.match(UnvibeParser.T__3);
            this.state = 182;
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
            this.state = 184;
            this.match(UnvibeParser.IDENT);
            this.state = 185;
            this.match(UnvibeParser.IDENT);
            this.state = 186;
            this.qualifiedSymbol();
            this.state = 187;
            this.match(UnvibeParser.IDENT);
            this.state = 188;
            this.qualifiedSymbol();
            this.state = 189;
            this.match(UnvibeParser.T__3);
            this.state = 190;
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
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 192;
            this.match(UnvibeParser.IDENT);
            this.state = 193;
            this.match(UnvibeParser.IDENT);
            this.state = 194;
            this.qualifiedSymbol();
            this.state = 198;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 62) {
                {
                this.state = 195;
                this.qualifiedSymbol();
                this.state = 196;
                this.qualifiedSymbol();
                }
            }

            this.state = 200;
            this.match(UnvibeParser.T__3);
            this.state = 201;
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
            this.state = 203;
            this.match(UnvibeParser.IDENT);
            this.state = 204;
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
            this.state = 206;
            this.match(UnvibeParser.IDENT);
            this.state = 207;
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
            this.state = 209;
            this.match(UnvibeParser.T__4);
            this.state = 212;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 212;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 12, this.context) ) {
                case 1:
                    {
                    this.state = 210;
                    this.qualifiedSymbol();
                    }
                    break;
                case 2:
                    {
                    this.state = 211;
                    this.wildcard();
                    }
                    break;
                }
                }
                this.state = 214;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 62);
            this.state = 216;
            this.match(UnvibeParser.T__3);
            this.state = 217;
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
            this.state = 219;
            this.match(UnvibeParser.T__5);
            this.state = 221;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 220;
                this.match(UnvibeParser.IDENT);
                }
                }
                this.state = 223;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 62);
            this.state = 225;
            this.match(UnvibeParser.T__3);
            this.state = 226;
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
            this.state = 228;
            this.match(UnvibeParser.IDENT);
            this.state = 229;
            this.match(UnvibeParser.T__6);
            this.state = 230;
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
            this.state = 232;
            this.match(UnvibeParser.IDENT);
            this.state = 233;
            this.match(UnvibeParser.T__6);
            this.state = 234;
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
            this.state = 236;
            this.match(UnvibeParser.T__8);
            this.state = 237;
            this.match(UnvibeParser.IDENT);
            this.state = 239;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 13) {
                {
                this.state = 238;
                this.parameters();
                }
            }

            this.state = 246;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10) {
                {
                this.state = 241;
                this.match(UnvibeParser.T__9);
                this.state = 243;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 11) {
                    {
                    this.state = 242;
                    this.match(UnvibeParser.T__10);
                    }
                }

                this.state = 245;
                this.valueExpression();
                }
            }

            this.state = 248;
            this.match(UnvibeParser.T__11);
            this.state = 249;
            this.expression();
            this.state = 250;
            this.match(UnvibeParser.T__3);
            this.state = 251;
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
            this.state = 253;
            this.match(UnvibeParser.T__12);
            this.state = 262;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 62) {
                {
                this.state = 254;
                this.parameter();
                this.state = 259;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 255;
                    this.match(UnvibeParser.T__13);
                    this.state = 256;
                    this.parameter();
                    }
                    }
                    this.state = 261;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 264;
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
            this.state = 266;
            this.match(UnvibeParser.IDENT);
            this.state = 267;
            this.match(UnvibeParser.T__9);
            this.state = 268;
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
            this.state = 273;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__15:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 270;
                this.letExpression();
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 271;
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
                this.state = 272;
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
            this.state = 275;
            this.match(UnvibeParser.T__15);
            this.state = 276;
            this.name();
            this.state = 277;
            this.match(UnvibeParser.T__11);
            this.state = 278;
            this.letValue();
            this.state = 279;
            this.match(UnvibeParser.T__16);
            this.state = 280;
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
            this.state = 290;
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
                this.state = 282;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 283;
                this.match(UnvibeParser.T__17);
                this.state = 284;
                this.expression();
                this.state = 285;
                this.match(UnvibeParser.T__18);
                this.state = 286;
                this.letValue();
                this.state = 287;
                this.match(UnvibeParser.T__19);
                this.state = 288;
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
            this.state = 292;
            this.match(UnvibeParser.T__17);
            this.state = 293;
            this.expression();
            this.state = 294;
            this.match(UnvibeParser.T__18);
            this.state = 295;
            this.expression();
            this.state = 296;
            this.match(UnvibeParser.T__19);
            this.state = 297;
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
            this.state = 299;
            this.implication();
            this.state = 302;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 22, this.context) ) {
            case 1:
                {
                this.state = 300;
                this.match(UnvibeParser.T__20);
                this.state = 301;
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
            this.state = 304;
            this.disjunction();
            this.state = 311;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 22) {
                {
                this.state = 305;
                this.match(UnvibeParser.T__21);
                this.state = 309;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.T__15:
                    {
                    this.state = 306;
                    this.letExpression();
                    }
                    break;
                case UnvibeParser.T__17:
                    {
                    this.state = 307;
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
                    this.state = 308;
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
            this.state = 313;
            this.conjunction();
            this.state = 318;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 23) {
                {
                {
                this.state = 314;
                this.match(UnvibeParser.T__22);
                this.state = 315;
                this.conjunction();
                }
                }
                this.state = 320;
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
            this.state = 321;
            this.negation();
            this.state = 326;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 24) {
                {
                {
                this.state = 322;
                this.match(UnvibeParser.T__23);
                this.state = 323;
                this.negation();
                }
                }
                this.state = 328;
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
            this.state = 332;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__24:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 329;
                this.match(UnvibeParser.T__24);
                this.state = 330;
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
                this.state = 331;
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
            this.state = 334;
            this.valueExpression();
            this.state = 338;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4261548032) !== 0)) {
                {
                this.state = 335;
                this.comparisonOperator();
                this.state = 336;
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
            this.state = 354;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 29, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 340;
                this.match(UnvibeParser.T__11);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 341;
                this.match(UnvibeParser.T__25);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 342;
                this.match(UnvibeParser.T__26);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 343;
                this.match(UnvibeParser.T__27);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 344;
                this.match(UnvibeParser.T__28);
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 345;
                this.match(UnvibeParser.T__29);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 346;
                this.match(UnvibeParser.T__16);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 347;
                this.match(UnvibeParser.T__24);
                this.state = 348;
                this.match(UnvibeParser.T__16);
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 349;
                this.match(UnvibeParser.T__30);
                this.state = 350;
                this.match(UnvibeParser.T__31);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 351;
                this.match(UnvibeParser.T__24);
                this.state = 352;
                this.match(UnvibeParser.T__30);
                this.state = 353;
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
            this.state = 356;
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
            this.state = 358;
            this.additive();
            this.state = 363;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 30, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 359;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 33)) & ~0x1F) === 0 && ((1 << (_la - 33)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 360;
                    this.additive();
                    }
                    }
                }
                this.state = 365;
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
    public additive(): AdditiveContext {
        let localContext = new AdditiveContext(this.context, this.state);
        this.enterRule(localContext, 62, UnvibeParser.RULE_additive);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 366;
            this.multiplicative();
            this.state = 371;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 31, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 367;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 368;
                    this.multiplicative();
                    }
                    }
                }
                this.state = 373;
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
    public multiplicative(): MultiplicativeContext {
        let localContext = new MultiplicativeContext(this.context, this.state);
        this.enterRule(localContext, 64, UnvibeParser.RULE_multiplicative);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 374;
            this.unary();
            this.state = 379;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 32, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 375;
                    this.match(UnvibeParser.T__7);
                    this.state = 376;
                    this.unary();
                    }
                    }
                }
                this.state = 381;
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
    public unary(): UnaryContext {
        let localContext = new UnaryContext(this.context, this.state);
        this.enterRule(localContext, 66, UnvibeParser.RULE_unary);
        try {
            this.state = 385;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__36:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 382;
                this.match(UnvibeParser.T__36);
                this.state = 383;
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
                this.state = 384;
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
            this.state = 387;
            this.primary();
            this.state = 391;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 34, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 388;
                    this.postfixSuffix();
                    }
                    }
                }
                this.state = 393;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 34, this.context);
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
            this.state = 412;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__12:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 394;
                this.match(UnvibeParser.T__12);
                this.state = 403;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                    {
                    this.state = 395;
                    this.argument();
                    this.state = 400;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 14) {
                        {
                        {
                        this.state = 396;
                        this.match(UnvibeParser.T__13);
                        this.state = 397;
                        this.argument();
                        }
                        }
                        this.state = 402;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 405;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__6:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 406;
                this.match(UnvibeParser.T__6);
                this.state = 407;
                this.fieldName();
                }
                break;
            case UnvibeParser.T__38:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 408;
                this.match(UnvibeParser.T__38);
                this.state = 409;
                this.expression();
                this.state = 410;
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
            this.state = 416;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 38, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 414;
                this.binderBody();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 415;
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
            this.state = 428;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                {
                this.state = 418;
                this.match(UnvibeParser.IDENT);
                }
                break;
            case UnvibeParser.T__12:
                {
                this.state = 419;
                this.match(UnvibeParser.T__12);
                this.state = 420;
                this.match(UnvibeParser.IDENT);
                this.state = 423;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 421;
                    this.match(UnvibeParser.T__13);
                    this.state = 422;
                    this.match(UnvibeParser.IDENT);
                    }
                    }
                    this.state = 425;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 14);
                this.state = 427;
                this.match(UnvibeParser.T__14);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 430;
            this.match(UnvibeParser.T__40);
            this.state = 431;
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
            this.state = 455;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 433;
                this.name();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 434;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.INTEGER:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 435;
                this.match(UnvibeParser.INTEGER);
                }
                break;
            case UnvibeParser.T__41:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 436;
                this.match(UnvibeParser.T__41);
                }
                break;
            case UnvibeParser.T__42:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 437;
                this.match(UnvibeParser.T__42);
                }
                break;
            case UnvibeParser.T__43:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 438;
                this.match(UnvibeParser.T__43);
                }
                break;
            case UnvibeParser.T__44:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 439;
                this.match(UnvibeParser.T__44);
                }
                break;
            case UnvibeParser.T__12:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 440;
                this.match(UnvibeParser.T__12);
                this.state = 441;
                this.expression();
                this.state = 442;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__45:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 444;
                this.productBlock();
                }
                break;
            case UnvibeParser.T__46:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 445;
                this.recordBlock();
                }
                break;
            case UnvibeParser.T__47:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 446;
                this.sumBlock();
                }
                break;
            case UnvibeParser.T__48:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 447;
                this.recursiveType();
                }
                break;
            case UnvibeParser.T__49:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 448;
                this.setLiteral();
                }
                break;
            case UnvibeParser.T__38:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 449;
                this.listLiteral();
                }
                break;
            case UnvibeParser.T__50:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 450;
                this.mapBlock();
                }
                break;
            case UnvibeParser.T__52:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 451;
                this.collectBlock();
                }
                break;
            case UnvibeParser.T__57:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 452;
                this.matchBlock();
                }
                break;
            case UnvibeParser.T__59:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 453;
                this.forallBlock();
                }
                break;
            case UnvibeParser.T__60:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 454;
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
            this.state = 457;
            this.match(UnvibeParser.T__45);
            this.state = 466;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 655361) !== 0)) {
                {
                this.state = 458;
                this.field();
                this.state = 463;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 459;
                    this.match(UnvibeParser.T__13);
                    this.state = 460;
                    this.field();
                    }
                    }
                    this.state = 465;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 468;
            this.match(UnvibeParser.T__3);
            this.state = 469;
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
            this.state = 471;
            this.match(UnvibeParser.T__46);
            this.state = 480;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 655361) !== 0)) {
                {
                this.state = 472;
                this.field();
                this.state = 477;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 473;
                    this.match(UnvibeParser.T__13);
                    this.state = 474;
                    this.field();
                    }
                    }
                    this.state = 479;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 482;
            this.match(UnvibeParser.T__3);
            this.state = 483;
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
            this.state = 485;
            this.fieldName();
            this.state = 486;
            this.match(UnvibeParser.T__9);
            this.state = 487;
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
            this.state = 492;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 489;
                this.name();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 490;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.T__44:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 491;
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
            this.state = 494;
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
            this.state = 496;
            this.match(UnvibeParser.T__47);
            this.state = 497;
            this.field();
            this.state = 502;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 498;
                this.match(UnvibeParser.T__13);
                this.state = 499;
                this.field();
                }
                }
                this.state = 504;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 505;
            this.match(UnvibeParser.T__3);
            this.state = 506;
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
            this.state = 508;
            this.match(UnvibeParser.T__48);
            this.state = 509;
            this.match(UnvibeParser.IDENT);
            this.state = 510;
            this.match(UnvibeParser.T__6);
            this.state = 511;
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
            this.state = 513;
            this.match(UnvibeParser.T__49);
            this.state = 514;
            this.match(UnvibeParser.T__38);
            this.state = 523;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 515;
                this.expression();
                this.state = 520;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 516;
                    this.match(UnvibeParser.T__13);
                    this.state = 517;
                    this.expression();
                    }
                    }
                    this.state = 522;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 525;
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
            this.state = 527;
            this.match(UnvibeParser.T__38);
            this.state = 536;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 528;
                this.expression();
                this.state = 533;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 529;
                    this.match(UnvibeParser.T__13);
                    this.state = 530;
                    this.expression();
                    }
                    }
                    this.state = 535;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 538;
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
            this.state = 540;
            this.match(UnvibeParser.T__50);
            this.state = 549;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 541;
                this.mapEntry();
                this.state = 546;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 542;
                    this.match(UnvibeParser.T__13);
                    this.state = 543;
                    this.mapEntry();
                    }
                    }
                    this.state = 548;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 551;
            this.match(UnvibeParser.T__3);
            this.state = 552;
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
            this.state = 554;
            this.expression();
            this.state = 555;
            this.match(UnvibeParser.T__51);
            this.state = 556;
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
            this.state = 584;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 56, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 558;
                this.match(UnvibeParser.T__52);
                this.state = 559;
                _la = this.tokenStream.LA(1);
                if(!(_la === 50 || _la === 54)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 560;
                this.generators();
                this.state = 563;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 55) {
                    {
                    this.state = 561;
                    this.match(UnvibeParser.T__54);
                    this.state = 562;
                    this.expression();
                    }
                }

                this.state = 565;
                this.match(UnvibeParser.T__55);
                this.state = 566;
                this.expression();
                this.state = 567;
                this.match(UnvibeParser.T__3);
                this.state = 568;
                this.match(UnvibeParser.T__52);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 570;
                this.match(UnvibeParser.T__52);
                this.state = 571;
                this.match(UnvibeParser.T__50);
                this.state = 572;
                this.generators();
                this.state = 575;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 55) {
                    {
                    this.state = 573;
                    this.match(UnvibeParser.T__54);
                    this.state = 574;
                    this.expression();
                    }
                }

                this.state = 577;
                this.match(UnvibeParser.T__55);
                this.state = 578;
                this.expression();
                this.state = 579;
                this.match(UnvibeParser.T__51);
                this.state = 580;
                this.expression();
                this.state = 581;
                this.match(UnvibeParser.T__3);
                this.state = 582;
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
            this.state = 586;
            this.generator();
            this.state = 591;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 587;
                this.match(UnvibeParser.T__13);
                this.state = 588;
                this.generator();
                }
                }
                this.state = 593;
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
            this.state = 601;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 58, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 594;
                this.match(UnvibeParser.IDENT);
                this.state = 595;
                this.match(UnvibeParser.T__16);
                this.state = 596;
                this.valueExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 597;
                this.pattern();
                this.state = 598;
                this.match(UnvibeParser.T__56);
                this.state = 599;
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
            this.state = 603;
            _la = this.tokenStream.LA(1);
            if(!(_la === 62 || _la === 64)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 607;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 13) {
                {
                this.state = 604;
                this.match(UnvibeParser.T__12);
                this.state = 605;
                this.match(UnvibeParser.IDENT);
                this.state = 606;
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
            this.state = 609;
            this.match(UnvibeParser.T__57);
            this.state = 610;
            this.valueExpression();
            this.state = 612;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 611;
                this.matchCase();
                }
                }
                this.state = 614;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 59);
            this.state = 616;
            this.match(UnvibeParser.T__3);
            this.state = 617;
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
            this.state = 619;
            this.match(UnvibeParser.T__58);
            this.state = 620;
            this.pattern();
            this.state = 621;
            this.match(UnvibeParser.T__18);
            this.state = 622;
            this.expression();
            this.state = 623;
            this.match(UnvibeParser.T__3);
            this.state = 624;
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
            this.state = 626;
            this.match(UnvibeParser.T__59);
            this.state = 627;
            this.binders();
            this.state = 628;
            this.match(UnvibeParser.T__54);
            this.state = 629;
            this.expression();
            this.state = 630;
            this.match(UnvibeParser.T__3);
            this.state = 631;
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
            this.state = 633;
            this.match(UnvibeParser.T__60);
            this.state = 634;
            this.binders();
            this.state = 635;
            this.match(UnvibeParser.T__54);
            this.state = 636;
            this.expression();
            this.state = 637;
            this.match(UnvibeParser.T__3);
            this.state = 638;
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
            this.state = 640;
            this.binder();
            this.state = 645;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 641;
                this.match(UnvibeParser.T__13);
                this.state = 642;
                this.binder();
                }
                }
                this.state = 647;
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
            this.state = 648;
            this.match(UnvibeParser.IDENT);
            this.state = 653;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__9:
                {
                this.state = 649;
                this.match(UnvibeParser.T__9);
                this.state = 650;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__16:
                {
                this.state = 651;
                this.match(UnvibeParser.T__16);
                this.state = 652;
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
        4,1,67,656,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,7,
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
        1,6,1,6,1,6,3,6,176,8,6,3,6,178,8,6,3,6,180,8,6,1,6,1,6,1,6,1,7,
        1,7,1,7,1,7,1,7,1,7,1,7,1,7,1,8,1,8,1,8,1,8,1,8,1,8,3,8,199,8,8,
        1,8,1,8,1,8,1,9,1,9,1,9,1,10,1,10,1,10,1,11,1,11,1,11,4,11,213,8,
        11,11,11,12,11,214,1,11,1,11,1,11,1,12,1,12,4,12,222,8,12,11,12,
        12,12,223,1,12,1,12,1,12,1,13,1,13,1,13,1,13,1,14,1,14,1,14,1,14,
        1,15,1,15,1,15,3,15,240,8,15,1,15,1,15,3,15,244,8,15,1,15,3,15,247,
        8,15,1,15,1,15,1,15,1,15,1,15,1,16,1,16,1,16,1,16,5,16,258,8,16,
        10,16,12,16,261,9,16,3,16,263,8,16,1,16,1,16,1,17,1,17,1,17,1,17,
        1,18,1,18,1,18,3,18,274,8,18,1,19,1,19,1,19,1,19,1,19,1,19,1,19,
        1,20,1,20,1,20,1,20,1,20,1,20,1,20,1,20,3,20,291,8,20,1,21,1,21,
        1,21,1,21,1,21,1,21,1,21,1,22,1,22,1,22,3,22,303,8,22,1,23,1,23,
        1,23,1,23,1,23,3,23,310,8,23,3,23,312,8,23,1,24,1,24,1,24,5,24,317,
        8,24,10,24,12,24,320,9,24,1,25,1,25,1,25,5,25,325,8,25,10,25,12,
        25,328,9,25,1,26,1,26,1,26,3,26,333,8,26,1,27,1,27,1,27,1,27,3,27,
        339,8,27,1,28,1,28,1,28,1,28,1,28,1,28,1,28,1,28,1,28,1,28,1,28,
        1,28,1,28,1,28,3,28,355,8,28,1,29,1,29,1,30,1,30,1,30,5,30,362,8,
        30,10,30,12,30,365,9,30,1,31,1,31,1,31,5,31,370,8,31,10,31,12,31,
        373,9,31,1,32,1,32,1,32,5,32,378,8,32,10,32,12,32,381,9,32,1,33,
        1,33,1,33,3,33,386,8,33,1,34,1,34,5,34,390,8,34,10,34,12,34,393,
        9,34,1,35,1,35,1,35,1,35,5,35,399,8,35,10,35,12,35,402,9,35,3,35,
        404,8,35,1,35,1,35,1,35,1,35,1,35,1,35,1,35,3,35,413,8,35,1,36,1,
        36,3,36,417,8,36,1,37,1,37,1,37,1,37,1,37,4,37,424,8,37,11,37,12,
        37,425,1,37,3,37,429,8,37,1,37,1,37,1,37,1,38,1,38,1,38,1,38,1,38,
        1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,1,38,
        1,38,1,38,1,38,1,38,3,38,456,8,38,1,39,1,39,1,39,1,39,5,39,462,8,
        39,10,39,12,39,465,9,39,3,39,467,8,39,1,39,1,39,1,39,1,40,1,40,1,
        40,1,40,5,40,476,8,40,10,40,12,40,479,9,40,3,40,481,8,40,1,40,1,
        40,1,40,1,41,1,41,1,41,1,41,1,42,1,42,1,42,3,42,493,8,42,1,43,1,
        43,1,44,1,44,1,44,1,44,5,44,501,8,44,10,44,12,44,504,9,44,1,44,1,
        44,1,44,1,45,1,45,1,45,1,45,1,45,1,46,1,46,1,46,1,46,1,46,5,46,519,
        8,46,10,46,12,46,522,9,46,3,46,524,8,46,1,46,1,46,1,47,1,47,1,47,
        1,47,5,47,532,8,47,10,47,12,47,535,9,47,3,47,537,8,47,1,47,1,47,
        1,48,1,48,1,48,1,48,5,48,545,8,48,10,48,12,48,548,9,48,3,48,550,
        8,48,1,48,1,48,1,48,1,49,1,49,1,49,1,49,1,50,1,50,1,50,1,50,1,50,
        3,50,564,8,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,
        3,50,576,8,50,1,50,1,50,1,50,1,50,1,50,1,50,1,50,3,50,585,8,50,1,
        51,1,51,1,51,5,51,590,8,51,10,51,12,51,593,9,51,1,52,1,52,1,52,1,
        52,1,52,1,52,1,52,3,52,602,8,52,1,53,1,53,1,53,1,53,3,53,608,8,53,
        1,54,1,54,1,54,4,54,613,8,54,11,54,12,54,614,1,54,1,54,1,54,1,55,
        1,55,1,55,1,55,1,55,1,55,1,55,1,56,1,56,1,56,1,56,1,56,1,56,1,56,
        1,57,1,57,1,57,1,57,1,57,1,57,1,57,1,58,1,58,1,58,5,58,644,8,58,
        10,58,12,58,647,9,58,1,59,1,59,1,59,1,59,1,59,3,59,654,8,59,1,59,
        0,0,60,0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,
        42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84,
        86,88,90,92,94,96,98,100,102,104,106,108,110,112,114,116,118,0,4,
        1,0,33,35,1,0,36,38,2,0,50,50,54,54,2,0,62,62,64,64,689,0,123,1,
        0,0,0,2,133,1,0,0,0,4,135,1,0,0,0,6,138,1,0,0,0,8,143,1,0,0,0,10,
        164,1,0,0,0,12,166,1,0,0,0,14,184,1,0,0,0,16,192,1,0,0,0,18,203,
        1,0,0,0,20,206,1,0,0,0,22,209,1,0,0,0,24,219,1,0,0,0,26,228,1,0,
        0,0,28,232,1,0,0,0,30,236,1,0,0,0,32,253,1,0,0,0,34,266,1,0,0,0,
        36,273,1,0,0,0,38,275,1,0,0,0,40,290,1,0,0,0,42,292,1,0,0,0,44,299,
        1,0,0,0,46,304,1,0,0,0,48,313,1,0,0,0,50,321,1,0,0,0,52,332,1,0,
        0,0,54,334,1,0,0,0,56,354,1,0,0,0,58,356,1,0,0,0,60,358,1,0,0,0,
        62,366,1,0,0,0,64,374,1,0,0,0,66,385,1,0,0,0,68,387,1,0,0,0,70,412,
        1,0,0,0,72,416,1,0,0,0,74,428,1,0,0,0,76,455,1,0,0,0,78,457,1,0,
        0,0,80,471,1,0,0,0,82,485,1,0,0,0,84,492,1,0,0,0,86,494,1,0,0,0,
        88,496,1,0,0,0,90,508,1,0,0,0,92,513,1,0,0,0,94,527,1,0,0,0,96,540,
        1,0,0,0,98,554,1,0,0,0,100,584,1,0,0,0,102,586,1,0,0,0,104,601,1,
        0,0,0,106,603,1,0,0,0,108,609,1,0,0,0,110,619,1,0,0,0,112,626,1,
        0,0,0,114,633,1,0,0,0,116,640,1,0,0,0,118,648,1,0,0,0,120,122,3,
        2,1,0,121,120,1,0,0,0,122,125,1,0,0,0,123,121,1,0,0,0,123,124,1,
        0,0,0,124,126,1,0,0,0,125,123,1,0,0,0,126,127,5,0,0,1,127,1,1,0,
        0,0,128,134,3,6,3,0,129,131,3,4,2,0,130,129,1,0,0,0,130,131,1,0,
        0,0,131,132,1,0,0,0,132,134,3,8,4,0,133,128,1,0,0,0,133,130,1,0,
        0,0,134,3,1,0,0,0,135,136,5,1,0,0,136,137,5,64,0,0,137,5,1,0,0,0,
        138,141,5,2,0,0,139,142,5,64,0,0,140,142,3,28,14,0,141,139,1,0,0,
        0,141,140,1,0,0,0,142,7,1,0,0,0,143,144,5,3,0,0,144,148,5,62,0,0,
        145,147,3,10,5,0,146,145,1,0,0,0,147,150,1,0,0,0,148,146,1,0,0,0,
        148,149,1,0,0,0,149,151,1,0,0,0,150,148,1,0,0,0,151,152,5,4,0,0,
        152,153,5,3,0,0,153,9,1,0,0,0,154,156,3,4,2,0,155,154,1,0,0,0,155,
        156,1,0,0,0,156,157,1,0,0,0,157,165,3,30,15,0,158,160,3,4,2,0,159,
        158,1,0,0,0,159,160,1,0,0,0,160,161,1,0,0,0,161,165,3,12,6,0,162,
        165,3,22,11,0,163,165,3,24,12,0,164,155,1,0,0,0,164,159,1,0,0,0,
        164,162,1,0,0,0,164,163,1,0,0,0,165,11,1,0,0,0,166,167,5,62,0,0,
        167,179,5,62,0,0,168,169,3,14,7,0,169,170,3,18,9,0,170,171,3,20,
        10,0,171,180,1,0,0,0,172,177,3,16,8,0,173,175,3,18,9,0,174,176,3,
        20,10,0,175,174,1,0,0,0,175,176,1,0,0,0,176,178,1,0,0,0,177,173,
        1,0,0,0,177,178,1,0,0,0,178,180,1,0,0,0,179,168,1,0,0,0,179,172,
        1,0,0,0,180,181,1,0,0,0,181,182,5,4,0,0,182,183,5,62,0,0,183,13,
        1,0,0,0,184,185,5,62,0,0,185,186,5,62,0,0,186,187,3,26,13,0,187,
        188,5,62,0,0,188,189,3,26,13,0,189,190,5,4,0,0,190,191,5,62,0,0,
        191,15,1,0,0,0,192,193,5,62,0,0,193,194,5,62,0,0,194,198,3,26,13,
        0,195,196,3,26,13,0,196,197,3,26,13,0,197,199,1,0,0,0,198,195,1,
        0,0,0,198,199,1,0,0,0,199,200,1,0,0,0,200,201,5,4,0,0,201,202,5,
        62,0,0,202,17,1,0,0,0,203,204,5,62,0,0,204,205,5,64,0,0,205,19,1,
        0,0,0,206,207,5,62,0,0,207,208,3,26,13,0,208,21,1,0,0,0,209,212,
        5,5,0,0,210,213,3,26,13,0,211,213,3,28,14,0,212,210,1,0,0,0,212,
        211,1,0,0,0,213,214,1,0,0,0,214,212,1,0,0,0,214,215,1,0,0,0,215,
        216,1,0,0,0,216,217,5,4,0,0,217,218,5,5,0,0,218,23,1,0,0,0,219,221,
        5,6,0,0,220,222,5,62,0,0,221,220,1,0,0,0,222,223,1,0,0,0,223,221,
        1,0,0,0,223,224,1,0,0,0,224,225,1,0,0,0,225,226,5,4,0,0,226,227,
        5,6,0,0,227,25,1,0,0,0,228,229,5,62,0,0,229,230,5,7,0,0,230,231,
        5,62,0,0,231,27,1,0,0,0,232,233,5,62,0,0,233,234,5,7,0,0,234,235,
        5,8,0,0,235,29,1,0,0,0,236,237,5,9,0,0,237,239,5,62,0,0,238,240,
        3,32,16,0,239,238,1,0,0,0,239,240,1,0,0,0,240,246,1,0,0,0,241,243,
        5,10,0,0,242,244,5,11,0,0,243,242,1,0,0,0,243,244,1,0,0,0,244,245,
        1,0,0,0,245,247,3,58,29,0,246,241,1,0,0,0,246,247,1,0,0,0,247,248,
        1,0,0,0,248,249,5,12,0,0,249,250,3,36,18,0,250,251,5,4,0,0,251,252,
        5,9,0,0,252,31,1,0,0,0,253,262,5,13,0,0,254,259,3,34,17,0,255,256,
        5,14,0,0,256,258,3,34,17,0,257,255,1,0,0,0,258,261,1,0,0,0,259,257,
        1,0,0,0,259,260,1,0,0,0,260,263,1,0,0,0,261,259,1,0,0,0,262,254,
        1,0,0,0,262,263,1,0,0,0,263,264,1,0,0,0,264,265,5,15,0,0,265,33,
        1,0,0,0,266,267,5,62,0,0,267,268,5,10,0,0,268,269,3,58,29,0,269,
        35,1,0,0,0,270,274,3,38,19,0,271,274,3,42,21,0,272,274,3,44,22,0,
        273,270,1,0,0,0,273,271,1,0,0,0,273,272,1,0,0,0,274,37,1,0,0,0,275,
        276,5,16,0,0,276,277,3,86,43,0,277,278,5,12,0,0,278,279,3,40,20,
        0,279,280,5,17,0,0,280,281,3,36,18,0,281,39,1,0,0,0,282,291,3,58,
        29,0,283,284,5,18,0,0,284,285,3,36,18,0,285,286,5,19,0,0,286,287,
        3,40,20,0,287,288,5,20,0,0,288,289,3,40,20,0,289,291,1,0,0,0,290,
        282,1,0,0,0,290,283,1,0,0,0,291,41,1,0,0,0,292,293,5,18,0,0,293,
        294,3,36,18,0,294,295,5,19,0,0,295,296,3,36,18,0,296,297,5,20,0,
        0,297,298,3,36,18,0,298,43,1,0,0,0,299,302,3,46,23,0,300,301,5,21,
        0,0,301,303,3,46,23,0,302,300,1,0,0,0,302,303,1,0,0,0,303,45,1,0,
        0,0,304,311,3,48,24,0,305,309,5,22,0,0,306,310,3,38,19,0,307,310,
        3,42,21,0,308,310,3,46,23,0,309,306,1,0,0,0,309,307,1,0,0,0,309,
        308,1,0,0,0,310,312,1,0,0,0,311,305,1,0,0,0,311,312,1,0,0,0,312,
        47,1,0,0,0,313,318,3,50,25,0,314,315,5,23,0,0,315,317,3,50,25,0,
        316,314,1,0,0,0,317,320,1,0,0,0,318,316,1,0,0,0,318,319,1,0,0,0,
        319,49,1,0,0,0,320,318,1,0,0,0,321,326,3,52,26,0,322,323,5,24,0,
        0,323,325,3,52,26,0,324,322,1,0,0,0,325,328,1,0,0,0,326,324,1,0,
        0,0,326,327,1,0,0,0,327,51,1,0,0,0,328,326,1,0,0,0,329,330,5,25,
        0,0,330,333,3,52,26,0,331,333,3,54,27,0,332,329,1,0,0,0,332,331,
        1,0,0,0,333,53,1,0,0,0,334,338,3,58,29,0,335,336,3,56,28,0,336,337,
        3,58,29,0,337,339,1,0,0,0,338,335,1,0,0,0,338,339,1,0,0,0,339,55,
        1,0,0,0,340,355,5,12,0,0,341,355,5,26,0,0,342,355,5,27,0,0,343,355,
        5,28,0,0,344,355,5,29,0,0,345,355,5,30,0,0,346,355,5,17,0,0,347,
        348,5,25,0,0,348,355,5,17,0,0,349,350,5,31,0,0,350,355,5,32,0,0,
        351,352,5,25,0,0,352,353,5,31,0,0,353,355,5,32,0,0,354,340,1,0,0,
        0,354,341,1,0,0,0,354,342,1,0,0,0,354,343,1,0,0,0,354,344,1,0,0,
        0,354,345,1,0,0,0,354,346,1,0,0,0,354,347,1,0,0,0,354,349,1,0,0,
        0,354,351,1,0,0,0,355,57,1,0,0,0,356,357,3,60,30,0,357,59,1,0,0,
        0,358,363,3,62,31,0,359,360,7,0,0,0,360,362,3,62,31,0,361,359,1,
        0,0,0,362,365,1,0,0,0,363,361,1,0,0,0,363,364,1,0,0,0,364,61,1,0,
        0,0,365,363,1,0,0,0,366,371,3,64,32,0,367,368,7,1,0,0,368,370,3,
        64,32,0,369,367,1,0,0,0,370,373,1,0,0,0,371,369,1,0,0,0,371,372,
        1,0,0,0,372,63,1,0,0,0,373,371,1,0,0,0,374,379,3,66,33,0,375,376,
        5,8,0,0,376,378,3,66,33,0,377,375,1,0,0,0,378,381,1,0,0,0,379,377,
        1,0,0,0,379,380,1,0,0,0,380,65,1,0,0,0,381,379,1,0,0,0,382,383,5,
        37,0,0,383,386,3,66,33,0,384,386,3,68,34,0,385,382,1,0,0,0,385,384,
        1,0,0,0,386,67,1,0,0,0,387,391,3,76,38,0,388,390,3,70,35,0,389,388,
        1,0,0,0,390,393,1,0,0,0,391,389,1,0,0,0,391,392,1,0,0,0,392,69,1,
        0,0,0,393,391,1,0,0,0,394,403,5,13,0,0,395,400,3,72,36,0,396,397,
        5,14,0,0,397,399,3,72,36,0,398,396,1,0,0,0,399,402,1,0,0,0,400,398,
        1,0,0,0,400,401,1,0,0,0,401,404,1,0,0,0,402,400,1,0,0,0,403,395,
        1,0,0,0,403,404,1,0,0,0,404,405,1,0,0,0,405,413,5,15,0,0,406,407,
        5,7,0,0,407,413,3,84,42,0,408,409,5,39,0,0,409,410,3,36,18,0,410,
        411,5,40,0,0,411,413,1,0,0,0,412,394,1,0,0,0,412,406,1,0,0,0,412,
        408,1,0,0,0,413,71,1,0,0,0,414,417,3,74,37,0,415,417,3,36,18,0,416,
        414,1,0,0,0,416,415,1,0,0,0,417,73,1,0,0,0,418,429,5,62,0,0,419,
        420,5,13,0,0,420,423,5,62,0,0,421,422,5,14,0,0,422,424,5,62,0,0,
        423,421,1,0,0,0,424,425,1,0,0,0,425,423,1,0,0,0,425,426,1,0,0,0,
        426,427,1,0,0,0,427,429,5,15,0,0,428,418,1,0,0,0,428,419,1,0,0,0,
        429,430,1,0,0,0,430,431,5,41,0,0,431,432,3,36,18,0,432,75,1,0,0,
        0,433,456,3,86,43,0,434,456,5,64,0,0,435,456,5,63,0,0,436,456,5,
        42,0,0,437,456,5,43,0,0,438,456,5,44,0,0,439,456,5,45,0,0,440,441,
        5,13,0,0,441,442,3,36,18,0,442,443,5,15,0,0,443,456,1,0,0,0,444,
        456,3,78,39,0,445,456,3,80,40,0,446,456,3,88,44,0,447,456,3,90,45,
        0,448,456,3,92,46,0,449,456,3,94,47,0,450,456,3,96,48,0,451,456,
        3,100,50,0,452,456,3,108,54,0,453,456,3,112,56,0,454,456,3,114,57,
        0,455,433,1,0,0,0,455,434,1,0,0,0,455,435,1,0,0,0,455,436,1,0,0,
        0,455,437,1,0,0,0,455,438,1,0,0,0,455,439,1,0,0,0,455,440,1,0,0,
        0,455,444,1,0,0,0,455,445,1,0,0,0,455,446,1,0,0,0,455,447,1,0,0,
        0,455,448,1,0,0,0,455,449,1,0,0,0,455,450,1,0,0,0,455,451,1,0,0,
        0,455,452,1,0,0,0,455,453,1,0,0,0,455,454,1,0,0,0,456,77,1,0,0,0,
        457,466,5,46,0,0,458,463,3,82,41,0,459,460,5,14,0,0,460,462,3,82,
        41,0,461,459,1,0,0,0,462,465,1,0,0,0,463,461,1,0,0,0,463,464,1,0,
        0,0,464,467,1,0,0,0,465,463,1,0,0,0,466,458,1,0,0,0,466,467,1,0,
        0,0,467,468,1,0,0,0,468,469,5,4,0,0,469,470,5,46,0,0,470,79,1,0,
        0,0,471,480,5,47,0,0,472,477,3,82,41,0,473,474,5,14,0,0,474,476,
        3,82,41,0,475,473,1,0,0,0,476,479,1,0,0,0,477,475,1,0,0,0,477,478,
        1,0,0,0,478,481,1,0,0,0,479,477,1,0,0,0,480,472,1,0,0,0,480,481,
        1,0,0,0,481,482,1,0,0,0,482,483,5,4,0,0,483,484,5,47,0,0,484,81,
        1,0,0,0,485,486,3,84,42,0,486,487,5,10,0,0,487,488,3,36,18,0,488,
        83,1,0,0,0,489,493,3,86,43,0,490,493,5,64,0,0,491,493,5,45,0,0,492,
        489,1,0,0,0,492,490,1,0,0,0,492,491,1,0,0,0,493,85,1,0,0,0,494,495,
        5,62,0,0,495,87,1,0,0,0,496,497,5,48,0,0,497,502,3,82,41,0,498,499,
        5,14,0,0,499,501,3,82,41,0,500,498,1,0,0,0,501,504,1,0,0,0,502,500,
        1,0,0,0,502,503,1,0,0,0,503,505,1,0,0,0,504,502,1,0,0,0,505,506,
        5,4,0,0,506,507,5,48,0,0,507,89,1,0,0,0,508,509,5,49,0,0,509,510,
        5,62,0,0,510,511,5,7,0,0,511,512,3,58,29,0,512,91,1,0,0,0,513,514,
        5,50,0,0,514,523,5,39,0,0,515,520,3,36,18,0,516,517,5,14,0,0,517,
        519,3,36,18,0,518,516,1,0,0,0,519,522,1,0,0,0,520,518,1,0,0,0,520,
        521,1,0,0,0,521,524,1,0,0,0,522,520,1,0,0,0,523,515,1,0,0,0,523,
        524,1,0,0,0,524,525,1,0,0,0,525,526,5,40,0,0,526,93,1,0,0,0,527,
        536,5,39,0,0,528,533,3,36,18,0,529,530,5,14,0,0,530,532,3,36,18,
        0,531,529,1,0,0,0,532,535,1,0,0,0,533,531,1,0,0,0,533,534,1,0,0,
        0,534,537,1,0,0,0,535,533,1,0,0,0,536,528,1,0,0,0,536,537,1,0,0,
        0,537,538,1,0,0,0,538,539,5,40,0,0,539,95,1,0,0,0,540,549,5,51,0,
        0,541,546,3,98,49,0,542,543,5,14,0,0,543,545,3,98,49,0,544,542,1,
        0,0,0,545,548,1,0,0,0,546,544,1,0,0,0,546,547,1,0,0,0,547,550,1,
        0,0,0,548,546,1,0,0,0,549,541,1,0,0,0,549,550,1,0,0,0,550,551,1,
        0,0,0,551,552,5,4,0,0,552,553,5,51,0,0,553,97,1,0,0,0,554,555,3,
        36,18,0,555,556,5,52,0,0,556,557,3,36,18,0,557,99,1,0,0,0,558,559,
        5,53,0,0,559,560,7,2,0,0,560,563,3,102,51,0,561,562,5,55,0,0,562,
        564,3,36,18,0,563,561,1,0,0,0,563,564,1,0,0,0,564,565,1,0,0,0,565,
        566,5,56,0,0,566,567,3,36,18,0,567,568,5,4,0,0,568,569,5,53,0,0,
        569,585,1,0,0,0,570,571,5,53,0,0,571,572,5,51,0,0,572,575,3,102,
        51,0,573,574,5,55,0,0,574,576,3,36,18,0,575,573,1,0,0,0,575,576,
        1,0,0,0,576,577,1,0,0,0,577,578,5,56,0,0,578,579,3,36,18,0,579,580,
        5,52,0,0,580,581,3,36,18,0,581,582,5,4,0,0,582,583,5,53,0,0,583,
        585,1,0,0,0,584,558,1,0,0,0,584,570,1,0,0,0,585,101,1,0,0,0,586,
        591,3,104,52,0,587,588,5,14,0,0,588,590,3,104,52,0,589,587,1,0,0,
        0,590,593,1,0,0,0,591,589,1,0,0,0,591,592,1,0,0,0,592,103,1,0,0,
        0,593,591,1,0,0,0,594,595,5,62,0,0,595,596,5,17,0,0,596,602,3,58,
        29,0,597,598,3,106,53,0,598,599,5,57,0,0,599,600,3,58,29,0,600,602,
        1,0,0,0,601,594,1,0,0,0,601,597,1,0,0,0,602,105,1,0,0,0,603,607,
        7,3,0,0,604,605,5,13,0,0,605,606,5,62,0,0,606,608,5,15,0,0,607,604,
        1,0,0,0,607,608,1,0,0,0,608,107,1,0,0,0,609,610,5,58,0,0,610,612,
        3,58,29,0,611,613,3,110,55,0,612,611,1,0,0,0,613,614,1,0,0,0,614,
        612,1,0,0,0,614,615,1,0,0,0,615,616,1,0,0,0,616,617,5,4,0,0,617,
        618,5,58,0,0,618,109,1,0,0,0,619,620,5,59,0,0,620,621,3,106,53,0,
        621,622,5,19,0,0,622,623,3,36,18,0,623,624,5,4,0,0,624,625,5,59,
        0,0,625,111,1,0,0,0,626,627,5,60,0,0,627,628,3,116,58,0,628,629,
        5,55,0,0,629,630,3,36,18,0,630,631,5,4,0,0,631,632,5,60,0,0,632,
        113,1,0,0,0,633,634,5,61,0,0,634,635,3,116,58,0,635,636,5,55,0,0,
        636,637,3,36,18,0,637,638,5,4,0,0,638,639,5,61,0,0,639,115,1,0,0,
        0,640,645,3,118,59,0,641,642,5,14,0,0,642,644,3,118,59,0,643,641,
        1,0,0,0,644,647,1,0,0,0,645,643,1,0,0,0,645,646,1,0,0,0,646,117,
        1,0,0,0,647,645,1,0,0,0,648,653,5,62,0,0,649,650,5,10,0,0,650,654,
        3,58,29,0,651,652,5,17,0,0,652,654,3,58,29,0,653,649,1,0,0,0,653,
        651,1,0,0,0,654,119,1,0,0,0,63,123,130,133,141,148,155,159,164,175,
        177,179,198,212,214,223,239,243,246,259,262,273,290,302,309,311,
        318,326,332,338,354,363,371,379,385,391,400,403,412,416,425,428,
        455,463,466,477,480,492,502,520,523,533,536,546,549,563,575,584,
        591,601,607,614,645,653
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
    public qualifiedSymbol(): QualifiedSymbolContext[];
    public qualifiedSymbol(i: number): QualifiedSymbolContext | null;
    public qualifiedSymbol(i?: number): QualifiedSymbolContext[] | QualifiedSymbolContext | null {
        if (i === undefined) {
            return this.getRuleContexts(QualifiedSymbolContext);
        }

        return this.getRuleContext(i, QualifiedSymbolContext);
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
