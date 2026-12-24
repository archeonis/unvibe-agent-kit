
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
    public static readonly RULE_refinementBound = 11;
    public static readonly RULE_requiresBlock = 12;
    public static readonly RULE_providesBlock = 13;
    public static readonly RULE_qualifiedSymbol = 14;
    public static readonly RULE_wildcard = 15;
    public static readonly RULE_typeDecl = 16;
    public static readonly RULE_parameters = 17;
    public static readonly RULE_parameter = 18;
    public static readonly RULE_expression = 19;
    public static readonly RULE_letExpression = 20;
    public static readonly RULE_letValue = 21;
    public static readonly RULE_ifExpression = 22;
    public static readonly RULE_iffExpression = 23;
    public static readonly RULE_implication = 24;
    public static readonly RULE_disjunction = 25;
    public static readonly RULE_conjunction = 26;
    public static readonly RULE_negation = 27;
    public static readonly RULE_comparison = 28;
    public static readonly RULE_comparisonOperator = 29;
    public static readonly RULE_valueExpression = 30;
    public static readonly RULE_collectionExpression = 31;
    public static readonly RULE_additive = 32;
    public static readonly RULE_multiplicative = 33;
    public static readonly RULE_unary = 34;
    public static readonly RULE_postfix = 35;
    public static readonly RULE_postfixSuffix = 36;
    public static readonly RULE_argument = 37;
    public static readonly RULE_binderBody = 38;
    public static readonly RULE_primary = 39;
    public static readonly RULE_productBlock = 40;
    public static readonly RULE_recordBlock = 41;
    public static readonly RULE_field = 42;
    public static readonly RULE_fieldName = 43;
    public static readonly RULE_name = 44;
    public static readonly RULE_sumBlock = 45;
    public static readonly RULE_recursiveType = 46;
    public static readonly RULE_setLiteral = 47;
    public static readonly RULE_listLiteral = 48;
    public static readonly RULE_mapBlock = 49;
    public static readonly RULE_mapEntry = 50;
    public static readonly RULE_collectBlock = 51;
    public static readonly RULE_generators = 52;
    public static readonly RULE_generator = 53;
    public static readonly RULE_pattern = 54;
    public static readonly RULE_matchBlock = 55;
    public static readonly RULE_matchCase = 56;
    public static readonly RULE_forallBlock = 57;
    public static readonly RULE_existsBlock = 58;
    public static readonly RULE_binders = 59;
    public static readonly RULE_binder = 60;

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
        "refinementGluing", "refinementBound", "requiresBlock", "providesBlock", 
        "qualifiedSymbol", "wildcard", "typeDecl", "parameters", "parameter", 
        "expression", "letExpression", "letValue", "ifExpression", "iffExpression", 
        "implication", "disjunction", "conjunction", "negation", "comparison", 
        "comparisonOperator", "valueExpression", "collectionExpression", 
        "additive", "multiplicative", "unary", "postfix", "postfixSuffix", 
        "argument", "binderBody", "primary", "productBlock", "recordBlock", 
        "field", "fieldName", "name", "sumBlock", "recursiveType", "setLiteral", 
        "listLiteral", "mapBlock", "mapEntry", "collectBlock", "generators", 
        "generator", "pattern", "matchBlock", "matchCase", "forallBlock", 
        "existsBlock", "binders", "binder",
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
            this.state = 125;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 14) !== 0)) {
                {
                {
                this.state = 122;
                this.topLevel();
                }
                }
                this.state = 127;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 128;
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
            this.state = 135;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 130;
                this.importDecl();
                }
                break;
            case UnvibeParser.T__0:
            case UnvibeParser.T__2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 132;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 131;
                    this.metadata();
                    }
                }

                this.state = 134;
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
            this.state = 137;
            this.match(UnvibeParser.T__0);
            this.state = 138;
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
            this.state = 140;
            this.match(UnvibeParser.T__1);
            this.state = 143;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.STRING:
                {
                this.state = 141;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.IDENT:
                {
                this.state = 142;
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
            this.state = 145;
            this.match(UnvibeParser.T__2);
            this.state = 146;
            this.match(UnvibeParser.IDENT);
            this.state = 150;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while ((((_la) & ~0x1F) === 0 && ((1 << _la) & 610) !== 0) || _la === 62) {
                {
                {
                this.state = 147;
                this.moduleMember();
                }
                }
                this.state = 152;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 153;
            this.match(UnvibeParser.T__3);
            this.state = 154;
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
            this.state = 166;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 7, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 157;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 156;
                    this.metadata();
                    }
                }

                this.state = 159;
                this.typeDecl();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 161;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 1) {
                    {
                    this.state = 160;
                    this.metadata();
                    }
                }

                this.state = 163;
                this.refinementDecl();
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 164;
                this.requiresBlock();
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 165;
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
            this.state = 168;
            this.match(UnvibeParser.IDENT);
            this.state = 169;
            this.match(UnvibeParser.IDENT);
            this.state = 181;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 10, this.context) ) {
            case 1:
                {
                this.state = 170;
                this.refinementAbstract();
                this.state = 171;
                this.refinementConcrete();
                this.state = 172;
                this.refinementGluing();
                }
                break;
            case 2:
                {
                this.state = 174;
                this.refinementClaim();
                this.state = 179;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 9, this.context) ) {
                case 1:
                    {
                    this.state = 175;
                    this.refinementConcrete();
                    this.state = 177;
                    this.errorHandler.sync(this);
                    switch (this.interpreter.adaptivePredict(this.tokenStream, 8, this.context) ) {
                    case 1:
                        {
                        this.state = 176;
                        this.refinementGluing();
                        }
                        break;
                    }
                    }
                    break;
                }
                }
                break;
            }
            this.state = 186;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 62) {
                {
                {
                this.state = 183;
                this.refinementBound();
                }
                }
                this.state = 188;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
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
    public refinementAbstract(): RefinementAbstractContext {
        let localContext = new RefinementAbstractContext(this.context, this.state);
        this.enterRule(localContext, 14, UnvibeParser.RULE_refinementAbstract);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 192;
            this.match(UnvibeParser.IDENT);
            this.state = 193;
            this.match(UnvibeParser.IDENT);
            this.state = 194;
            this.qualifiedSymbol();
            this.state = 195;
            this.match(UnvibeParser.IDENT);
            this.state = 196;
            this.qualifiedSymbol();
            this.state = 197;
            this.match(UnvibeParser.T__3);
            this.state = 198;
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
            this.state = 200;
            this.match(UnvibeParser.IDENT);
            this.state = 201;
            this.match(UnvibeParser.IDENT);
            this.state = 202;
            this.qualifiedSymbol();
            this.state = 206;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 62) {
                {
                this.state = 203;
                this.qualifiedSymbol();
                this.state = 204;
                this.qualifiedSymbol();
                }
            }

            this.state = 208;
            this.match(UnvibeParser.T__3);
            this.state = 209;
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
            this.state = 211;
            this.match(UnvibeParser.IDENT);
            this.state = 212;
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
            this.state = 214;
            this.match(UnvibeParser.IDENT);
            this.state = 215;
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
    public refinementBound(): RefinementBoundContext {
        let localContext = new RefinementBoundContext(this.context, this.state);
        this.enterRule(localContext, 22, UnvibeParser.RULE_refinementBound);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 217;
            this.match(UnvibeParser.IDENT);
            this.state = 218;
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
        this.enterRule(localContext, 24, UnvibeParser.RULE_requiresBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 220;
            this.match(UnvibeParser.T__4);
            this.state = 223;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                this.state = 223;
                this.errorHandler.sync(this);
                switch (this.interpreter.adaptivePredict(this.tokenStream, 13, this.context) ) {
                case 1:
                    {
                    this.state = 221;
                    this.qualifiedSymbol();
                    }
                    break;
                case 2:
                    {
                    this.state = 222;
                    this.wildcard();
                    }
                    break;
                }
                }
                this.state = 225;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 62);
            this.state = 227;
            this.match(UnvibeParser.T__3);
            this.state = 228;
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
        this.enterRule(localContext, 26, UnvibeParser.RULE_providesBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 230;
            this.match(UnvibeParser.T__5);
            this.state = 232;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 231;
                this.match(UnvibeParser.IDENT);
                }
                }
                this.state = 234;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 62);
            this.state = 236;
            this.match(UnvibeParser.T__3);
            this.state = 237;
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
        this.enterRule(localContext, 28, UnvibeParser.RULE_qualifiedSymbol);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 239;
            this.match(UnvibeParser.IDENT);
            this.state = 240;
            this.match(UnvibeParser.T__6);
            this.state = 241;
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
        this.enterRule(localContext, 30, UnvibeParser.RULE_wildcard);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 243;
            this.match(UnvibeParser.IDENT);
            this.state = 244;
            this.match(UnvibeParser.T__6);
            this.state = 245;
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
        this.enterRule(localContext, 32, UnvibeParser.RULE_typeDecl);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 247;
            this.match(UnvibeParser.T__8);
            this.state = 248;
            this.match(UnvibeParser.IDENT);
            this.state = 250;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 13) {
                {
                this.state = 249;
                this.parameters();
                }
            }

            this.state = 257;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 10) {
                {
                this.state = 252;
                this.match(UnvibeParser.T__9);
                this.state = 254;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 11) {
                    {
                    this.state = 253;
                    this.match(UnvibeParser.T__10);
                    }
                }

                this.state = 256;
                this.valueExpression();
                }
            }

            this.state = 259;
            this.match(UnvibeParser.T__11);
            this.state = 260;
            this.expression();
            this.state = 261;
            this.match(UnvibeParser.T__3);
            this.state = 262;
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
        this.enterRule(localContext, 34, UnvibeParser.RULE_parameters);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 264;
            this.match(UnvibeParser.T__12);
            this.state = 273;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 62) {
                {
                this.state = 265;
                this.parameter();
                this.state = 270;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 266;
                    this.match(UnvibeParser.T__13);
                    this.state = 267;
                    this.parameter();
                    }
                    }
                    this.state = 272;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 275;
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
        this.enterRule(localContext, 36, UnvibeParser.RULE_parameter);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 277;
            this.match(UnvibeParser.IDENT);
            this.state = 278;
            this.match(UnvibeParser.T__9);
            this.state = 279;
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
        this.enterRule(localContext, 38, UnvibeParser.RULE_expression);
        try {
            this.state = 284;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__15:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 281;
                this.letExpression();
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 282;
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
                this.state = 283;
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
        this.enterRule(localContext, 40, UnvibeParser.RULE_letExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 286;
            this.match(UnvibeParser.T__15);
            this.state = 287;
            this.name();
            this.state = 288;
            this.match(UnvibeParser.T__11);
            this.state = 289;
            this.letValue();
            this.state = 290;
            this.match(UnvibeParser.T__16);
            this.state = 291;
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
        this.enterRule(localContext, 42, UnvibeParser.RULE_letValue);
        try {
            this.state = 301;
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
                this.state = 293;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__17:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 294;
                this.match(UnvibeParser.T__17);
                this.state = 295;
                this.expression();
                this.state = 296;
                this.match(UnvibeParser.T__18);
                this.state = 297;
                this.letValue();
                this.state = 298;
                this.match(UnvibeParser.T__19);
                this.state = 299;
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
        this.enterRule(localContext, 44, UnvibeParser.RULE_ifExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 303;
            this.match(UnvibeParser.T__17);
            this.state = 304;
            this.expression();
            this.state = 305;
            this.match(UnvibeParser.T__18);
            this.state = 306;
            this.expression();
            this.state = 307;
            this.match(UnvibeParser.T__19);
            this.state = 308;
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
        this.enterRule(localContext, 46, UnvibeParser.RULE_iffExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 310;
            this.implication();
            this.state = 313;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 23, this.context) ) {
            case 1:
                {
                this.state = 311;
                this.match(UnvibeParser.T__20);
                this.state = 312;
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
        this.enterRule(localContext, 48, UnvibeParser.RULE_implication);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 315;
            this.disjunction();
            this.state = 322;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 22) {
                {
                this.state = 316;
                this.match(UnvibeParser.T__21);
                this.state = 320;
                this.errorHandler.sync(this);
                switch (this.tokenStream.LA(1)) {
                case UnvibeParser.T__15:
                    {
                    this.state = 317;
                    this.letExpression();
                    }
                    break;
                case UnvibeParser.T__17:
                    {
                    this.state = 318;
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
                    this.state = 319;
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
        this.enterRule(localContext, 50, UnvibeParser.RULE_disjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 324;
            this.conjunction();
            this.state = 329;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 23) {
                {
                {
                this.state = 325;
                this.match(UnvibeParser.T__22);
                this.state = 326;
                this.conjunction();
                }
                }
                this.state = 331;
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
        this.enterRule(localContext, 52, UnvibeParser.RULE_conjunction);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 332;
            this.negation();
            this.state = 337;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 24) {
                {
                {
                this.state = 333;
                this.match(UnvibeParser.T__23);
                this.state = 334;
                this.negation();
                }
                }
                this.state = 339;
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
        this.enterRule(localContext, 54, UnvibeParser.RULE_negation);
        try {
            this.state = 343;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__24:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 340;
                this.match(UnvibeParser.T__24);
                this.state = 341;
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
                this.state = 342;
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
        this.enterRule(localContext, 56, UnvibeParser.RULE_comparison);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 345;
            this.valueExpression();
            this.state = 349;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 4261548032) !== 0)) {
                {
                this.state = 346;
                this.comparisonOperator();
                this.state = 347;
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
        this.enterRule(localContext, 58, UnvibeParser.RULE_comparisonOperator);
        try {
            this.state = 365;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 30, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 351;
                this.match(UnvibeParser.T__11);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 352;
                this.match(UnvibeParser.T__25);
                }
                break;
            case 3:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 353;
                this.match(UnvibeParser.T__26);
                }
                break;
            case 4:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 354;
                this.match(UnvibeParser.T__27);
                }
                break;
            case 5:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 355;
                this.match(UnvibeParser.T__28);
                }
                break;
            case 6:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 356;
                this.match(UnvibeParser.T__29);
                }
                break;
            case 7:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 357;
                this.match(UnvibeParser.T__16);
                }
                break;
            case 8:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 358;
                this.match(UnvibeParser.T__24);
                this.state = 359;
                this.match(UnvibeParser.T__16);
                }
                break;
            case 9:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 360;
                this.match(UnvibeParser.T__30);
                this.state = 361;
                this.match(UnvibeParser.T__31);
                }
                break;
            case 10:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 362;
                this.match(UnvibeParser.T__24);
                this.state = 363;
                this.match(UnvibeParser.T__30);
                this.state = 364;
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
        this.enterRule(localContext, 60, UnvibeParser.RULE_valueExpression);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 367;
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
        this.enterRule(localContext, 62, UnvibeParser.RULE_collectionExpression);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 369;
            this.additive();
            this.state = 374;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 31, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 370;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 33)) & ~0x1F) === 0 && ((1 << (_la - 33)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 371;
                    this.additive();
                    }
                    }
                }
                this.state = 376;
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
    public additive(): AdditiveContext {
        let localContext = new AdditiveContext(this.context, this.state);
        this.enterRule(localContext, 64, UnvibeParser.RULE_additive);
        let _la: number;
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 377;
            this.multiplicative();
            this.state = 382;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 32, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 378;
                    _la = this.tokenStream.LA(1);
                    if(!(((((_la - 36)) & ~0x1F) === 0 && ((1 << (_la - 36)) & 7) !== 0))) {
                    this.errorHandler.recoverInline(this);
                    }
                    else {
                        this.errorHandler.reportMatch(this);
                        this.consume();
                    }
                    this.state = 379;
                    this.multiplicative();
                    }
                    }
                }
                this.state = 384;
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
    public multiplicative(): MultiplicativeContext {
        let localContext = new MultiplicativeContext(this.context, this.state);
        this.enterRule(localContext, 66, UnvibeParser.RULE_multiplicative);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 385;
            this.unary();
            this.state = 390;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 33, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 386;
                    this.match(UnvibeParser.T__7);
                    this.state = 387;
                    this.unary();
                    }
                    }
                }
                this.state = 392;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 33, this.context);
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
        this.enterRule(localContext, 68, UnvibeParser.RULE_unary);
        try {
            this.state = 396;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__36:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 393;
                this.match(UnvibeParser.T__36);
                this.state = 394;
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
                this.state = 395;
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
        this.enterRule(localContext, 70, UnvibeParser.RULE_postfix);
        try {
            let alternative: number;
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 398;
            this.primary();
            this.state = 402;
            this.errorHandler.sync(this);
            alternative = this.interpreter.adaptivePredict(this.tokenStream, 35, this.context);
            while (alternative !== 2 && alternative !== antlr.ATN.INVALID_ALT_NUMBER) {
                if (alternative === 1) {
                    {
                    {
                    this.state = 399;
                    this.postfixSuffix();
                    }
                    }
                }
                this.state = 404;
                this.errorHandler.sync(this);
                alternative = this.interpreter.adaptivePredict(this.tokenStream, 35, this.context);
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
        this.enterRule(localContext, 72, UnvibeParser.RULE_postfixSuffix);
        let _la: number;
        try {
            this.state = 423;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__12:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 405;
                this.match(UnvibeParser.T__12);
                this.state = 414;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                    {
                    this.state = 406;
                    this.argument();
                    this.state = 411;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                    while (_la === 14) {
                        {
                        {
                        this.state = 407;
                        this.match(UnvibeParser.T__13);
                        this.state = 408;
                        this.argument();
                        }
                        }
                        this.state = 413;
                        this.errorHandler.sync(this);
                        _la = this.tokenStream.LA(1);
                    }
                    }
                }

                this.state = 416;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__6:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 417;
                this.match(UnvibeParser.T__6);
                this.state = 418;
                this.fieldName();
                }
                break;
            case UnvibeParser.T__38:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 419;
                this.match(UnvibeParser.T__38);
                this.state = 420;
                this.expression();
                this.state = 421;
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
        this.enterRule(localContext, 74, UnvibeParser.RULE_argument);
        try {
            this.state = 427;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 39, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 425;
                this.binderBody();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 426;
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
        this.enterRule(localContext, 76, UnvibeParser.RULE_binderBody);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 439;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                {
                this.state = 429;
                this.match(UnvibeParser.IDENT);
                }
                break;
            case UnvibeParser.T__12:
                {
                this.state = 430;
                this.match(UnvibeParser.T__12);
                this.state = 431;
                this.match(UnvibeParser.IDENT);
                this.state = 434;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                do {
                    {
                    {
                    this.state = 432;
                    this.match(UnvibeParser.T__13);
                    this.state = 433;
                    this.match(UnvibeParser.IDENT);
                    }
                    }
                    this.state = 436;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                } while (_la === 14);
                this.state = 438;
                this.match(UnvibeParser.T__14);
                }
                break;
            default:
                throw new antlr.NoViableAltException(this);
            }
            this.state = 441;
            this.match(UnvibeParser.T__40);
            this.state = 442;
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
        this.enterRule(localContext, 78, UnvibeParser.RULE_primary);
        try {
            this.state = 466;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 444;
                this.name();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 445;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.INTEGER:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 446;
                this.match(UnvibeParser.INTEGER);
                }
                break;
            case UnvibeParser.T__41:
                this.enterOuterAlt(localContext, 4);
                {
                this.state = 447;
                this.match(UnvibeParser.T__41);
                }
                break;
            case UnvibeParser.T__42:
                this.enterOuterAlt(localContext, 5);
                {
                this.state = 448;
                this.match(UnvibeParser.T__42);
                }
                break;
            case UnvibeParser.T__43:
                this.enterOuterAlt(localContext, 6);
                {
                this.state = 449;
                this.match(UnvibeParser.T__43);
                }
                break;
            case UnvibeParser.T__44:
                this.enterOuterAlt(localContext, 7);
                {
                this.state = 450;
                this.match(UnvibeParser.T__44);
                }
                break;
            case UnvibeParser.T__12:
                this.enterOuterAlt(localContext, 8);
                {
                this.state = 451;
                this.match(UnvibeParser.T__12);
                this.state = 452;
                this.expression();
                this.state = 453;
                this.match(UnvibeParser.T__14);
                }
                break;
            case UnvibeParser.T__45:
                this.enterOuterAlt(localContext, 9);
                {
                this.state = 455;
                this.productBlock();
                }
                break;
            case UnvibeParser.T__46:
                this.enterOuterAlt(localContext, 10);
                {
                this.state = 456;
                this.recordBlock();
                }
                break;
            case UnvibeParser.T__47:
                this.enterOuterAlt(localContext, 11);
                {
                this.state = 457;
                this.sumBlock();
                }
                break;
            case UnvibeParser.T__48:
                this.enterOuterAlt(localContext, 12);
                {
                this.state = 458;
                this.recursiveType();
                }
                break;
            case UnvibeParser.T__49:
                this.enterOuterAlt(localContext, 13);
                {
                this.state = 459;
                this.setLiteral();
                }
                break;
            case UnvibeParser.T__38:
                this.enterOuterAlt(localContext, 14);
                {
                this.state = 460;
                this.listLiteral();
                }
                break;
            case UnvibeParser.T__50:
                this.enterOuterAlt(localContext, 15);
                {
                this.state = 461;
                this.mapBlock();
                }
                break;
            case UnvibeParser.T__52:
                this.enterOuterAlt(localContext, 16);
                {
                this.state = 462;
                this.collectBlock();
                }
                break;
            case UnvibeParser.T__57:
                this.enterOuterAlt(localContext, 17);
                {
                this.state = 463;
                this.matchBlock();
                }
                break;
            case UnvibeParser.T__59:
                this.enterOuterAlt(localContext, 18);
                {
                this.state = 464;
                this.forallBlock();
                }
                break;
            case UnvibeParser.T__60:
                this.enterOuterAlt(localContext, 19);
                {
                this.state = 465;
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
        this.enterRule(localContext, 80, UnvibeParser.RULE_productBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 468;
            this.match(UnvibeParser.T__45);
            this.state = 477;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 655361) !== 0)) {
                {
                this.state = 469;
                this.field();
                this.state = 474;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 470;
                    this.match(UnvibeParser.T__13);
                    this.state = 471;
                    this.field();
                    }
                    }
                    this.state = 476;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 479;
            this.match(UnvibeParser.T__3);
            this.state = 480;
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
        this.enterRule(localContext, 82, UnvibeParser.RULE_recordBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 482;
            this.match(UnvibeParser.T__46);
            this.state = 491;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 655361) !== 0)) {
                {
                this.state = 483;
                this.field();
                this.state = 488;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 484;
                    this.match(UnvibeParser.T__13);
                    this.state = 485;
                    this.field();
                    }
                    }
                    this.state = 490;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 493;
            this.match(UnvibeParser.T__3);
            this.state = 494;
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
        this.enterRule(localContext, 84, UnvibeParser.RULE_field);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 496;
            this.fieldName();
            this.state = 497;
            this.match(UnvibeParser.T__9);
            this.state = 498;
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
        this.enterRule(localContext, 86, UnvibeParser.RULE_fieldName);
        try {
            this.state = 503;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.IDENT:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 500;
                this.name();
                }
                break;
            case UnvibeParser.STRING:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 501;
                this.match(UnvibeParser.STRING);
                }
                break;
            case UnvibeParser.T__44:
                this.enterOuterAlt(localContext, 3);
                {
                this.state = 502;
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
        this.enterRule(localContext, 88, UnvibeParser.RULE_name);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 505;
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
        this.enterRule(localContext, 90, UnvibeParser.RULE_sumBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 507;
            this.match(UnvibeParser.T__47);
            this.state = 508;
            this.field();
            this.state = 513;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 509;
                this.match(UnvibeParser.T__13);
                this.state = 510;
                this.field();
                }
                }
                this.state = 515;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            }
            this.state = 516;
            this.match(UnvibeParser.T__3);
            this.state = 517;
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
        this.enterRule(localContext, 92, UnvibeParser.RULE_recursiveType);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 519;
            this.match(UnvibeParser.T__48);
            this.state = 520;
            this.match(UnvibeParser.IDENT);
            this.state = 521;
            this.match(UnvibeParser.T__6);
            this.state = 522;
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
        this.enterRule(localContext, 94, UnvibeParser.RULE_setLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 524;
            this.match(UnvibeParser.T__49);
            this.state = 525;
            this.match(UnvibeParser.T__38);
            this.state = 534;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 526;
                this.expression();
                this.state = 531;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 527;
                    this.match(UnvibeParser.T__13);
                    this.state = 528;
                    this.expression();
                    }
                    }
                    this.state = 533;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 536;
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
        this.enterRule(localContext, 96, UnvibeParser.RULE_listLiteral);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 538;
            this.match(UnvibeParser.T__38);
            this.state = 547;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 539;
                this.expression();
                this.state = 544;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 540;
                    this.match(UnvibeParser.T__13);
                    this.state = 541;
                    this.expression();
                    }
                    }
                    this.state = 546;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 549;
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
        this.enterRule(localContext, 98, UnvibeParser.RULE_mapBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 551;
            this.match(UnvibeParser.T__50);
            this.state = 560;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 33890304) !== 0) || ((((_la - 37)) & ~0x1F) === 0 && ((1 << (_la - 37)) & 262242277) !== 0)) {
                {
                this.state = 552;
                this.mapEntry();
                this.state = 557;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                while (_la === 14) {
                    {
                    {
                    this.state = 553;
                    this.match(UnvibeParser.T__13);
                    this.state = 554;
                    this.mapEntry();
                    }
                    }
                    this.state = 559;
                    this.errorHandler.sync(this);
                    _la = this.tokenStream.LA(1);
                }
                }
            }

            this.state = 562;
            this.match(UnvibeParser.T__3);
            this.state = 563;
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
        this.enterRule(localContext, 100, UnvibeParser.RULE_mapEntry);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 565;
            this.expression();
            this.state = 566;
            this.match(UnvibeParser.T__51);
            this.state = 567;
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
        this.enterRule(localContext, 102, UnvibeParser.RULE_collectBlock);
        let _la: number;
        try {
            this.state = 595;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 57, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 569;
                this.match(UnvibeParser.T__52);
                this.state = 570;
                _la = this.tokenStream.LA(1);
                if(!(_la === 50 || _la === 54)) {
                this.errorHandler.recoverInline(this);
                }
                else {
                    this.errorHandler.reportMatch(this);
                    this.consume();
                }
                this.state = 571;
                this.generators();
                this.state = 574;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 55) {
                    {
                    this.state = 572;
                    this.match(UnvibeParser.T__54);
                    this.state = 573;
                    this.expression();
                    }
                }

                this.state = 576;
                this.match(UnvibeParser.T__55);
                this.state = 577;
                this.expression();
                this.state = 578;
                this.match(UnvibeParser.T__3);
                this.state = 579;
                this.match(UnvibeParser.T__52);
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 581;
                this.match(UnvibeParser.T__52);
                this.state = 582;
                this.match(UnvibeParser.T__50);
                this.state = 583;
                this.generators();
                this.state = 586;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
                if (_la === 55) {
                    {
                    this.state = 584;
                    this.match(UnvibeParser.T__54);
                    this.state = 585;
                    this.expression();
                    }
                }

                this.state = 588;
                this.match(UnvibeParser.T__55);
                this.state = 589;
                this.expression();
                this.state = 590;
                this.match(UnvibeParser.T__51);
                this.state = 591;
                this.expression();
                this.state = 592;
                this.match(UnvibeParser.T__3);
                this.state = 593;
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
        this.enterRule(localContext, 104, UnvibeParser.RULE_generators);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 597;
            this.generator();
            this.state = 602;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 598;
                this.match(UnvibeParser.T__13);
                this.state = 599;
                this.generator();
                }
                }
                this.state = 604;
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
        this.enterRule(localContext, 106, UnvibeParser.RULE_generator);
        try {
            this.state = 612;
            this.errorHandler.sync(this);
            switch (this.interpreter.adaptivePredict(this.tokenStream, 59, this.context) ) {
            case 1:
                this.enterOuterAlt(localContext, 1);
                {
                this.state = 605;
                this.match(UnvibeParser.IDENT);
                this.state = 606;
                this.match(UnvibeParser.T__16);
                this.state = 607;
                this.valueExpression();
                }
                break;
            case 2:
                this.enterOuterAlt(localContext, 2);
                {
                this.state = 608;
                this.pattern();
                this.state = 609;
                this.match(UnvibeParser.T__56);
                this.state = 610;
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
        this.enterRule(localContext, 108, UnvibeParser.RULE_pattern);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 614;
            _la = this.tokenStream.LA(1);
            if(!(_la === 62 || _la === 64)) {
            this.errorHandler.recoverInline(this);
            }
            else {
                this.errorHandler.reportMatch(this);
                this.consume();
            }
            this.state = 618;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            if (_la === 13) {
                {
                this.state = 615;
                this.match(UnvibeParser.T__12);
                this.state = 616;
                this.match(UnvibeParser.IDENT);
                this.state = 617;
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
        this.enterRule(localContext, 110, UnvibeParser.RULE_matchBlock);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 620;
            this.match(UnvibeParser.T__57);
            this.state = 621;
            this.valueExpression();
            this.state = 623;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            do {
                {
                {
                this.state = 622;
                this.matchCase();
                }
                }
                this.state = 625;
                this.errorHandler.sync(this);
                _la = this.tokenStream.LA(1);
            } while (_la === 59);
            this.state = 627;
            this.match(UnvibeParser.T__3);
            this.state = 628;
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
        this.enterRule(localContext, 112, UnvibeParser.RULE_matchCase);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 630;
            this.match(UnvibeParser.T__58);
            this.state = 631;
            this.pattern();
            this.state = 632;
            this.match(UnvibeParser.T__18);
            this.state = 633;
            this.expression();
            this.state = 634;
            this.match(UnvibeParser.T__3);
            this.state = 635;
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
        this.enterRule(localContext, 114, UnvibeParser.RULE_forallBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 637;
            this.match(UnvibeParser.T__59);
            this.state = 638;
            this.binders();
            this.state = 639;
            this.match(UnvibeParser.T__54);
            this.state = 640;
            this.expression();
            this.state = 641;
            this.match(UnvibeParser.T__3);
            this.state = 642;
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
        this.enterRule(localContext, 116, UnvibeParser.RULE_existsBlock);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 644;
            this.match(UnvibeParser.T__60);
            this.state = 645;
            this.binders();
            this.state = 646;
            this.match(UnvibeParser.T__54);
            this.state = 647;
            this.expression();
            this.state = 648;
            this.match(UnvibeParser.T__3);
            this.state = 649;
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
        this.enterRule(localContext, 118, UnvibeParser.RULE_binders);
        let _la: number;
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 651;
            this.binder();
            this.state = 656;
            this.errorHandler.sync(this);
            _la = this.tokenStream.LA(1);
            while (_la === 14) {
                {
                {
                this.state = 652;
                this.match(UnvibeParser.T__13);
                this.state = 653;
                this.binder();
                }
                }
                this.state = 658;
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
        this.enterRule(localContext, 120, UnvibeParser.RULE_binder);
        try {
            this.enterOuterAlt(localContext, 1);
            {
            this.state = 659;
            this.match(UnvibeParser.IDENT);
            this.state = 664;
            this.errorHandler.sync(this);
            switch (this.tokenStream.LA(1)) {
            case UnvibeParser.T__9:
                {
                this.state = 660;
                this.match(UnvibeParser.T__9);
                this.state = 661;
                this.valueExpression();
                }
                break;
            case UnvibeParser.T__16:
                {
                this.state = 662;
                this.match(UnvibeParser.T__16);
                this.state = 663;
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
        4,1,67,667,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,7,
        6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,2,12,7,12,2,13,7,13,
        2,14,7,14,2,15,7,15,2,16,7,16,2,17,7,17,2,18,7,18,2,19,7,19,2,20,
        7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,24,2,25,7,25,2,26,7,26,
        2,27,7,27,2,28,7,28,2,29,7,29,2,30,7,30,2,31,7,31,2,32,7,32,2,33,
        7,33,2,34,7,34,2,35,7,35,2,36,7,36,2,37,7,37,2,38,7,38,2,39,7,39,
        2,40,7,40,2,41,7,41,2,42,7,42,2,43,7,43,2,44,7,44,2,45,7,45,2,46,
        7,46,2,47,7,47,2,48,7,48,2,49,7,49,2,50,7,50,2,51,7,51,2,52,7,52,
        2,53,7,53,2,54,7,54,2,55,7,55,2,56,7,56,2,57,7,57,2,58,7,58,2,59,
        7,59,2,60,7,60,1,0,5,0,124,8,0,10,0,12,0,127,9,0,1,0,1,0,1,1,1,1,
        3,1,133,8,1,1,1,3,1,136,8,1,1,2,1,2,1,2,1,3,1,3,1,3,3,3,144,8,3,
        1,4,1,4,1,4,5,4,149,8,4,10,4,12,4,152,9,4,1,4,1,4,1,4,1,5,3,5,158,
        8,5,1,5,1,5,3,5,162,8,5,1,5,1,5,1,5,3,5,167,8,5,1,6,1,6,1,6,1,6,
        1,6,1,6,1,6,1,6,1,6,3,6,178,8,6,3,6,180,8,6,3,6,182,8,6,1,6,5,6,
        185,8,6,10,6,12,6,188,9,6,1,6,1,6,1,6,1,7,1,7,1,7,1,7,1,7,1,7,1,
        7,1,7,1,8,1,8,1,8,1,8,1,8,1,8,3,8,207,8,8,1,8,1,8,1,8,1,9,1,9,1,
        9,1,10,1,10,1,10,1,11,1,11,1,11,1,12,1,12,1,12,4,12,224,8,12,11,
        12,12,12,225,1,12,1,12,1,12,1,13,1,13,4,13,233,8,13,11,13,12,13,
        234,1,13,1,13,1,13,1,14,1,14,1,14,1,14,1,15,1,15,1,15,1,15,1,16,
        1,16,1,16,3,16,251,8,16,1,16,1,16,3,16,255,8,16,1,16,3,16,258,8,
        16,1,16,1,16,1,16,1,16,1,16,1,17,1,17,1,17,1,17,5,17,269,8,17,10,
        17,12,17,272,9,17,3,17,274,8,17,1,17,1,17,1,18,1,18,1,18,1,18,1,
        19,1,19,1,19,3,19,285,8,19,1,20,1,20,1,20,1,20,1,20,1,20,1,20,1,
        21,1,21,1,21,1,21,1,21,1,21,1,21,1,21,3,21,302,8,21,1,22,1,22,1,
        22,1,22,1,22,1,22,1,22,1,23,1,23,1,23,3,23,314,8,23,1,24,1,24,1,
        24,1,24,1,24,3,24,321,8,24,3,24,323,8,24,1,25,1,25,1,25,5,25,328,
        8,25,10,25,12,25,331,9,25,1,26,1,26,1,26,5,26,336,8,26,10,26,12,
        26,339,9,26,1,27,1,27,1,27,3,27,344,8,27,1,28,1,28,1,28,1,28,3,28,
        350,8,28,1,29,1,29,1,29,1,29,1,29,1,29,1,29,1,29,1,29,1,29,1,29,
        1,29,1,29,1,29,3,29,366,8,29,1,30,1,30,1,31,1,31,1,31,5,31,373,8,
        31,10,31,12,31,376,9,31,1,32,1,32,1,32,5,32,381,8,32,10,32,12,32,
        384,9,32,1,33,1,33,1,33,5,33,389,8,33,10,33,12,33,392,9,33,1,34,
        1,34,1,34,3,34,397,8,34,1,35,1,35,5,35,401,8,35,10,35,12,35,404,
        9,35,1,36,1,36,1,36,1,36,5,36,410,8,36,10,36,12,36,413,9,36,3,36,
        415,8,36,1,36,1,36,1,36,1,36,1,36,1,36,1,36,3,36,424,8,36,1,37,1,
        37,3,37,428,8,37,1,38,1,38,1,38,1,38,1,38,4,38,435,8,38,11,38,12,
        38,436,1,38,3,38,440,8,38,1,38,1,38,1,38,1,39,1,39,1,39,1,39,1,39,
        1,39,1,39,1,39,1,39,1,39,1,39,1,39,1,39,1,39,1,39,1,39,1,39,1,39,
        1,39,1,39,1,39,1,39,3,39,467,8,39,1,40,1,40,1,40,1,40,5,40,473,8,
        40,10,40,12,40,476,9,40,3,40,478,8,40,1,40,1,40,1,40,1,41,1,41,1,
        41,1,41,5,41,487,8,41,10,41,12,41,490,9,41,3,41,492,8,41,1,41,1,
        41,1,41,1,42,1,42,1,42,1,42,1,43,1,43,1,43,3,43,504,8,43,1,44,1,
        44,1,45,1,45,1,45,1,45,5,45,512,8,45,10,45,12,45,515,9,45,1,45,1,
        45,1,45,1,46,1,46,1,46,1,46,1,46,1,47,1,47,1,47,1,47,1,47,5,47,530,
        8,47,10,47,12,47,533,9,47,3,47,535,8,47,1,47,1,47,1,48,1,48,1,48,
        1,48,5,48,543,8,48,10,48,12,48,546,9,48,3,48,548,8,48,1,48,1,48,
        1,49,1,49,1,49,1,49,5,49,556,8,49,10,49,12,49,559,9,49,3,49,561,
        8,49,1,49,1,49,1,49,1,50,1,50,1,50,1,50,1,51,1,51,1,51,1,51,1,51,
        3,51,575,8,51,1,51,1,51,1,51,1,51,1,51,1,51,1,51,1,51,1,51,1,51,
        3,51,587,8,51,1,51,1,51,1,51,1,51,1,51,1,51,1,51,3,51,596,8,51,1,
        52,1,52,1,52,5,52,601,8,52,10,52,12,52,604,9,52,1,53,1,53,1,53,1,
        53,1,53,1,53,1,53,3,53,613,8,53,1,54,1,54,1,54,1,54,3,54,619,8,54,
        1,55,1,55,1,55,4,55,624,8,55,11,55,12,55,625,1,55,1,55,1,55,1,56,
        1,56,1,56,1,56,1,56,1,56,1,56,1,57,1,57,1,57,1,57,1,57,1,57,1,57,
        1,58,1,58,1,58,1,58,1,58,1,58,1,58,1,59,1,59,1,59,5,59,655,8,59,
        10,59,12,59,658,9,59,1,60,1,60,1,60,1,60,1,60,3,60,665,8,60,1,60,
        0,0,61,0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,
        42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84,
        86,88,90,92,94,96,98,100,102,104,106,108,110,112,114,116,118,120,
        0,4,1,0,33,35,1,0,36,38,2,0,50,50,54,54,2,0,62,62,64,64,700,0,125,
        1,0,0,0,2,135,1,0,0,0,4,137,1,0,0,0,6,140,1,0,0,0,8,145,1,0,0,0,
        10,166,1,0,0,0,12,168,1,0,0,0,14,192,1,0,0,0,16,200,1,0,0,0,18,211,
        1,0,0,0,20,214,1,0,0,0,22,217,1,0,0,0,24,220,1,0,0,0,26,230,1,0,
        0,0,28,239,1,0,0,0,30,243,1,0,0,0,32,247,1,0,0,0,34,264,1,0,0,0,
        36,277,1,0,0,0,38,284,1,0,0,0,40,286,1,0,0,0,42,301,1,0,0,0,44,303,
        1,0,0,0,46,310,1,0,0,0,48,315,1,0,0,0,50,324,1,0,0,0,52,332,1,0,
        0,0,54,343,1,0,0,0,56,345,1,0,0,0,58,365,1,0,0,0,60,367,1,0,0,0,
        62,369,1,0,0,0,64,377,1,0,0,0,66,385,1,0,0,0,68,396,1,0,0,0,70,398,
        1,0,0,0,72,423,1,0,0,0,74,427,1,0,0,0,76,439,1,0,0,0,78,466,1,0,
        0,0,80,468,1,0,0,0,82,482,1,0,0,0,84,496,1,0,0,0,86,503,1,0,0,0,
        88,505,1,0,0,0,90,507,1,0,0,0,92,519,1,0,0,0,94,524,1,0,0,0,96,538,
        1,0,0,0,98,551,1,0,0,0,100,565,1,0,0,0,102,595,1,0,0,0,104,597,1,
        0,0,0,106,612,1,0,0,0,108,614,1,0,0,0,110,620,1,0,0,0,112,630,1,
        0,0,0,114,637,1,0,0,0,116,644,1,0,0,0,118,651,1,0,0,0,120,659,1,
        0,0,0,122,124,3,2,1,0,123,122,1,0,0,0,124,127,1,0,0,0,125,123,1,
        0,0,0,125,126,1,0,0,0,126,128,1,0,0,0,127,125,1,0,0,0,128,129,5,
        0,0,1,129,1,1,0,0,0,130,136,3,6,3,0,131,133,3,4,2,0,132,131,1,0,
        0,0,132,133,1,0,0,0,133,134,1,0,0,0,134,136,3,8,4,0,135,130,1,0,
        0,0,135,132,1,0,0,0,136,3,1,0,0,0,137,138,5,1,0,0,138,139,5,64,0,
        0,139,5,1,0,0,0,140,143,5,2,0,0,141,144,5,64,0,0,142,144,3,30,15,
        0,143,141,1,0,0,0,143,142,1,0,0,0,144,7,1,0,0,0,145,146,5,3,0,0,
        146,150,5,62,0,0,147,149,3,10,5,0,148,147,1,0,0,0,149,152,1,0,0,
        0,150,148,1,0,0,0,150,151,1,0,0,0,151,153,1,0,0,0,152,150,1,0,0,
        0,153,154,5,4,0,0,154,155,5,3,0,0,155,9,1,0,0,0,156,158,3,4,2,0,
        157,156,1,0,0,0,157,158,1,0,0,0,158,159,1,0,0,0,159,167,3,32,16,
        0,160,162,3,4,2,0,161,160,1,0,0,0,161,162,1,0,0,0,162,163,1,0,0,
        0,163,167,3,12,6,0,164,167,3,24,12,0,165,167,3,26,13,0,166,157,1,
        0,0,0,166,161,1,0,0,0,166,164,1,0,0,0,166,165,1,0,0,0,167,11,1,0,
        0,0,168,169,5,62,0,0,169,181,5,62,0,0,170,171,3,14,7,0,171,172,3,
        18,9,0,172,173,3,20,10,0,173,182,1,0,0,0,174,179,3,16,8,0,175,177,
        3,18,9,0,176,178,3,20,10,0,177,176,1,0,0,0,177,178,1,0,0,0,178,180,
        1,0,0,0,179,175,1,0,0,0,179,180,1,0,0,0,180,182,1,0,0,0,181,170,
        1,0,0,0,181,174,1,0,0,0,182,186,1,0,0,0,183,185,3,22,11,0,184,183,
        1,0,0,0,185,188,1,0,0,0,186,184,1,0,0,0,186,187,1,0,0,0,187,189,
        1,0,0,0,188,186,1,0,0,0,189,190,5,4,0,0,190,191,5,62,0,0,191,13,
        1,0,0,0,192,193,5,62,0,0,193,194,5,62,0,0,194,195,3,28,14,0,195,
        196,5,62,0,0,196,197,3,28,14,0,197,198,5,4,0,0,198,199,5,62,0,0,
        199,15,1,0,0,0,200,201,5,62,0,0,201,202,5,62,0,0,202,206,3,28,14,
        0,203,204,3,28,14,0,204,205,3,28,14,0,205,207,1,0,0,0,206,203,1,
        0,0,0,206,207,1,0,0,0,207,208,1,0,0,0,208,209,5,4,0,0,209,210,5,
        62,0,0,210,17,1,0,0,0,211,212,5,62,0,0,212,213,5,64,0,0,213,19,1,
        0,0,0,214,215,5,62,0,0,215,216,3,28,14,0,216,21,1,0,0,0,217,218,
        5,62,0,0,218,219,3,28,14,0,219,23,1,0,0,0,220,223,5,5,0,0,221,224,
        3,28,14,0,222,224,3,30,15,0,223,221,1,0,0,0,223,222,1,0,0,0,224,
        225,1,0,0,0,225,223,1,0,0,0,225,226,1,0,0,0,226,227,1,0,0,0,227,
        228,5,4,0,0,228,229,5,5,0,0,229,25,1,0,0,0,230,232,5,6,0,0,231,233,
        5,62,0,0,232,231,1,0,0,0,233,234,1,0,0,0,234,232,1,0,0,0,234,235,
        1,0,0,0,235,236,1,0,0,0,236,237,5,4,0,0,237,238,5,6,0,0,238,27,1,
        0,0,0,239,240,5,62,0,0,240,241,5,7,0,0,241,242,5,62,0,0,242,29,1,
        0,0,0,243,244,5,62,0,0,244,245,5,7,0,0,245,246,5,8,0,0,246,31,1,
        0,0,0,247,248,5,9,0,0,248,250,5,62,0,0,249,251,3,34,17,0,250,249,
        1,0,0,0,250,251,1,0,0,0,251,257,1,0,0,0,252,254,5,10,0,0,253,255,
        5,11,0,0,254,253,1,0,0,0,254,255,1,0,0,0,255,256,1,0,0,0,256,258,
        3,60,30,0,257,252,1,0,0,0,257,258,1,0,0,0,258,259,1,0,0,0,259,260,
        5,12,0,0,260,261,3,38,19,0,261,262,5,4,0,0,262,263,5,9,0,0,263,33,
        1,0,0,0,264,273,5,13,0,0,265,270,3,36,18,0,266,267,5,14,0,0,267,
        269,3,36,18,0,268,266,1,0,0,0,269,272,1,0,0,0,270,268,1,0,0,0,270,
        271,1,0,0,0,271,274,1,0,0,0,272,270,1,0,0,0,273,265,1,0,0,0,273,
        274,1,0,0,0,274,275,1,0,0,0,275,276,5,15,0,0,276,35,1,0,0,0,277,
        278,5,62,0,0,278,279,5,10,0,0,279,280,3,60,30,0,280,37,1,0,0,0,281,
        285,3,40,20,0,282,285,3,44,22,0,283,285,3,46,23,0,284,281,1,0,0,
        0,284,282,1,0,0,0,284,283,1,0,0,0,285,39,1,0,0,0,286,287,5,16,0,
        0,287,288,3,88,44,0,288,289,5,12,0,0,289,290,3,42,21,0,290,291,5,
        17,0,0,291,292,3,38,19,0,292,41,1,0,0,0,293,302,3,60,30,0,294,295,
        5,18,0,0,295,296,3,38,19,0,296,297,5,19,0,0,297,298,3,42,21,0,298,
        299,5,20,0,0,299,300,3,42,21,0,300,302,1,0,0,0,301,293,1,0,0,0,301,
        294,1,0,0,0,302,43,1,0,0,0,303,304,5,18,0,0,304,305,3,38,19,0,305,
        306,5,19,0,0,306,307,3,38,19,0,307,308,5,20,0,0,308,309,3,38,19,
        0,309,45,1,0,0,0,310,313,3,48,24,0,311,312,5,21,0,0,312,314,3,48,
        24,0,313,311,1,0,0,0,313,314,1,0,0,0,314,47,1,0,0,0,315,322,3,50,
        25,0,316,320,5,22,0,0,317,321,3,40,20,0,318,321,3,44,22,0,319,321,
        3,48,24,0,320,317,1,0,0,0,320,318,1,0,0,0,320,319,1,0,0,0,321,323,
        1,0,0,0,322,316,1,0,0,0,322,323,1,0,0,0,323,49,1,0,0,0,324,329,3,
        52,26,0,325,326,5,23,0,0,326,328,3,52,26,0,327,325,1,0,0,0,328,331,
        1,0,0,0,329,327,1,0,0,0,329,330,1,0,0,0,330,51,1,0,0,0,331,329,1,
        0,0,0,332,337,3,54,27,0,333,334,5,24,0,0,334,336,3,54,27,0,335,333,
        1,0,0,0,336,339,1,0,0,0,337,335,1,0,0,0,337,338,1,0,0,0,338,53,1,
        0,0,0,339,337,1,0,0,0,340,341,5,25,0,0,341,344,3,54,27,0,342,344,
        3,56,28,0,343,340,1,0,0,0,343,342,1,0,0,0,344,55,1,0,0,0,345,349,
        3,60,30,0,346,347,3,58,29,0,347,348,3,60,30,0,348,350,1,0,0,0,349,
        346,1,0,0,0,349,350,1,0,0,0,350,57,1,0,0,0,351,366,5,12,0,0,352,
        366,5,26,0,0,353,366,5,27,0,0,354,366,5,28,0,0,355,366,5,29,0,0,
        356,366,5,30,0,0,357,366,5,17,0,0,358,359,5,25,0,0,359,366,5,17,
        0,0,360,361,5,31,0,0,361,366,5,32,0,0,362,363,5,25,0,0,363,364,5,
        31,0,0,364,366,5,32,0,0,365,351,1,0,0,0,365,352,1,0,0,0,365,353,
        1,0,0,0,365,354,1,0,0,0,365,355,1,0,0,0,365,356,1,0,0,0,365,357,
        1,0,0,0,365,358,1,0,0,0,365,360,1,0,0,0,365,362,1,0,0,0,366,59,1,
        0,0,0,367,368,3,62,31,0,368,61,1,0,0,0,369,374,3,64,32,0,370,371,
        7,0,0,0,371,373,3,64,32,0,372,370,1,0,0,0,373,376,1,0,0,0,374,372,
        1,0,0,0,374,375,1,0,0,0,375,63,1,0,0,0,376,374,1,0,0,0,377,382,3,
        66,33,0,378,379,7,1,0,0,379,381,3,66,33,0,380,378,1,0,0,0,381,384,
        1,0,0,0,382,380,1,0,0,0,382,383,1,0,0,0,383,65,1,0,0,0,384,382,1,
        0,0,0,385,390,3,68,34,0,386,387,5,8,0,0,387,389,3,68,34,0,388,386,
        1,0,0,0,389,392,1,0,0,0,390,388,1,0,0,0,390,391,1,0,0,0,391,67,1,
        0,0,0,392,390,1,0,0,0,393,394,5,37,0,0,394,397,3,68,34,0,395,397,
        3,70,35,0,396,393,1,0,0,0,396,395,1,0,0,0,397,69,1,0,0,0,398,402,
        3,78,39,0,399,401,3,72,36,0,400,399,1,0,0,0,401,404,1,0,0,0,402,
        400,1,0,0,0,402,403,1,0,0,0,403,71,1,0,0,0,404,402,1,0,0,0,405,414,
        5,13,0,0,406,411,3,74,37,0,407,408,5,14,0,0,408,410,3,74,37,0,409,
        407,1,0,0,0,410,413,1,0,0,0,411,409,1,0,0,0,411,412,1,0,0,0,412,
        415,1,0,0,0,413,411,1,0,0,0,414,406,1,0,0,0,414,415,1,0,0,0,415,
        416,1,0,0,0,416,424,5,15,0,0,417,418,5,7,0,0,418,424,3,86,43,0,419,
        420,5,39,0,0,420,421,3,38,19,0,421,422,5,40,0,0,422,424,1,0,0,0,
        423,405,1,0,0,0,423,417,1,0,0,0,423,419,1,0,0,0,424,73,1,0,0,0,425,
        428,3,76,38,0,426,428,3,38,19,0,427,425,1,0,0,0,427,426,1,0,0,0,
        428,75,1,0,0,0,429,440,5,62,0,0,430,431,5,13,0,0,431,434,5,62,0,
        0,432,433,5,14,0,0,433,435,5,62,0,0,434,432,1,0,0,0,435,436,1,0,
        0,0,436,434,1,0,0,0,436,437,1,0,0,0,437,438,1,0,0,0,438,440,5,15,
        0,0,439,429,1,0,0,0,439,430,1,0,0,0,440,441,1,0,0,0,441,442,5,41,
        0,0,442,443,3,38,19,0,443,77,1,0,0,0,444,467,3,88,44,0,445,467,5,
        64,0,0,446,467,5,63,0,0,447,467,5,42,0,0,448,467,5,43,0,0,449,467,
        5,44,0,0,450,467,5,45,0,0,451,452,5,13,0,0,452,453,3,38,19,0,453,
        454,5,15,0,0,454,467,1,0,0,0,455,467,3,80,40,0,456,467,3,82,41,0,
        457,467,3,90,45,0,458,467,3,92,46,0,459,467,3,94,47,0,460,467,3,
        96,48,0,461,467,3,98,49,0,462,467,3,102,51,0,463,467,3,110,55,0,
        464,467,3,114,57,0,465,467,3,116,58,0,466,444,1,0,0,0,466,445,1,
        0,0,0,466,446,1,0,0,0,466,447,1,0,0,0,466,448,1,0,0,0,466,449,1,
        0,0,0,466,450,1,0,0,0,466,451,1,0,0,0,466,455,1,0,0,0,466,456,1,
        0,0,0,466,457,1,0,0,0,466,458,1,0,0,0,466,459,1,0,0,0,466,460,1,
        0,0,0,466,461,1,0,0,0,466,462,1,0,0,0,466,463,1,0,0,0,466,464,1,
        0,0,0,466,465,1,0,0,0,467,79,1,0,0,0,468,477,5,46,0,0,469,474,3,
        84,42,0,470,471,5,14,0,0,471,473,3,84,42,0,472,470,1,0,0,0,473,476,
        1,0,0,0,474,472,1,0,0,0,474,475,1,0,0,0,475,478,1,0,0,0,476,474,
        1,0,0,0,477,469,1,0,0,0,477,478,1,0,0,0,478,479,1,0,0,0,479,480,
        5,4,0,0,480,481,5,46,0,0,481,81,1,0,0,0,482,491,5,47,0,0,483,488,
        3,84,42,0,484,485,5,14,0,0,485,487,3,84,42,0,486,484,1,0,0,0,487,
        490,1,0,0,0,488,486,1,0,0,0,488,489,1,0,0,0,489,492,1,0,0,0,490,
        488,1,0,0,0,491,483,1,0,0,0,491,492,1,0,0,0,492,493,1,0,0,0,493,
        494,5,4,0,0,494,495,5,47,0,0,495,83,1,0,0,0,496,497,3,86,43,0,497,
        498,5,10,0,0,498,499,3,38,19,0,499,85,1,0,0,0,500,504,3,88,44,0,
        501,504,5,64,0,0,502,504,5,45,0,0,503,500,1,0,0,0,503,501,1,0,0,
        0,503,502,1,0,0,0,504,87,1,0,0,0,505,506,5,62,0,0,506,89,1,0,0,0,
        507,508,5,48,0,0,508,513,3,84,42,0,509,510,5,14,0,0,510,512,3,84,
        42,0,511,509,1,0,0,0,512,515,1,0,0,0,513,511,1,0,0,0,513,514,1,0,
        0,0,514,516,1,0,0,0,515,513,1,0,0,0,516,517,5,4,0,0,517,518,5,48,
        0,0,518,91,1,0,0,0,519,520,5,49,0,0,520,521,5,62,0,0,521,522,5,7,
        0,0,522,523,3,60,30,0,523,93,1,0,0,0,524,525,5,50,0,0,525,534,5,
        39,0,0,526,531,3,38,19,0,527,528,5,14,0,0,528,530,3,38,19,0,529,
        527,1,0,0,0,530,533,1,0,0,0,531,529,1,0,0,0,531,532,1,0,0,0,532,
        535,1,0,0,0,533,531,1,0,0,0,534,526,1,0,0,0,534,535,1,0,0,0,535,
        536,1,0,0,0,536,537,5,40,0,0,537,95,1,0,0,0,538,547,5,39,0,0,539,
        544,3,38,19,0,540,541,5,14,0,0,541,543,3,38,19,0,542,540,1,0,0,0,
        543,546,1,0,0,0,544,542,1,0,0,0,544,545,1,0,0,0,545,548,1,0,0,0,
        546,544,1,0,0,0,547,539,1,0,0,0,547,548,1,0,0,0,548,549,1,0,0,0,
        549,550,5,40,0,0,550,97,1,0,0,0,551,560,5,51,0,0,552,557,3,100,50,
        0,553,554,5,14,0,0,554,556,3,100,50,0,555,553,1,0,0,0,556,559,1,
        0,0,0,557,555,1,0,0,0,557,558,1,0,0,0,558,561,1,0,0,0,559,557,1,
        0,0,0,560,552,1,0,0,0,560,561,1,0,0,0,561,562,1,0,0,0,562,563,5,
        4,0,0,563,564,5,51,0,0,564,99,1,0,0,0,565,566,3,38,19,0,566,567,
        5,52,0,0,567,568,3,38,19,0,568,101,1,0,0,0,569,570,5,53,0,0,570,
        571,7,2,0,0,571,574,3,104,52,0,572,573,5,55,0,0,573,575,3,38,19,
        0,574,572,1,0,0,0,574,575,1,0,0,0,575,576,1,0,0,0,576,577,5,56,0,
        0,577,578,3,38,19,0,578,579,5,4,0,0,579,580,5,53,0,0,580,596,1,0,
        0,0,581,582,5,53,0,0,582,583,5,51,0,0,583,586,3,104,52,0,584,585,
        5,55,0,0,585,587,3,38,19,0,586,584,1,0,0,0,586,587,1,0,0,0,587,588,
        1,0,0,0,588,589,5,56,0,0,589,590,3,38,19,0,590,591,5,52,0,0,591,
        592,3,38,19,0,592,593,5,4,0,0,593,594,5,53,0,0,594,596,1,0,0,0,595,
        569,1,0,0,0,595,581,1,0,0,0,596,103,1,0,0,0,597,602,3,106,53,0,598,
        599,5,14,0,0,599,601,3,106,53,0,600,598,1,0,0,0,601,604,1,0,0,0,
        602,600,1,0,0,0,602,603,1,0,0,0,603,105,1,0,0,0,604,602,1,0,0,0,
        605,606,5,62,0,0,606,607,5,17,0,0,607,613,3,60,30,0,608,609,3,108,
        54,0,609,610,5,57,0,0,610,611,3,60,30,0,611,613,1,0,0,0,612,605,
        1,0,0,0,612,608,1,0,0,0,613,107,1,0,0,0,614,618,7,3,0,0,615,616,
        5,13,0,0,616,617,5,62,0,0,617,619,5,15,0,0,618,615,1,0,0,0,618,619,
        1,0,0,0,619,109,1,0,0,0,620,621,5,58,0,0,621,623,3,60,30,0,622,624,
        3,112,56,0,623,622,1,0,0,0,624,625,1,0,0,0,625,623,1,0,0,0,625,626,
        1,0,0,0,626,627,1,0,0,0,627,628,5,4,0,0,628,629,5,58,0,0,629,111,
        1,0,0,0,630,631,5,59,0,0,631,632,3,108,54,0,632,633,5,19,0,0,633,
        634,3,38,19,0,634,635,5,4,0,0,635,636,5,59,0,0,636,113,1,0,0,0,637,
        638,5,60,0,0,638,639,3,118,59,0,639,640,5,55,0,0,640,641,3,38,19,
        0,641,642,5,4,0,0,642,643,5,60,0,0,643,115,1,0,0,0,644,645,5,61,
        0,0,645,646,3,118,59,0,646,647,5,55,0,0,647,648,3,38,19,0,648,649,
        5,4,0,0,649,650,5,61,0,0,650,117,1,0,0,0,651,656,3,120,60,0,652,
        653,5,14,0,0,653,655,3,120,60,0,654,652,1,0,0,0,655,658,1,0,0,0,
        656,654,1,0,0,0,656,657,1,0,0,0,657,119,1,0,0,0,658,656,1,0,0,0,
        659,664,5,62,0,0,660,661,5,10,0,0,661,665,3,60,30,0,662,663,5,17,
        0,0,663,665,3,60,30,0,664,660,1,0,0,0,664,662,1,0,0,0,665,121,1,
        0,0,0,64,125,132,135,143,150,157,161,166,177,179,181,186,206,223,
        225,234,250,254,257,270,273,284,301,313,320,322,329,337,343,349,
        365,374,382,390,396,402,411,414,423,427,436,439,466,474,477,488,
        491,503,513,531,534,544,547,557,560,574,586,595,602,612,618,625,
        656,664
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
    public refinementBound(): RefinementBoundContext[];
    public refinementBound(i: number): RefinementBoundContext | null;
    public refinementBound(i?: number): RefinementBoundContext[] | RefinementBoundContext | null {
        if (i === undefined) {
            return this.getRuleContexts(RefinementBoundContext);
        }

        return this.getRuleContext(i, RefinementBoundContext);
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


export class RefinementBoundContext extends antlr.ParserRuleContext {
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
        return UnvibeParser.RULE_refinementBound;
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
