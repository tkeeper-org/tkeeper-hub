// @ts-nocheck
// Generated from Edict.g4 by ANTLR 4.13.2
// noinspection ES6UnusedImports,JSUnusedGlobalSymbols,JSUnusedLocalSymbols

import {
	ATN,
	ATNDeserializer, DFA, FailedPredicateException,
	RecognitionException, NoViableAltException, BailErrorStrategy,
	Parser, ParserATNSimulator,
	RuleContext, ParserRuleContext, PredictionMode, PredictionContextCache,
	TerminalNode, RuleNode,
	Token,
	Interval, IntervalSet
} from 'antlr4';
import EdictVisitor from "./EdictVisitor.ts";

// for running tests with parameters, TODO: discuss strategy for typed parameters in CI
// eslint-disable-next-line no-unused-vars
type int = number;

export default class EdictParser extends Parser {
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
	public static readonly NUMBER = 52;
	public static readonly STRING = 53;
	public static readonly BYTES = 54;
	public static readonly ID = 55;
	public static readonly ESCAPED_ID = 56;
	public static readonly NL = 57;
	public static readonly SPACE = 58;
	public static readonly COMMENT = 59;
	public static readonly WHEN_NL = 60;
	public static override readonly EOF = Token.EOF;
	public static readonly RULE_document = 0;
	public static readonly RULE_languageDeclaration = 1;
	public static readonly RULE_authorityItem = 2;
	public static readonly RULE_property = 3;
	public static readonly RULE_configDeclaration = 4;
	public static readonly RULE_inputDeclaration = 5;
	public static readonly RULE_dataStructDeclaration = 6;
	public static readonly RULE_approverDeclaration = 7;
	public static readonly RULE_extensionDeclaration = 8;
	public static readonly RULE_pdpDeclaration = 9;
	public static readonly RULE_pdpItem = 10;
	public static readonly RULE_pdpMethod = 11;
	public static readonly RULE_pdpParameter = 12;
	public static readonly RULE_extensionItem = 13;
	public static readonly RULE_structDeclaration = 14;
	public static readonly RULE_signatureDeclaration = 15;
	public static readonly RULE_wireParameter = 16;
	public static readonly RULE_wireType = 17;
	public static readonly RULE_inputField = 18;
	public static readonly RULE_typeReference = 19;
	public static readonly RULE_qualifiedName = 20;
	public static readonly RULE_memberName = 21;
	public static readonly RULE_functionDeclaration = 22;
	public static readonly RULE_parameter = 23;
	public static readonly RULE_policyDeclaration = 24;
	public static readonly RULE_policyItem = 25;
	public static readonly RULE_decisionRule = 26;
	public static readonly RULE_requirementRule = 27;
	public static readonly RULE_requirement = 28;
	public static readonly RULE_defaultRule = 29;
	public static readonly RULE_condition = 30;
	public static readonly RULE_binding = 31;
	public static readonly RULE_block = 32;
	public static readonly RULE_statement = 33;
	public static readonly RULE_assignment = 34;
	public static readonly RULE_returnStatement = 35;
	public static readonly RULE_ifStatement = 36;
	public static readonly RULE_forStatement = 37;
	public static readonly RULE_objectOpen = 38;
	public static readonly RULE_expression = 39;
	public static readonly RULE_orExpression = 40;
	public static readonly RULE_andExpression = 41;
	public static readonly RULE_comparison = 42;
	public static readonly RULE_comparisonOperator = 43;
	public static readonly RULE_addition = 44;
	public static readonly RULE_multiplication = 45;
	public static readonly RULE_unary = 46;
	public static readonly RULE_postfix = 47;
	public static readonly RULE_suffix = 48;
	public static readonly RULE_argumentList = 49;
	public static readonly RULE_primary = 50;
	public static readonly RULE_listLiteral = 51;
	public static readonly RULE_recordLiteral = 52;
	public static readonly RULE_recordField = 53;
	public static readonly RULE_whenExpression = 54;
	public static readonly literalNames: (string | null)[] = [ null, "'}'",
                                                            "'language'",
                                                            "'='", "'config'",
                                                            "'input'", "':'",
                                                            "'struct'",
                                                            "'approver'",
                                                            "'('", "','",
                                                            "')'", "'fn'",
                                                            "'<'", "'>'",
                                                            "'['", "']'",
                                                            "'?'", "'.'",
                                                            "'policy'",
                                                            "'allow'", "'deny'",
                                                            "'require'",
                                                            "'of'", "'default'",
                                                            "'if'", "'let'",
                                                            "'var'", "'+='",
                                                            "'-='", "'return'",
                                                            "'else'", "'for'",
                                                            "'in'", "'{'",
                                                            "'->'", "'or'",
                                                            "'and'", "'=='",
                                                            "'!='", "'<='",
                                                            "'>='", "'not'",
                                                            "'+'", "'-'",
                                                            "'*'", "'/'",
                                                            "'%'", "'true'",
                                                            "'false'", "'null'",
                                                            "'when'" ];
	public static readonly symbolicNames: (string | null)[] = [ null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             null, null,
                                                             "NUMBER", "STRING",
                                                             "BYTES", "ID",
                                                             "ESCAPED_ID",
                                                             "NL", "SPACE",
                                                             "COMMENT",
                                                             "WHEN_NL" ];
	// tslint:disable:no-trailing-whitespace
	public static readonly ruleNames: string[] = [
		"document", "languageDeclaration", "authorityItem", "property", "configDeclaration",
		"inputDeclaration", "dataStructDeclaration", "approverDeclaration", "extensionDeclaration",
		"pdpDeclaration", "pdpItem", "pdpMethod", "pdpParameter", "extensionItem",
		"structDeclaration", "signatureDeclaration", "wireParameter", "wireType",
		"inputField", "typeReference", "qualifiedName", "memberName", "functionDeclaration",
		"parameter", "policyDeclaration", "policyItem", "decisionRule", "requirementRule",
		"requirement", "defaultRule", "condition", "binding", "block", "statement",
		"assignment", "returnStatement", "ifStatement", "forStatement", "objectOpen",
		"expression", "orExpression", "andExpression", "comparison", "comparisonOperator",
		"addition", "multiplication", "unary", "postfix", "suffix", "argumentList",
		"primary", "listLiteral", "recordLiteral", "recordField", "whenExpression",
	];
	public get grammarFileName(): string { return "Edict.g4"; }
	public get literalNames(): (string | null)[] { return EdictParser.literalNames; }
	public get symbolicNames(): (string | null)[] { return EdictParser.symbolicNames; }
	public get ruleNames(): string[] { return EdictParser.ruleNames; }
	public get serializedATN(): number[] { return EdictParser._serializedATN; }

	protected createFailedPredicateException(predicate?: string, message?: string): FailedPredicateException {
		return new FailedPredicateException(this, predicate, message);
	}

	constructor(input: TokenStream) {
		super(input);
		this._interp = new ParserATNSimulator(this, EdictParser._ATN, EdictParser.DecisionsToDFA, new PredictionContextCache());
	}
	// @RuleVersion(0)
	public document(): DocumentContext {
		let localctx: DocumentContext = new DocumentContext(this, this._ctx, this.state);
		this.enterRule(localctx, 0, EdictParser.RULE_document);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 113;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 110;
				this.match(EdictParser.NL);
				}
				}
				this.state = 115;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 122;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===2) {
				{
				this.state = 116;
				this.languageDeclaration();
				this.state = 118;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				do {
					{
					{
					this.state = 117;
					this.match(EdictParser.NL);
					}
					}
					this.state = 120;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				} while (_la===57);
				}
			}

			this.state = 124;
			localctx._kind = this.match(EdictParser.ID);
			this.state = 125;
			this.match(EdictParser.STRING);
			this.state = 126;
			this.objectOpen();
			this.state = 135;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 4, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 127;
					this.authorityItem();
					this.state = 129;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					do {
						{
						{
						this.state = 128;
						this.match(EdictParser.NL);
						}
						}
						this.state = 131;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					} while (_la===57);
					}
					}
				}
				this.state = 137;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 4, this._ctx);
			}
			this.state = 139;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 201855408) !== 0) || _la===55) {
				{
				this.state = 138;
				this.authorityItem();
				}
			}

			this.state = 141;
			this.match(EdictParser.T__0);
			this.state = 145;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 142;
				this.match(EdictParser.NL);
				}
				}
				this.state = 147;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 148;
			this.match(EdictParser.EOF);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public languageDeclaration(): LanguageDeclarationContext {
		let localctx: LanguageDeclarationContext = new LanguageDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 2, EdictParser.RULE_languageDeclaration);
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 150;
			this.match(EdictParser.T__1);
			this.state = 151;
			this.match(EdictParser.STRING);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public authorityItem(): AuthorityItemContext {
		let localctx: AuthorityItemContext = new AuthorityItemContext(this, this._ctx, this.state);
		this.enterRule(localctx, 4, EdictParser.RULE_authorityItem);
		try {
			this.state = 163;
			this._errHandler.sync(this);
			switch ( this._interp.adaptivePredict(this._input, 7, this._ctx) ) {
			case 1:
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 153;
				this.property();
				}
				break;
			case 2:
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 154;
				this.configDeclaration();
				}
				break;
			case 3:
				this.enterOuterAlt(localctx, 3);
				{
				this.state = 155;
				this.inputDeclaration();
				}
				break;
			case 4:
				this.enterOuterAlt(localctx, 4);
				{
				this.state = 156;
				this.dataStructDeclaration();
				}
				break;
			case 5:
				this.enterOuterAlt(localctx, 5);
				{
				this.state = 157;
				this.approverDeclaration();
				}
				break;
			case 6:
				this.enterOuterAlt(localctx, 6);
				{
				this.state = 158;
				this.extensionDeclaration();
				}
				break;
			case 7:
				this.enterOuterAlt(localctx, 7);
				{
				this.state = 159;
				this.pdpDeclaration();
				}
				break;
			case 8:
				this.enterOuterAlt(localctx, 8);
				{
				this.state = 160;
				this.binding();
				}
				break;
			case 9:
				this.enterOuterAlt(localctx, 9);
				{
				this.state = 161;
				this.functionDeclaration();
				}
				break;
			case 10:
				this.enterOuterAlt(localctx, 10);
				{
				this.state = 162;
				this.policyDeclaration();
				}
				break;
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public property(): PropertyContext {
		let localctx: PropertyContext = new PropertyContext(this, this._ctx, this.state);
		this.enterRule(localctx, 6, EdictParser.RULE_property);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 165;
			this.match(EdictParser.ID);
			this.state = 166;
			this.match(EdictParser.T__2);
			this.state = 170;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 167;
				this.match(EdictParser.NL);
				}
				}
				this.state = 172;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 173;
			this.expression();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public configDeclaration(): ConfigDeclarationContext {
		let localctx: ConfigDeclarationContext = new ConfigDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 8, EdictParser.RULE_configDeclaration);
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 175;
			this.match(EdictParser.T__3);
			this.state = 176;
			this.recordLiteral();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public inputDeclaration(): InputDeclarationContext {
		let localctx: InputDeclarationContext = new InputDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 10, EdictParser.RULE_inputDeclaration);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 178;
			this.match(EdictParser.T__4);
			this.state = 179;
			this.match(EdictParser.ID);
			this.state = 199;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 6:
				{
				this.state = 180;
				this.match(EdictParser.T__5);
				this.state = 181;
				this.typeReference();
				}
				break;
			case 34:
				{
				this.state = 182;
				this.objectOpen();
				this.state = 191;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 10, this._ctx);
				while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
					if (_alt === 1) {
						{
						{
						this.state = 183;
						this.inputField();
						this.state = 185;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
						do {
							{
							{
							this.state = 184;
							this.match(EdictParser.NL);
							}
							}
							this.state = 187;
							this._errHandler.sync(this);
							_la = this._input.LA(1);
						} while (_la===57);
						}
						}
					}
					this.state = 193;
					this._errHandler.sync(this);
					_alt = this._interp.adaptivePredict(this._input, 10, this._ctx);
				}
				this.state = 195;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				if (_la===55 || _la===56) {
					{
					this.state = 194;
					this.inputField();
					}
				}

				this.state = 197;
				this.match(EdictParser.T__0);
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public dataStructDeclaration(): DataStructDeclarationContext {
		let localctx: DataStructDeclarationContext = new DataStructDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 12, EdictParser.RULE_dataStructDeclaration);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 201;
			this.match(EdictParser.T__6);
			this.state = 202;
			this.match(EdictParser.ID);
			this.state = 203;
			this.objectOpen();
			this.state = 212;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 14, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 204;
					this.inputField();
					this.state = 206;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					do {
						{
						{
						this.state = 205;
						this.match(EdictParser.NL);
						}
						}
						this.state = 208;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					} while (_la===57);
					}
					}
				}
				this.state = 214;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 14, this._ctx);
			}
			this.state = 216;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===55 || _la===56) {
				{
				this.state = 215;
				this.inputField();
				}
			}

			this.state = 218;
			this.match(EdictParser.T__0);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public approverDeclaration(): ApproverDeclarationContext {
		let localctx: ApproverDeclarationContext = new ApproverDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 14, EdictParser.RULE_approverDeclaration);
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 220;
			this.match(EdictParser.T__7);
			this.state = 221;
			this.match(EdictParser.ID);
			this.state = 222;
			this.recordLiteral();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public extensionDeclaration(): ExtensionDeclarationContext {
		let localctx: ExtensionDeclarationContext = new ExtensionDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 16, EdictParser.RULE_extensionDeclaration);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 224;
			localctx._kind = this.match(EdictParser.ID);
			this.state = 225;
			localctx._name = this.match(EdictParser.ID);
			this.state = 226;
			this.match(EdictParser.T__5);
			this.state = 227;
			localctx._module_ = this.match(EdictParser.ID);
			this.state = 228;
			this.objectOpen();
			this.state = 237;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 17, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 229;
					this.extensionItem();
					this.state = 231;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					do {
						{
						{
						this.state = 230;
						this.match(EdictParser.NL);
						}
						}
						this.state = 233;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					} while (_la===57);
					}
					}
				}
				this.state = 239;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 17, this._ctx);
			}
			this.state = 241;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===7 || _la===12 || _la===55) {
				{
				this.state = 240;
				this.extensionItem();
				}
			}

			this.state = 243;
			this.match(EdictParser.T__0);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public pdpDeclaration(): PdpDeclarationContext {
		let localctx: PdpDeclarationContext = new PdpDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 18, EdictParser.RULE_pdpDeclaration);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 245;
			localctx._kind = this.match(EdictParser.ID);
			this.state = 246;
			localctx._name = this.match(EdictParser.ID);
			this.state = 247;
			this.objectOpen();
			this.state = 256;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 20, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 248;
					this.pdpItem();
					this.state = 250;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					do {
						{
						{
						this.state = 249;
						this.match(EdictParser.NL);
						}
						}
						this.state = 252;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					} while (_la===57);
					}
					}
				}
				this.state = 258;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 20, this._ctx);
			}
			this.state = 260;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===7 || _la===55) {
				{
				this.state = 259;
				this.pdpItem();
				}
			}

			this.state = 262;
			this.match(EdictParser.T__0);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public pdpItem(): PdpItemContext {
		let localctx: PdpItemContext = new PdpItemContext(this, this._ctx, this.state);
		this.enterRule(localctx, 20, EdictParser.RULE_pdpItem);
		try {
			this.state = 267;
			this._errHandler.sync(this);
			switch ( this._interp.adaptivePredict(this._input, 22, this._ctx) ) {
			case 1:
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 264;
				this.property();
				}
				break;
			case 2:
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 265;
				this.dataStructDeclaration();
				}
				break;
			case 3:
				this.enterOuterAlt(localctx, 3);
				{
				this.state = 266;
				this.pdpMethod();
				}
				break;
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public pdpMethod(): PdpMethodContext {
		let localctx: PdpMethodContext = new PdpMethodContext(this, this._ctx, this.state);
		this.enterRule(localctx, 22, EdictParser.RULE_pdpMethod);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 269;
			localctx._kind = this.match(EdictParser.ID);
			this.state = 270;
			localctx._name = this.match(EdictParser.ID);
			this.state = 271;
			this.match(EdictParser.T__8);
			this.state = 275;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 23, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 272;
					this.match(EdictParser.NL);
					}
					}
				}
				this.state = 277;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 23, this._ctx);
			}
			this.state = 298;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===55 || _la===56) {
				{
				this.state = 278;
				this.pdpParameter();
				this.state = 295;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 26, this._ctx);
				while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
					if (_alt === 1) {
						{
						{
						this.state = 282;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
						while (_la===57) {
							{
							{
							this.state = 279;
							this.match(EdictParser.NL);
							}
							}
							this.state = 284;
							this._errHandler.sync(this);
							_la = this._input.LA(1);
						}
						this.state = 285;
						this.match(EdictParser.T__9);
						this.state = 289;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
						while (_la===57) {
							{
							{
							this.state = 286;
							this.match(EdictParser.NL);
							}
							}
							this.state = 291;
							this._errHandler.sync(this);
							_la = this._input.LA(1);
						}
						this.state = 292;
						this.pdpParameter();
						}
						}
					}
					this.state = 297;
					this._errHandler.sync(this);
					_alt = this._interp.adaptivePredict(this._input, 26, this._ctx);
				}
				}
			}

			this.state = 303;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 300;
				this.match(EdictParser.NL);
				}
				}
				this.state = 305;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 306;
			this.match(EdictParser.T__10);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public pdpParameter(): PdpParameterContext {
		let localctx: PdpParameterContext = new PdpParameterContext(this, this._ctx, this.state);
		this.enterRule(localctx, 24, EdictParser.RULE_pdpParameter);
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 308;
			this.memberName();
			this.state = 309;
			this.match(EdictParser.T__5);
			this.state = 310;
			this.typeReference();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public extensionItem(): ExtensionItemContext {
		let localctx: ExtensionItemContext = new ExtensionItemContext(this, this._ctx, this.state);
		this.enterRule(localctx, 26, EdictParser.RULE_extensionItem);
		try {
			this.state = 315;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 55:
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 312;
				this.property();
				}
				break;
			case 12:
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 313;
				this.signatureDeclaration();
				}
				break;
			case 7:
				this.enterOuterAlt(localctx, 3);
				{
				this.state = 314;
				this.structDeclaration();
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public structDeclaration(): StructDeclarationContext {
		let localctx: StructDeclarationContext = new StructDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 28, EdictParser.RULE_structDeclaration);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 317;
			this.match(EdictParser.T__6);
			this.state = 318;
			this.memberName();
			this.state = 319;
			this.objectOpen();
			this.state = 328;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 31, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 320;
					this.wireParameter();
					this.state = 322;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					do {
						{
						{
						this.state = 321;
						this.match(EdictParser.NL);
						}
						}
						this.state = 324;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					} while (_la===57);
					}
					}
				}
				this.state = 330;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 31, this._ctx);
			}
			this.state = 332;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===55 || _la===56) {
				{
				this.state = 331;
				this.wireParameter();
				}
			}

			this.state = 334;
			this.match(EdictParser.T__0);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public signatureDeclaration(): SignatureDeclarationContext {
		let localctx: SignatureDeclarationContext = new SignatureDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 30, EdictParser.RULE_signatureDeclaration);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 336;
			this.match(EdictParser.T__11);
			this.state = 337;
			this.memberName();
			this.state = 338;
			this.match(EdictParser.T__8);
			this.state = 347;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===55 || _la===56) {
				{
				this.state = 339;
				this.wireParameter();
				this.state = 344;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===10) {
					{
					{
					this.state = 340;
					this.match(EdictParser.T__9);
					this.state = 341;
					this.wireParameter();
					}
					}
					this.state = 346;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				}
			}

			this.state = 349;
			this.match(EdictParser.T__10);
			this.state = 352;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===6) {
				{
				this.state = 350;
				this.match(EdictParser.T__5);
				this.state = 351;
				this.wireType();
				}
			}

			this.state = 355;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===34) {
				{
				this.state = 354;
				this.recordLiteral();
				}
			}

			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public wireParameter(): WireParameterContext {
		let localctx: WireParameterContext = new WireParameterContext(this, this._ctx, this.state);
		this.enterRule(localctx, 32, EdictParser.RULE_wireParameter);
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 357;
			this.memberName();
			this.state = 358;
			this.match(EdictParser.T__5);
			this.state = 359;
			this.wireType();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public wireType(): WireTypeContext {
		let localctx: WireTypeContext = new WireTypeContext(this, this._ctx, this.state);
		this.enterRule(localctx, 34, EdictParser.RULE_wireType);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 361;
			this.qualifiedName();
			this.state = 373;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===13) {
				{
				this.state = 362;
				this.match(EdictParser.T__12);
				this.state = 363;
				this.wireType();
				this.state = 368;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===10) {
					{
					{
					this.state = 364;
					this.match(EdictParser.T__9);
					this.state = 365;
					this.wireType();
					}
					}
					this.state = 370;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 371;
				this.match(EdictParser.T__13);
				}
			}

			this.state = 382;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===15) {
				{
				{
				this.state = 375;
				this.match(EdictParser.T__14);
				this.state = 377;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				if (_la===52) {
					{
					this.state = 376;
					this.match(EdictParser.NUMBER);
					}
				}

				this.state = 379;
				this.match(EdictParser.T__15);
				}
				}
				this.state = 384;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 386;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===17) {
				{
				this.state = 385;
				this.match(EdictParser.T__16);
				}
			}

			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public inputField(): InputFieldContext {
		let localctx: InputFieldContext = new InputFieldContext(this, this._ctx, this.state);
		this.enterRule(localctx, 36, EdictParser.RULE_inputField);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 388;
			this.memberName();
			this.state = 389;
			this.match(EdictParser.T__5);
			this.state = 390;
			this.typeReference();
			this.state = 399;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===3) {
				{
				this.state = 391;
				this.match(EdictParser.T__2);
				this.state = 395;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 392;
					this.match(EdictParser.NL);
					}
					}
					this.state = 397;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 398;
				this.expression();
				}
			}

			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public typeReference(): TypeReferenceContext {
		let localctx: TypeReferenceContext = new TypeReferenceContext(this, this._ctx, this.state);
		this.enterRule(localctx, 38, EdictParser.RULE_typeReference);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 401;
			this.qualifiedName();
			this.state = 413;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===13) {
				{
				this.state = 402;
				this.match(EdictParser.T__12);
				this.state = 403;
				this.typeReference();
				this.state = 408;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===10) {
					{
					{
					this.state = 404;
					this.match(EdictParser.T__9);
					this.state = 405;
					this.typeReference();
					}
					}
					this.state = 410;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 411;
				this.match(EdictParser.T__13);
				}
			}

			this.state = 416;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===17) {
				{
				this.state = 415;
				this.match(EdictParser.T__16);
				}
			}

			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public qualifiedName(): QualifiedNameContext {
		let localctx: QualifiedNameContext = new QualifiedNameContext(this, this._ctx, this.state);
		this.enterRule(localctx, 40, EdictParser.RULE_qualifiedName);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 418;
			this.match(EdictParser.ID);
			this.state = 423;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===18) {
				{
				{
				this.state = 419;
				this.match(EdictParser.T__17);
				this.state = 420;
				this.memberName();
				}
				}
				this.state = 425;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public memberName(): MemberNameContext {
		let localctx: MemberNameContext = new MemberNameContext(this, this._ctx, this.state);
		this.enterRule(localctx, 42, EdictParser.RULE_memberName);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 426;
			_la = this._input.LA(1);
			if(!(_la===55 || _la===56)) {
			this._errHandler.recoverInline(this);
			}
			else {
				this._errHandler.reportMatch(this);
			    this.consume();
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public functionDeclaration(): FunctionDeclarationContext {
		let localctx: FunctionDeclarationContext = new FunctionDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 44, EdictParser.RULE_functionDeclaration);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 428;
			this.match(EdictParser.T__11);
			this.state = 429;
			this.match(EdictParser.ID);
			this.state = 430;
			this.match(EdictParser.T__8);
			this.state = 434;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 48, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 431;
					this.match(EdictParser.NL);
					}
					}
				}
				this.state = 436;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 48, this._ctx);
			}
			this.state = 457;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===55) {
				{
				this.state = 437;
				this.parameter();
				this.state = 454;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 51, this._ctx);
				while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
					if (_alt === 1) {
						{
						{
						this.state = 441;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
						while (_la===57) {
							{
							{
							this.state = 438;
							this.match(EdictParser.NL);
							}
							}
							this.state = 443;
							this._errHandler.sync(this);
							_la = this._input.LA(1);
						}
						this.state = 444;
						this.match(EdictParser.T__9);
						this.state = 448;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
						while (_la===57) {
							{
							{
							this.state = 445;
							this.match(EdictParser.NL);
							}
							}
							this.state = 450;
							this._errHandler.sync(this);
							_la = this._input.LA(1);
						}
						this.state = 451;
						this.parameter();
						}
						}
					}
					this.state = 456;
					this._errHandler.sync(this);
					_alt = this._interp.adaptivePredict(this._input, 51, this._ctx);
				}
				}
			}

			this.state = 462;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 459;
				this.match(EdictParser.NL);
				}
				}
				this.state = 464;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 465;
			this.match(EdictParser.T__10);
			this.state = 468;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===6) {
				{
				this.state = 466;
				this.match(EdictParser.T__5);
				this.state = 467;
				this.typeReference();
				}
			}

			this.state = 473;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 470;
				this.match(EdictParser.NL);
				}
				}
				this.state = 475;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 476;
			this.block();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public parameter(): ParameterContext {
		let localctx: ParameterContext = new ParameterContext(this, this._ctx, this.state);
		this.enterRule(localctx, 46, EdictParser.RULE_parameter);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 478;
			this.match(EdictParser.ID);
			this.state = 481;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===6) {
				{
				this.state = 479;
				this.match(EdictParser.T__5);
				this.state = 480;
				this.typeReference();
				}
			}

			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public policyDeclaration(): PolicyDeclarationContext {
		let localctx: PolicyDeclarationContext = new PolicyDeclarationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 48, EdictParser.RULE_policyDeclaration);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 483;
			this.match(EdictParser.T__18);
			this.state = 484;
			this.match(EdictParser.STRING);
			this.state = 485;
			this.objectOpen();
			this.state = 494;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 58, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 486;
					this.policyItem();
					this.state = 488;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					do {
						{
						{
						this.state = 487;
						this.match(EdictParser.NL);
						}
						}
						this.state = 490;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					} while (_la===57);
					}
					}
				}
				this.state = 496;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 58, this._ctx);
			}
			this.state = 498;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if ((((_la) & ~0x1F) === 0 && ((1 << _la) & 225443840) !== 0)) {
				{
				this.state = 497;
				this.policyItem();
				}
			}

			this.state = 500;
			this.match(EdictParser.T__0);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public policyItem(): PolicyItemContext {
		let localctx: PolicyItemContext = new PolicyItemContext(this, this._ctx, this.state);
		this.enterRule(localctx, 50, EdictParser.RULE_policyItem);
		try {
			this.state = 506;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 26:
			case 27:
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 502;
				this.binding();
				}
				break;
			case 20:
			case 21:
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 503;
				this.decisionRule();
				}
				break;
			case 22:
				this.enterOuterAlt(localctx, 3);
				{
				this.state = 504;
				this.requirementRule();
				}
				break;
			case 24:
				this.enterOuterAlt(localctx, 4);
				{
				this.state = 505;
				this.defaultRule();
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public decisionRule(): DecisionRuleContext {
		let localctx: DecisionRuleContext = new DecisionRuleContext(this, this._ctx, this.state);
		this.enterRule(localctx, 52, EdictParser.RULE_decisionRule);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 508;
			localctx._effect = this._input.LT(1);
			_la = this._input.LA(1);
			if(!(_la===20 || _la===21)) {
			    localctx._effect = this._errHandler.recoverInline(this);
			}
			else {
				this._errHandler.reportMatch(this);
			    this.consume();
			}
			this.state = 510;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===53) {
				{
				this.state = 509;
				this.match(EdictParser.STRING);
				}
			}

			this.state = 512;
			this.condition();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public requirementRule(): RequirementRuleContext {
		let localctx: RequirementRuleContext = new RequirementRuleContext(this, this._ctx, this.state);
		this.enterRule(localctx, 54, EdictParser.RULE_requirementRule);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 514;
			this.match(EdictParser.T__21);
			this.state = 515;
			this.requirement();
			this.state = 517;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===25 || _la===51) {
				{
				this.state = 516;
				this.condition();
				}
			}

			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public requirement(): RequirementContext {
		let localctx: RequirementContext = new RequirementContext(this, this._ctx, this.state);
		this.enterRule(localctx, 56, EdictParser.RULE_requirement);
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 521;
			this._errHandler.sync(this);
			switch ( this._interp.adaptivePredict(this._input, 63, this._ctx) ) {
			case 1:
				{
				this.state = 519;
				this.match(EdictParser.NUMBER);
				this.state = 520;
				this.match(EdictParser.T__22);
				}
				break;
			}
			this.state = 523;
			this.expression();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public defaultRule(): DefaultRuleContext {
		let localctx: DefaultRuleContext = new DefaultRuleContext(this, this._ctx, this.state);
		this.enterRule(localctx, 58, EdictParser.RULE_defaultRule);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 525;
			this.match(EdictParser.T__23);
			this.state = 533;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 20:
			case 21:
				{
				this.state = 526;
				localctx._effect = this._input.LT(1);
				_la = this._input.LA(1);
				if(!(_la===20 || _la===21)) {
				    localctx._effect = this._errHandler.recoverInline(this);
				}
				else {
					this._errHandler.reportMatch(this);
				    this.consume();
				}
				this.state = 529;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				if (_la===22) {
					{
					this.state = 527;
					this.match(EdictParser.T__21);
					this.state = 528;
					this.requirement();
					}
				}

				}
				break;
			case 22:
				{
				this.state = 531;
				localctx._effect = this.match(EdictParser.T__21);
				this.state = 532;
				this.requirement();
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public condition(): ConditionContext {
		let localctx: ConditionContext = new ConditionContext(this, this._ctx, this.state);
		this.enterRule(localctx, 60, EdictParser.RULE_condition);
		let _la: number;
		try {
			this.state = 553;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 25:
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 535;
				this.match(EdictParser.T__24);
				this.state = 536;
				this.match(EdictParser.T__8);
				this.state = 540;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 537;
					this.match(EdictParser.NL);
					}
					}
					this.state = 542;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 543;
				this.expression();
				this.state = 547;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 544;
					this.match(EdictParser.NL);
					}
					}
					this.state = 549;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 550;
				this.match(EdictParser.T__10);
				}
				break;
			case 51:
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 552;
				this.whenExpression();
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public binding(): BindingContext {
		let localctx: BindingContext = new BindingContext(this, this._ctx, this.state);
		this.enterRule(localctx, 62, EdictParser.RULE_binding);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 555;
			localctx._kind = this._input.LT(1);
			_la = this._input.LA(1);
			if(!(_la===26 || _la===27)) {
			    localctx._kind = this._errHandler.recoverInline(this);
			}
			else {
				this._errHandler.reportMatch(this);
			    this.consume();
			}
			this.state = 556;
			this.match(EdictParser.ID);
			this.state = 559;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===6) {
				{
				this.state = 557;
				this.match(EdictParser.T__5);
				this.state = 558;
				this.typeReference();
				}
			}

			this.state = 561;
			this.match(EdictParser.T__2);
			this.state = 565;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 562;
				this.match(EdictParser.NL);
				}
				}
				this.state = 567;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 568;
			this.expression();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public block(): BlockContext {
		let localctx: BlockContext = new BlockContext(this, this._ctx, this.state);
		this.enterRule(localctx, 64, EdictParser.RULE_block);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 570;
			this.objectOpen();
			this.state = 579;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 72, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 571;
					this.statement();
					this.state = 573;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					do {
						{
						{
						this.state = 572;
						this.match(EdictParser.NL);
						}
						}
						this.state = 575;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					} while (_la===57);
					}
					}
				}
				this.state = 581;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 72, this._ctx);
			}
			this.state = 583;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (((((_la - 25)) & ~0x1F) === 0 && ((1 << (_la - 25)) & 1073741991) !== 0)) {
				{
				this.state = 582;
				this.statement();
				}
			}

			this.state = 585;
			this.match(EdictParser.T__0);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public statement(): StatementContext {
		let localctx: StatementContext = new StatementContext(this, this._ctx, this.state);
		this.enterRule(localctx, 66, EdictParser.RULE_statement);
		try {
			this.state = 592;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 26:
			case 27:
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 587;
				this.binding();
				}
				break;
			case 55:
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 588;
				this.assignment();
				}
				break;
			case 30:
				this.enterOuterAlt(localctx, 3);
				{
				this.state = 589;
				this.returnStatement();
				}
				break;
			case 25:
				this.enterOuterAlt(localctx, 4);
				{
				this.state = 590;
				this.ifStatement();
				}
				break;
			case 32:
				this.enterOuterAlt(localctx, 5);
				{
				this.state = 591;
				this.forStatement();
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public assignment(): AssignmentContext {
		let localctx: AssignmentContext = new AssignmentContext(this, this._ctx, this.state);
		this.enterRule(localctx, 68, EdictParser.RULE_assignment);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 594;
			this.match(EdictParser.ID);
			this.state = 595;
			localctx._op = this._input.LT(1);
			_la = this._input.LA(1);
			if(!((((_la) & ~0x1F) === 0 && ((1 << _la) & 805306376) !== 0))) {
			    localctx._op = this._errHandler.recoverInline(this);
			}
			else {
				this._errHandler.reportMatch(this);
			    this.consume();
			}
			this.state = 599;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 596;
				this.match(EdictParser.NL);
				}
				}
				this.state = 601;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 602;
			this.expression();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public returnStatement(): ReturnStatementContext {
		let localctx: ReturnStatementContext = new ReturnStatementContext(this, this._ctx, this.state);
		this.enterRule(localctx, 70, EdictParser.RULE_returnStatement);
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 604;
			this.match(EdictParser.T__29);
			this.state = 605;
			this.expression();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public ifStatement(): IfStatementContext {
		let localctx: IfStatementContext = new IfStatementContext(this, this._ctx, this.state);
		this.enterRule(localctx, 72, EdictParser.RULE_ifStatement);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 607;
			this.match(EdictParser.T__24);
			this.state = 608;
			this.match(EdictParser.T__8);
			this.state = 612;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 609;
				this.match(EdictParser.NL);
				}
				}
				this.state = 614;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 615;
			this.expression();
			this.state = 619;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 616;
				this.match(EdictParser.NL);
				}
				}
				this.state = 621;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 622;
			this.match(EdictParser.T__10);
			this.state = 626;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 623;
				this.match(EdictParser.NL);
				}
				}
				this.state = 628;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 629;
			this.block();
			this.state = 647;
			this._errHandler.sync(this);
			switch ( this._interp.adaptivePredict(this._input, 82, this._ctx) ) {
			case 1:
				{
				this.state = 633;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 630;
					this.match(EdictParser.NL);
					}
					}
					this.state = 635;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 636;
				this.match(EdictParser.T__30);
				this.state = 640;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 637;
					this.match(EdictParser.NL);
					}
					}
					this.state = 642;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 645;
				this._errHandler.sync(this);
				switch (this._input.LA(1)) {
				case 25:
					{
					this.state = 643;
					this.ifStatement();
					}
					break;
				case 34:
					{
					this.state = 644;
					this.block();
					}
					break;
				default:
					throw new NoViableAltException(this);
				}
				}
				break;
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public forStatement(): ForStatementContext {
		let localctx: ForStatementContext = new ForStatementContext(this, this._ctx, this.state);
		this.enterRule(localctx, 74, EdictParser.RULE_forStatement);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 649;
			this.match(EdictParser.T__31);
			this.state = 650;
			this.match(EdictParser.T__8);
			this.state = 651;
			this.match(EdictParser.ID);
			this.state = 652;
			this.match(EdictParser.T__32);
			this.state = 653;
			this.expression();
			this.state = 654;
			this.match(EdictParser.T__10);
			this.state = 658;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 655;
				this.match(EdictParser.NL);
				}
				}
				this.state = 660;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 661;
			this.block();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public objectOpen(): ObjectOpenContext {
		let localctx: ObjectOpenContext = new ObjectOpenContext(this, this._ctx, this.state);
		this.enterRule(localctx, 76, EdictParser.RULE_objectOpen);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 663;
			this.match(EdictParser.T__33);
			this.state = 667;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 664;
				this.match(EdictParser.NL);
				}
				}
				this.state = 669;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public expression(): ExpressionContext {
		let localctx: ExpressionContext = new ExpressionContext(this, this._ctx, this.state);
		this.enterRule(localctx, 78, EdictParser.RULE_expression);
		let _la: number;
		try {
			this.state = 680;
			this._errHandler.sync(this);
			switch ( this._interp.adaptivePredict(this._input, 86, this._ctx) ) {
			case 1:
				localctx = new LambdaExpressionContext(this, localctx);
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 670;
				this.match(EdictParser.ID);
				this.state = 671;
				this.match(EdictParser.T__34);
				this.state = 675;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 672;
					this.match(EdictParser.NL);
					}
					}
					this.state = 677;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 678;
				this.expression();
				}
				break;
			case 2:
				localctx = new ValueExpressionContext(this, localctx);
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 679;
				this.orExpression();
				}
				break;
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public orExpression(): OrExpressionContext {
		let localctx: OrExpressionContext = new OrExpressionContext(this, this._ctx, this.state);
		this.enterRule(localctx, 80, EdictParser.RULE_orExpression);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 682;
			this.andExpression();
			this.state = 693;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===36) {
				{
				{
				this.state = 683;
				this.match(EdictParser.T__35);
				this.state = 687;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 684;
					this.match(EdictParser.NL);
					}
					}
					this.state = 689;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 690;
				this.andExpression();
				}
				}
				this.state = 695;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public andExpression(): AndExpressionContext {
		let localctx: AndExpressionContext = new AndExpressionContext(this, this._ctx, this.state);
		this.enterRule(localctx, 82, EdictParser.RULE_andExpression);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 696;
			this.comparison();
			this.state = 707;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===37) {
				{
				{
				this.state = 697;
				this.match(EdictParser.T__36);
				this.state = 701;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 698;
					this.match(EdictParser.NL);
					}
					}
					this.state = 703;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 704;
				this.comparison();
				}
				}
				this.state = 709;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public comparison(): ComparisonContext {
		let localctx: ComparisonContext = new ComparisonContext(this, this._ctx, this.state);
		this.enterRule(localctx, 84, EdictParser.RULE_comparison);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 710;
			this.addition();
			this.state = 722;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (((((_la - 13)) & ~0x1F) === 0 && ((1 << (_la - 13)) & 1041235971) !== 0)) {
				{
				{
				this.state = 711;
				this.comparisonOperator();
				this.state = 715;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 712;
					this.match(EdictParser.NL);
					}
					}
					this.state = 717;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 718;
				this.addition();
				}
				}
				this.state = 724;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public comparisonOperator(): ComparisonOperatorContext {
		let localctx: ComparisonOperatorContext = new ComparisonOperatorContext(this, this._ctx, this.state);
		this.enterRule(localctx, 86, EdictParser.RULE_comparisonOperator);
		try {
			this.state = 734;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 38:
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 725;
				this.match(EdictParser.T__37);
				}
				break;
			case 39:
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 726;
				this.match(EdictParser.T__38);
				}
				break;
			case 40:
				this.enterOuterAlt(localctx, 3);
				{
				this.state = 727;
				this.match(EdictParser.T__39);
				}
				break;
			case 41:
				this.enterOuterAlt(localctx, 4);
				{
				this.state = 728;
				this.match(EdictParser.T__40);
				}
				break;
			case 13:
				this.enterOuterAlt(localctx, 5);
				{
				this.state = 729;
				this.match(EdictParser.T__12);
				}
				break;
			case 14:
				this.enterOuterAlt(localctx, 6);
				{
				this.state = 730;
				this.match(EdictParser.T__13);
				}
				break;
			case 33:
				this.enterOuterAlt(localctx, 7);
				{
				this.state = 731;
				this.match(EdictParser.T__32);
				}
				break;
			case 42:
				this.enterOuterAlt(localctx, 8);
				{
				this.state = 732;
				this.match(EdictParser.T__41);
				this.state = 733;
				this.match(EdictParser.T__32);
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public addition(): AdditionContext {
		let localctx: AdditionContext = new AdditionContext(this, this._ctx, this.state);
		this.enterRule(localctx, 88, EdictParser.RULE_addition);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 736;
			this.multiplication();
			this.state = 747;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===43 || _la===44) {
				{
				{
				this.state = 737;
				_la = this._input.LA(1);
				if(!(_la===43 || _la===44)) {
				this._errHandler.recoverInline(this);
				}
				else {
					this._errHandler.reportMatch(this);
				    this.consume();
				}
				this.state = 741;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 738;
					this.match(EdictParser.NL);
					}
					}
					this.state = 743;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 744;
				this.multiplication();
				}
				}
				this.state = 749;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public multiplication(): MultiplicationContext {
		let localctx: MultiplicationContext = new MultiplicationContext(this, this._ctx, this.state);
		this.enterRule(localctx, 90, EdictParser.RULE_multiplication);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 750;
			this.unary();
			this.state = 761;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 7) !== 0)) {
				{
				{
				this.state = 751;
				_la = this._input.LA(1);
				if(!(((((_la - 45)) & ~0x1F) === 0 && ((1 << (_la - 45)) & 7) !== 0))) {
				this._errHandler.recoverInline(this);
				}
				else {
					this._errHandler.reportMatch(this);
				    this.consume();
				}
				this.state = 755;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 752;
					this.match(EdictParser.NL);
					}
					}
					this.state = 757;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 758;
				this.unary();
				}
				}
				this.state = 763;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public unary(): UnaryContext {
		let localctx: UnaryContext = new UnaryContext(this, this._ctx, this.state);
		this.enterRule(localctx, 92, EdictParser.RULE_unary);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 773;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (((((_la - 42)) & ~0x1F) === 0 && ((1 << (_la - 42)) & 7) !== 0)) {
				{
				{
				this.state = 764;
				_la = this._input.LA(1);
				if(!(((((_la - 42)) & ~0x1F) === 0 && ((1 << (_la - 42)) & 7) !== 0))) {
				this._errHandler.recoverInline(this);
				}
				else {
					this._errHandler.reportMatch(this);
				    this.consume();
				}
				this.state = 768;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 765;
					this.match(EdictParser.NL);
					}
					}
					this.state = 770;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				}
				}
				this.state = 775;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 776;
			this.postfix();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public postfix(): PostfixContext {
		let localctx: PostfixContext = new PostfixContext(this, this._ctx, this.state);
		this.enterRule(localctx, 94, EdictParser.RULE_postfix);
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 778;
			this.primary();
			this.state = 782;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 100, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 779;
					this.suffix();
					}
					}
				}
				this.state = 784;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 100, this._ctx);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public suffix(): SuffixContext {
		let localctx: SuffixContext = new SuffixContext(this, this._ctx, this.state);
		this.enterRule(localctx, 96, EdictParser.RULE_suffix);
		let _la: number;
		try {
			let _alt: number;
			this.state = 826;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 18:
			case 57:
			case 60:
				localctx = new MemberSuffixContext(this, localctx);
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 788;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57 || _la===60) {
					{
					{
					this.state = 785;
					_la = this._input.LA(1);
					if(!(_la===57 || _la===60)) {
					this._errHandler.recoverInline(this);
					}
					else {
						this._errHandler.reportMatch(this);
					    this.consume();
					}
					}
					}
					this.state = 790;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 791;
				this.match(EdictParser.T__17);
				this.state = 792;
				this.memberName();
				}
				break;
			case 9:
				localctx = new CallSuffixContext(this, localctx);
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 793;
				this.match(EdictParser.T__8);
				this.state = 797;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 102, this._ctx);
				while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
					if (_alt === 1) {
						{
						{
						this.state = 794;
						this.match(EdictParser.NL);
						}
						}
					}
					this.state = 799;
					this._errHandler.sync(this);
					_alt = this._interp.adaptivePredict(this._input, 102, this._ctx);
				}
				this.state = 801;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				if (_la===9 || _la===15 || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 4179713) !== 0)) {
					{
					this.state = 800;
					this.argumentList();
					}
				}

				this.state = 806;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 803;
					this.match(EdictParser.NL);
					}
					}
					this.state = 808;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 809;
				this.match(EdictParser.T__10);
				}
				break;
			case 15:
				localctx = new IndexSuffixContext(this, localctx);
				this.enterOuterAlt(localctx, 3);
				{
				this.state = 810;
				this.match(EdictParser.T__14);
				this.state = 814;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 811;
					this.match(EdictParser.NL);
					}
					}
					this.state = 816;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 817;
				this.expression();
				this.state = 821;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 818;
					this.match(EdictParser.NL);
					}
					}
					this.state = 823;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 824;
				this.match(EdictParser.T__15);
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public argumentList(): ArgumentListContext {
		let localctx: ArgumentListContext = new ArgumentListContext(this, this._ctx, this.state);
		this.enterRule(localctx, 98, EdictParser.RULE_argumentList);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 828;
			this.expression();
			this.state = 845;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 110, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 832;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					while (_la===57) {
						{
						{
						this.state = 829;
						this.match(EdictParser.NL);
						}
						}
						this.state = 834;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					}
					this.state = 835;
					this.match(EdictParser.T__9);
					this.state = 839;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					while (_la===57) {
						{
						{
						this.state = 836;
						this.match(EdictParser.NL);
						}
						}
						this.state = 841;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					}
					this.state = 842;
					this.expression();
					}
					}
				}
				this.state = 847;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 110, this._ctx);
			}
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public primary(): PrimaryContext {
		let localctx: PrimaryContext = new PrimaryContext(this, this._ctx, this.state);
		this.enterRule(localctx, 100, EdictParser.RULE_primary);
		let _la: number;
		try {
			this.state = 872;
			this._errHandler.sync(this);
			switch (this._input.LA(1)) {
			case 52:
				localctx = new NumberLiteralContext(this, localctx);
				this.enterOuterAlt(localctx, 1);
				{
				this.state = 848;
				this.match(EdictParser.NUMBER);
				}
				break;
			case 54:
				localctx = new BytesLiteralContext(this, localctx);
				this.enterOuterAlt(localctx, 2);
				{
				this.state = 849;
				this.match(EdictParser.BYTES);
				}
				break;
			case 53:
				localctx = new TextLiteralContext(this, localctx);
				this.enterOuterAlt(localctx, 3);
				{
				this.state = 850;
				this.match(EdictParser.STRING);
				}
				break;
			case 48:
			case 49:
			case 50:
				localctx = new ScalarLiteralContext(this, localctx);
				this.enterOuterAlt(localctx, 4);
				{
				this.state = 851;
				(localctx as ScalarLiteralContext)._value = this._input.LT(1);
				_la = this._input.LA(1);
				if(!(((((_la - 48)) & ~0x1F) === 0 && ((1 << (_la - 48)) & 7) !== 0))) {
				    (localctx as ScalarLiteralContext)._value = this._errHandler.recoverInline(this);
				}
				else {
					this._errHandler.reportMatch(this);
				    this.consume();
				}
				}
				break;
			case 55:
				localctx = new NameExpressionContext(this, localctx);
				this.enterOuterAlt(localctx, 5);
				{
				this.state = 852;
				this.match(EdictParser.ID);
				}
				break;
			case 9:
				localctx = new ParenthesizedExpressionContext(this, localctx);
				this.enterOuterAlt(localctx, 6);
				{
				this.state = 853;
				this.match(EdictParser.T__8);
				this.state = 857;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 854;
					this.match(EdictParser.NL);
					}
					}
					this.state = 859;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 860;
				this.expression();
				this.state = 864;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===57) {
					{
					{
					this.state = 861;
					this.match(EdictParser.NL);
					}
					}
					this.state = 866;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				this.state = 867;
				this.match(EdictParser.T__10);
				}
				break;
			case 15:
				localctx = new ListExpressionContext(this, localctx);
				this.enterOuterAlt(localctx, 7);
				{
				this.state = 869;
				this.listLiteral();
				}
				break;
			case 34:
				localctx = new ObjectExpressionContext(this, localctx);
				this.enterOuterAlt(localctx, 8);
				{
				this.state = 870;
				this.recordLiteral();
				}
				break;
			case 51:
				localctx = new ConjunctionExpressionContext(this, localctx);
				this.enterOuterAlt(localctx, 9);
				{
				this.state = 871;
				this.whenExpression();
				}
				break;
			default:
				throw new NoViableAltException(this);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public listLiteral(): ListLiteralContext {
		let localctx: ListLiteralContext = new ListLiteralContext(this, this._ctx, this.state);
		this.enterRule(localctx, 102, EdictParser.RULE_listLiteral);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 874;
			this.match(EdictParser.T__14);
			this.state = 878;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 114, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 875;
					this.match(EdictParser.NL);
					}
					}
				}
				this.state = 880;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 114, this._ctx);
			}
			this.state = 910;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===9 || _la===15 || ((((_la - 34)) & ~0x1F) === 0 && ((1 << (_la - 34)) & 4179713) !== 0)) {
				{
				this.state = 881;
				this.expression();
				this.state = 898;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 117, this._ctx);
				while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
					if (_alt === 1) {
						{
						{
						this.state = 885;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
						while (_la===57) {
							{
							{
							this.state = 882;
							this.match(EdictParser.NL);
							}
							}
							this.state = 887;
							this._errHandler.sync(this);
							_la = this._input.LA(1);
						}
						this.state = 888;
						this.match(EdictParser.T__9);
						this.state = 892;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
						while (_la===57) {
							{
							{
							this.state = 889;
							this.match(EdictParser.NL);
							}
							}
							this.state = 894;
							this._errHandler.sync(this);
							_la = this._input.LA(1);
						}
						this.state = 895;
						this.expression();
						}
						}
					}
					this.state = 900;
					this._errHandler.sync(this);
					_alt = this._interp.adaptivePredict(this._input, 117, this._ctx);
				}
				this.state = 904;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 118, this._ctx);
				while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
					if (_alt === 1) {
						{
						{
						this.state = 901;
						this.match(EdictParser.NL);
						}
						}
					}
					this.state = 906;
					this._errHandler.sync(this);
					_alt = this._interp.adaptivePredict(this._input, 118, this._ctx);
				}
				this.state = 908;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				if (_la===10) {
					{
					this.state = 907;
					this.match(EdictParser.T__9);
					}
				}

				}
			}

			this.state = 915;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 912;
				this.match(EdictParser.NL);
				}
				}
				this.state = 917;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 918;
			this.match(EdictParser.T__15);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public recordLiteral(): RecordLiteralContext {
		let localctx: RecordLiteralContext = new RecordLiteralContext(this, this._ctx, this.state);
		this.enterRule(localctx, 104, EdictParser.RULE_recordLiteral);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 920;
			this.objectOpen();
			this.state = 939;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			if (_la===53 || _la===55) {
				{
				this.state = 921;
				this.recordField();
				this.state = 930;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 123, this._ctx);
				while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
					if (_alt === 1) {
						{
						{
						this.state = 923;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
						do {
							{
							{
							this.state = 922;
							_la = this._input.LA(1);
							if(!(_la===10 || _la===57)) {
							this._errHandler.recoverInline(this);
							}
							else {
								this._errHandler.reportMatch(this);
							    this.consume();
							}
							}
							}
							this.state = 925;
							this._errHandler.sync(this);
							_la = this._input.LA(1);
						} while (_la===10 || _la===57);
						this.state = 927;
						this.recordField();
						}
						}
					}
					this.state = 932;
					this._errHandler.sync(this);
					_alt = this._interp.adaptivePredict(this._input, 123, this._ctx);
				}
				this.state = 936;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
				while (_la===10 || _la===57) {
					{
					{
					this.state = 933;
					_la = this._input.LA(1);
					if(!(_la===10 || _la===57)) {
					this._errHandler.recoverInline(this);
					}
					else {
						this._errHandler.reportMatch(this);
					    this.consume();
					}
					}
					}
					this.state = 938;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
				}
				}
			}

			this.state = 941;
			this.match(EdictParser.T__0);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public recordField(): RecordFieldContext {
		let localctx: RecordFieldContext = new RecordFieldContext(this, this._ctx, this.state);
		this.enterRule(localctx, 106, EdictParser.RULE_recordField);
		let _la: number;
		try {
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 943;
			_la = this._input.LA(1);
			if(!(_la===53 || _la===55)) {
			this._errHandler.recoverInline(this);
			}
			else {
				this._errHandler.reportMatch(this);
			    this.consume();
			}
			this.state = 944;
			_la = this._input.LA(1);
			if(!(_la===3 || _la===6)) {
			this._errHandler.recoverInline(this);
			}
			else {
				this._errHandler.reportMatch(this);
			    this.consume();
			}
			this.state = 948;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===57) {
				{
				{
				this.state = 945;
				this.match(EdictParser.NL);
				}
				}
				this.state = 950;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 951;
			this.expression();
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}
	// @RuleVersion(0)
	public whenExpression(): WhenExpressionContext {
		let localctx: WhenExpressionContext = new WhenExpressionContext(this, this._ctx, this.state);
		this.enterRule(localctx, 108, EdictParser.RULE_whenExpression);
		let _la: number;
		try {
			let _alt: number;
			this.enterOuterAlt(localctx, 1);
			{
			this.state = 953;
			this.match(EdictParser.T__50);
			this.state = 954;
			this.match(EdictParser.T__33);
			this.state = 958;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===60) {
				{
				{
				this.state = 955;
				this.match(EdictParser.WHEN_NL);
				}
				}
				this.state = 960;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 961;
			this.expression();
			this.state = 970;
			this._errHandler.sync(this);
			_alt = this._interp.adaptivePredict(this._input, 129, this._ctx);
			while (_alt !== 2 && _alt !== ATN.INVALID_ALT_NUMBER) {
				if (_alt === 1) {
					{
					{
					this.state = 963;
					this._errHandler.sync(this);
					_la = this._input.LA(1);
					do {
						{
						{
						this.state = 962;
						this.match(EdictParser.WHEN_NL);
						}
						}
						this.state = 965;
						this._errHandler.sync(this);
						_la = this._input.LA(1);
					} while (_la===60);
					this.state = 967;
					this.expression();
					}
					}
				}
				this.state = 972;
				this._errHandler.sync(this);
				_alt = this._interp.adaptivePredict(this._input, 129, this._ctx);
			}
			this.state = 976;
			this._errHandler.sync(this);
			_la = this._input.LA(1);
			while (_la===60) {
				{
				{
				this.state = 973;
				this.match(EdictParser.WHEN_NL);
				}
				}
				this.state = 978;
				this._errHandler.sync(this);
				_la = this._input.LA(1);
			}
			this.state = 979;
			this.match(EdictParser.T__0);
			}
		}
		catch (re) {
			if (re instanceof RecognitionException) {
				localctx.exception = re;
				this._errHandler.reportError(this, re);
				this._errHandler.recover(this, re);
			} else {
				throw re;
			}
		}
		finally {
			this.exitRule();
		}
		return localctx;
	}

	public static readonly _serializedATN: number[] = [4,1,60,982,2,0,7,0,2,
	1,7,1,2,2,7,2,2,3,7,3,2,4,7,4,2,5,7,5,2,6,7,6,2,7,7,7,2,8,7,8,2,9,7,9,2,
	10,7,10,2,11,7,11,2,12,7,12,2,13,7,13,2,14,7,14,2,15,7,15,2,16,7,16,2,17,
	7,17,2,18,7,18,2,19,7,19,2,20,7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,
	24,2,25,7,25,2,26,7,26,2,27,7,27,2,28,7,28,2,29,7,29,2,30,7,30,2,31,7,31,
	2,32,7,32,2,33,7,33,2,34,7,34,2,35,7,35,2,36,7,36,2,37,7,37,2,38,7,38,2,
	39,7,39,2,40,7,40,2,41,7,41,2,42,7,42,2,43,7,43,2,44,7,44,2,45,7,45,2,46,
	7,46,2,47,7,47,2,48,7,48,2,49,7,49,2,50,7,50,2,51,7,51,2,52,7,52,2,53,7,
	53,2,54,7,54,1,0,5,0,112,8,0,10,0,12,0,115,9,0,1,0,1,0,4,0,119,8,0,11,0,
	12,0,120,3,0,123,8,0,1,0,1,0,1,0,1,0,1,0,4,0,130,8,0,11,0,12,0,131,5,0,
	134,8,0,10,0,12,0,137,9,0,1,0,3,0,140,8,0,1,0,1,0,5,0,144,8,0,10,0,12,0,
	147,9,0,1,0,1,0,1,1,1,1,1,1,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,3,2,
	164,8,2,1,3,1,3,1,3,5,3,169,8,3,10,3,12,3,172,9,3,1,3,1,3,1,4,1,4,1,4,1,
	5,1,5,1,5,1,5,1,5,1,5,1,5,4,5,186,8,5,11,5,12,5,187,5,5,190,8,5,10,5,12,
	5,193,9,5,1,5,3,5,196,8,5,1,5,1,5,3,5,200,8,5,1,6,1,6,1,6,1,6,1,6,4,6,207,
	8,6,11,6,12,6,208,5,6,211,8,6,10,6,12,6,214,9,6,1,6,3,6,217,8,6,1,6,1,6,
	1,7,1,7,1,7,1,7,1,8,1,8,1,8,1,8,1,8,1,8,1,8,4,8,232,8,8,11,8,12,8,233,5,
	8,236,8,8,10,8,12,8,239,9,8,1,8,3,8,242,8,8,1,8,1,8,1,9,1,9,1,9,1,9,1,9,
	4,9,251,8,9,11,9,12,9,252,5,9,255,8,9,10,9,12,9,258,9,9,1,9,3,9,261,8,9,
	1,9,1,9,1,10,1,10,1,10,3,10,268,8,10,1,11,1,11,1,11,1,11,5,11,274,8,11,
	10,11,12,11,277,9,11,1,11,1,11,5,11,281,8,11,10,11,12,11,284,9,11,1,11,
	1,11,5,11,288,8,11,10,11,12,11,291,9,11,1,11,5,11,294,8,11,10,11,12,11,
	297,9,11,3,11,299,8,11,1,11,5,11,302,8,11,10,11,12,11,305,9,11,1,11,1,11,
	1,12,1,12,1,12,1,12,1,13,1,13,1,13,3,13,316,8,13,1,14,1,14,1,14,1,14,1,
	14,4,14,323,8,14,11,14,12,14,324,5,14,327,8,14,10,14,12,14,330,9,14,1,14,
	3,14,333,8,14,1,14,1,14,1,15,1,15,1,15,1,15,1,15,1,15,5,15,343,8,15,10,
	15,12,15,346,9,15,3,15,348,8,15,1,15,1,15,1,15,3,15,353,8,15,1,15,3,15,
	356,8,15,1,16,1,16,1,16,1,16,1,17,1,17,1,17,1,17,1,17,5,17,367,8,17,10,
	17,12,17,370,9,17,1,17,1,17,3,17,374,8,17,1,17,1,17,3,17,378,8,17,1,17,
	5,17,381,8,17,10,17,12,17,384,9,17,1,17,3,17,387,8,17,1,18,1,18,1,18,1,
	18,1,18,5,18,394,8,18,10,18,12,18,397,9,18,1,18,3,18,400,8,18,1,19,1,19,
	1,19,1,19,1,19,5,19,407,8,19,10,19,12,19,410,9,19,1,19,1,19,3,19,414,8,
	19,1,19,3,19,417,8,19,1,20,1,20,1,20,5,20,422,8,20,10,20,12,20,425,9,20,
	1,21,1,21,1,22,1,22,1,22,1,22,5,22,433,8,22,10,22,12,22,436,9,22,1,22,1,
	22,5,22,440,8,22,10,22,12,22,443,9,22,1,22,1,22,5,22,447,8,22,10,22,12,
	22,450,9,22,1,22,5,22,453,8,22,10,22,12,22,456,9,22,3,22,458,8,22,1,22,
	5,22,461,8,22,10,22,12,22,464,9,22,1,22,1,22,1,22,3,22,469,8,22,1,22,5,
	22,472,8,22,10,22,12,22,475,9,22,1,22,1,22,1,23,1,23,1,23,3,23,482,8,23,
	1,24,1,24,1,24,1,24,1,24,4,24,489,8,24,11,24,12,24,490,5,24,493,8,24,10,
	24,12,24,496,9,24,1,24,3,24,499,8,24,1,24,1,24,1,25,1,25,1,25,1,25,3,25,
	507,8,25,1,26,1,26,3,26,511,8,26,1,26,1,26,1,27,1,27,1,27,3,27,518,8,27,
	1,28,1,28,3,28,522,8,28,1,28,1,28,1,29,1,29,1,29,1,29,3,29,530,8,29,1,29,
	1,29,3,29,534,8,29,1,30,1,30,1,30,5,30,539,8,30,10,30,12,30,542,9,30,1,
	30,1,30,5,30,546,8,30,10,30,12,30,549,9,30,1,30,1,30,1,30,3,30,554,8,30,
	1,31,1,31,1,31,1,31,3,31,560,8,31,1,31,1,31,5,31,564,8,31,10,31,12,31,567,
	9,31,1,31,1,31,1,32,1,32,1,32,4,32,574,8,32,11,32,12,32,575,5,32,578,8,
	32,10,32,12,32,581,9,32,1,32,3,32,584,8,32,1,32,1,32,1,33,1,33,1,33,1,33,
	1,33,3,33,593,8,33,1,34,1,34,1,34,5,34,598,8,34,10,34,12,34,601,9,34,1,
	34,1,34,1,35,1,35,1,35,1,36,1,36,1,36,5,36,611,8,36,10,36,12,36,614,9,36,
	1,36,1,36,5,36,618,8,36,10,36,12,36,621,9,36,1,36,1,36,5,36,625,8,36,10,
	36,12,36,628,9,36,1,36,1,36,5,36,632,8,36,10,36,12,36,635,9,36,1,36,1,36,
	5,36,639,8,36,10,36,12,36,642,9,36,1,36,1,36,3,36,646,8,36,3,36,648,8,36,
	1,37,1,37,1,37,1,37,1,37,1,37,1,37,5,37,657,8,37,10,37,12,37,660,9,37,1,
	37,1,37,1,38,1,38,5,38,666,8,38,10,38,12,38,669,9,38,1,39,1,39,1,39,5,39,
	674,8,39,10,39,12,39,677,9,39,1,39,1,39,3,39,681,8,39,1,40,1,40,1,40,5,
	40,686,8,40,10,40,12,40,689,9,40,1,40,5,40,692,8,40,10,40,12,40,695,9,40,
	1,41,1,41,1,41,5,41,700,8,41,10,41,12,41,703,9,41,1,41,5,41,706,8,41,10,
	41,12,41,709,9,41,1,42,1,42,1,42,5,42,714,8,42,10,42,12,42,717,9,42,1,42,
	1,42,5,42,721,8,42,10,42,12,42,724,9,42,1,43,1,43,1,43,1,43,1,43,1,43,1,
	43,1,43,1,43,3,43,735,8,43,1,44,1,44,1,44,5,44,740,8,44,10,44,12,44,743,
	9,44,1,44,5,44,746,8,44,10,44,12,44,749,9,44,1,45,1,45,1,45,5,45,754,8,
	45,10,45,12,45,757,9,45,1,45,5,45,760,8,45,10,45,12,45,763,9,45,1,46,1,
	46,5,46,767,8,46,10,46,12,46,770,9,46,5,46,772,8,46,10,46,12,46,775,9,46,
	1,46,1,46,1,47,1,47,5,47,781,8,47,10,47,12,47,784,9,47,1,48,5,48,787,8,
	48,10,48,12,48,790,9,48,1,48,1,48,1,48,1,48,5,48,796,8,48,10,48,12,48,799,
	9,48,1,48,3,48,802,8,48,1,48,5,48,805,8,48,10,48,12,48,808,9,48,1,48,1,
	48,1,48,5,48,813,8,48,10,48,12,48,816,9,48,1,48,1,48,5,48,820,8,48,10,48,
	12,48,823,9,48,1,48,1,48,3,48,827,8,48,1,49,1,49,5,49,831,8,49,10,49,12,
	49,834,9,49,1,49,1,49,5,49,838,8,49,10,49,12,49,841,9,49,1,49,5,49,844,
	8,49,10,49,12,49,847,9,49,1,50,1,50,1,50,1,50,1,50,1,50,1,50,5,50,856,8,
	50,10,50,12,50,859,9,50,1,50,1,50,5,50,863,8,50,10,50,12,50,866,9,50,1,
	50,1,50,1,50,1,50,1,50,3,50,873,8,50,1,51,1,51,5,51,877,8,51,10,51,12,51,
	880,9,51,1,51,1,51,5,51,884,8,51,10,51,12,51,887,9,51,1,51,1,51,5,51,891,
	8,51,10,51,12,51,894,9,51,1,51,5,51,897,8,51,10,51,12,51,900,9,51,1,51,
	5,51,903,8,51,10,51,12,51,906,9,51,1,51,3,51,909,8,51,3,51,911,8,51,1,51,
	5,51,914,8,51,10,51,12,51,917,9,51,1,51,1,51,1,52,1,52,1,52,4,52,924,8,
	52,11,52,12,52,925,1,52,5,52,929,8,52,10,52,12,52,932,9,52,1,52,5,52,935,
	8,52,10,52,12,52,938,9,52,3,52,940,8,52,1,52,1,52,1,53,1,53,1,53,5,53,947,
	8,53,10,53,12,53,950,9,53,1,53,1,53,1,54,1,54,1,54,5,54,957,8,54,10,54,
	12,54,960,9,54,1,54,1,54,4,54,964,8,54,11,54,12,54,965,1,54,5,54,969,8,
	54,10,54,12,54,972,9,54,1,54,5,54,975,8,54,10,54,12,54,978,9,54,1,54,1,
	54,1,54,0,0,55,0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,
	42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84,86,88,
	90,92,94,96,98,100,102,104,106,108,0,12,1,0,55,56,1,0,20,21,1,0,26,27,2,
	0,3,3,28,29,1,0,43,44,1,0,45,47,1,0,42,44,2,0,57,57,60,60,1,0,48,50,2,0,
	10,10,57,57,2,0,53,53,55,55,2,0,3,3,6,6,1086,0,113,1,0,0,0,2,150,1,0,0,
	0,4,163,1,0,0,0,6,165,1,0,0,0,8,175,1,0,0,0,10,178,1,0,0,0,12,201,1,0,0,
	0,14,220,1,0,0,0,16,224,1,0,0,0,18,245,1,0,0,0,20,267,1,0,0,0,22,269,1,
	0,0,0,24,308,1,0,0,0,26,315,1,0,0,0,28,317,1,0,0,0,30,336,1,0,0,0,32,357,
	1,0,0,0,34,361,1,0,0,0,36,388,1,0,0,0,38,401,1,0,0,0,40,418,1,0,0,0,42,
	426,1,0,0,0,44,428,1,0,0,0,46,478,1,0,0,0,48,483,1,0,0,0,50,506,1,0,0,0,
	52,508,1,0,0,0,54,514,1,0,0,0,56,521,1,0,0,0,58,525,1,0,0,0,60,553,1,0,
	0,0,62,555,1,0,0,0,64,570,1,0,0,0,66,592,1,0,0,0,68,594,1,0,0,0,70,604,
	1,0,0,0,72,607,1,0,0,0,74,649,1,0,0,0,76,663,1,0,0,0,78,680,1,0,0,0,80,
	682,1,0,0,0,82,696,1,0,0,0,84,710,1,0,0,0,86,734,1,0,0,0,88,736,1,0,0,0,
	90,750,1,0,0,0,92,773,1,0,0,0,94,778,1,0,0,0,96,826,1,0,0,0,98,828,1,0,
	0,0,100,872,1,0,0,0,102,874,1,0,0,0,104,920,1,0,0,0,106,943,1,0,0,0,108,
	953,1,0,0,0,110,112,5,57,0,0,111,110,1,0,0,0,112,115,1,0,0,0,113,111,1,
	0,0,0,113,114,1,0,0,0,114,122,1,0,0,0,115,113,1,0,0,0,116,118,3,2,1,0,117,
	119,5,57,0,0,118,117,1,0,0,0,119,120,1,0,0,0,120,118,1,0,0,0,120,121,1,
	0,0,0,121,123,1,0,0,0,122,116,1,0,0,0,122,123,1,0,0,0,123,124,1,0,0,0,124,
	125,5,55,0,0,125,126,5,53,0,0,126,135,3,76,38,0,127,129,3,4,2,0,128,130,
	5,57,0,0,129,128,1,0,0,0,130,131,1,0,0,0,131,129,1,0,0,0,131,132,1,0,0,
	0,132,134,1,0,0,0,133,127,1,0,0,0,134,137,1,0,0,0,135,133,1,0,0,0,135,136,
	1,0,0,0,136,139,1,0,0,0,137,135,1,0,0,0,138,140,3,4,2,0,139,138,1,0,0,0,
	139,140,1,0,0,0,140,141,1,0,0,0,141,145,5,1,0,0,142,144,5,57,0,0,143,142,
	1,0,0,0,144,147,1,0,0,0,145,143,1,0,0,0,145,146,1,0,0,0,146,148,1,0,0,0,
	147,145,1,0,0,0,148,149,5,0,0,1,149,1,1,0,0,0,150,151,5,2,0,0,151,152,5,
	53,0,0,152,3,1,0,0,0,153,164,3,6,3,0,154,164,3,8,4,0,155,164,3,10,5,0,156,
	164,3,12,6,0,157,164,3,14,7,0,158,164,3,16,8,0,159,164,3,18,9,0,160,164,
	3,62,31,0,161,164,3,44,22,0,162,164,3,48,24,0,163,153,1,0,0,0,163,154,1,
	0,0,0,163,155,1,0,0,0,163,156,1,0,0,0,163,157,1,0,0,0,163,158,1,0,0,0,163,
	159,1,0,0,0,163,160,1,0,0,0,163,161,1,0,0,0,163,162,1,0,0,0,164,5,1,0,0,
	0,165,166,5,55,0,0,166,170,5,3,0,0,167,169,5,57,0,0,168,167,1,0,0,0,169,
	172,1,0,0,0,170,168,1,0,0,0,170,171,1,0,0,0,171,173,1,0,0,0,172,170,1,0,
	0,0,173,174,3,78,39,0,174,7,1,0,0,0,175,176,5,4,0,0,176,177,3,104,52,0,
	177,9,1,0,0,0,178,179,5,5,0,0,179,199,5,55,0,0,180,181,5,6,0,0,181,200,
	3,38,19,0,182,191,3,76,38,0,183,185,3,36,18,0,184,186,5,57,0,0,185,184,
	1,0,0,0,186,187,1,0,0,0,187,185,1,0,0,0,187,188,1,0,0,0,188,190,1,0,0,0,
	189,183,1,0,0,0,190,193,1,0,0,0,191,189,1,0,0,0,191,192,1,0,0,0,192,195,
	1,0,0,0,193,191,1,0,0,0,194,196,3,36,18,0,195,194,1,0,0,0,195,196,1,0,0,
	0,196,197,1,0,0,0,197,198,5,1,0,0,198,200,1,0,0,0,199,180,1,0,0,0,199,182,
	1,0,0,0,200,11,1,0,0,0,201,202,5,7,0,0,202,203,5,55,0,0,203,212,3,76,38,
	0,204,206,3,36,18,0,205,207,5,57,0,0,206,205,1,0,0,0,207,208,1,0,0,0,208,
	206,1,0,0,0,208,209,1,0,0,0,209,211,1,0,0,0,210,204,1,0,0,0,211,214,1,0,
	0,0,212,210,1,0,0,0,212,213,1,0,0,0,213,216,1,0,0,0,214,212,1,0,0,0,215,
	217,3,36,18,0,216,215,1,0,0,0,216,217,1,0,0,0,217,218,1,0,0,0,218,219,5,
	1,0,0,219,13,1,0,0,0,220,221,5,8,0,0,221,222,5,55,0,0,222,223,3,104,52,
	0,223,15,1,0,0,0,224,225,5,55,0,0,225,226,5,55,0,0,226,227,5,6,0,0,227,
	228,5,55,0,0,228,237,3,76,38,0,229,231,3,26,13,0,230,232,5,57,0,0,231,230,
	1,0,0,0,232,233,1,0,0,0,233,231,1,0,0,0,233,234,1,0,0,0,234,236,1,0,0,0,
	235,229,1,0,0,0,236,239,1,0,0,0,237,235,1,0,0,0,237,238,1,0,0,0,238,241,
	1,0,0,0,239,237,1,0,0,0,240,242,3,26,13,0,241,240,1,0,0,0,241,242,1,0,0,
	0,242,243,1,0,0,0,243,244,5,1,0,0,244,17,1,0,0,0,245,246,5,55,0,0,246,247,
	5,55,0,0,247,256,3,76,38,0,248,250,3,20,10,0,249,251,5,57,0,0,250,249,1,
	0,0,0,251,252,1,0,0,0,252,250,1,0,0,0,252,253,1,0,0,0,253,255,1,0,0,0,254,
	248,1,0,0,0,255,258,1,0,0,0,256,254,1,0,0,0,256,257,1,0,0,0,257,260,1,0,
	0,0,258,256,1,0,0,0,259,261,3,20,10,0,260,259,1,0,0,0,260,261,1,0,0,0,261,
	262,1,0,0,0,262,263,5,1,0,0,263,19,1,0,0,0,264,268,3,6,3,0,265,268,3,12,
	6,0,266,268,3,22,11,0,267,264,1,0,0,0,267,265,1,0,0,0,267,266,1,0,0,0,268,
	21,1,0,0,0,269,270,5,55,0,0,270,271,5,55,0,0,271,275,5,9,0,0,272,274,5,
	57,0,0,273,272,1,0,0,0,274,277,1,0,0,0,275,273,1,0,0,0,275,276,1,0,0,0,
	276,298,1,0,0,0,277,275,1,0,0,0,278,295,3,24,12,0,279,281,5,57,0,0,280,
	279,1,0,0,0,281,284,1,0,0,0,282,280,1,0,0,0,282,283,1,0,0,0,283,285,1,0,
	0,0,284,282,1,0,0,0,285,289,5,10,0,0,286,288,5,57,0,0,287,286,1,0,0,0,288,
	291,1,0,0,0,289,287,1,0,0,0,289,290,1,0,0,0,290,292,1,0,0,0,291,289,1,0,
	0,0,292,294,3,24,12,0,293,282,1,0,0,0,294,297,1,0,0,0,295,293,1,0,0,0,295,
	296,1,0,0,0,296,299,1,0,0,0,297,295,1,0,0,0,298,278,1,0,0,0,298,299,1,0,
	0,0,299,303,1,0,0,0,300,302,5,57,0,0,301,300,1,0,0,0,302,305,1,0,0,0,303,
	301,1,0,0,0,303,304,1,0,0,0,304,306,1,0,0,0,305,303,1,0,0,0,306,307,5,11,
	0,0,307,23,1,0,0,0,308,309,3,42,21,0,309,310,5,6,0,0,310,311,3,38,19,0,
	311,25,1,0,0,0,312,316,3,6,3,0,313,316,3,30,15,0,314,316,3,28,14,0,315,
	312,1,0,0,0,315,313,1,0,0,0,315,314,1,0,0,0,316,27,1,0,0,0,317,318,5,7,
	0,0,318,319,3,42,21,0,319,328,3,76,38,0,320,322,3,32,16,0,321,323,5,57,
	0,0,322,321,1,0,0,0,323,324,1,0,0,0,324,322,1,0,0,0,324,325,1,0,0,0,325,
	327,1,0,0,0,326,320,1,0,0,0,327,330,1,0,0,0,328,326,1,0,0,0,328,329,1,0,
	0,0,329,332,1,0,0,0,330,328,1,0,0,0,331,333,3,32,16,0,332,331,1,0,0,0,332,
	333,1,0,0,0,333,334,1,0,0,0,334,335,5,1,0,0,335,29,1,0,0,0,336,337,5,12,
	0,0,337,338,3,42,21,0,338,347,5,9,0,0,339,344,3,32,16,0,340,341,5,10,0,
	0,341,343,3,32,16,0,342,340,1,0,0,0,343,346,1,0,0,0,344,342,1,0,0,0,344,
	345,1,0,0,0,345,348,1,0,0,0,346,344,1,0,0,0,347,339,1,0,0,0,347,348,1,0,
	0,0,348,349,1,0,0,0,349,352,5,11,0,0,350,351,5,6,0,0,351,353,3,34,17,0,
	352,350,1,0,0,0,352,353,1,0,0,0,353,355,1,0,0,0,354,356,3,104,52,0,355,
	354,1,0,0,0,355,356,1,0,0,0,356,31,1,0,0,0,357,358,3,42,21,0,358,359,5,
	6,0,0,359,360,3,34,17,0,360,33,1,0,0,0,361,373,3,40,20,0,362,363,5,13,0,
	0,363,368,3,34,17,0,364,365,5,10,0,0,365,367,3,34,17,0,366,364,1,0,0,0,
	367,370,1,0,0,0,368,366,1,0,0,0,368,369,1,0,0,0,369,371,1,0,0,0,370,368,
	1,0,0,0,371,372,5,14,0,0,372,374,1,0,0,0,373,362,1,0,0,0,373,374,1,0,0,
	0,374,382,1,0,0,0,375,377,5,15,0,0,376,378,5,52,0,0,377,376,1,0,0,0,377,
	378,1,0,0,0,378,379,1,0,0,0,379,381,5,16,0,0,380,375,1,0,0,0,381,384,1,
	0,0,0,382,380,1,0,0,0,382,383,1,0,0,0,383,386,1,0,0,0,384,382,1,0,0,0,385,
	387,5,17,0,0,386,385,1,0,0,0,386,387,1,0,0,0,387,35,1,0,0,0,388,389,3,42,
	21,0,389,390,5,6,0,0,390,399,3,38,19,0,391,395,5,3,0,0,392,394,5,57,0,0,
	393,392,1,0,0,0,394,397,1,0,0,0,395,393,1,0,0,0,395,396,1,0,0,0,396,398,
	1,0,0,0,397,395,1,0,0,0,398,400,3,78,39,0,399,391,1,0,0,0,399,400,1,0,0,
	0,400,37,1,0,0,0,401,413,3,40,20,0,402,403,5,13,0,0,403,408,3,38,19,0,404,
	405,5,10,0,0,405,407,3,38,19,0,406,404,1,0,0,0,407,410,1,0,0,0,408,406,
	1,0,0,0,408,409,1,0,0,0,409,411,1,0,0,0,410,408,1,0,0,0,411,412,5,14,0,
	0,412,414,1,0,0,0,413,402,1,0,0,0,413,414,1,0,0,0,414,416,1,0,0,0,415,417,
	5,17,0,0,416,415,1,0,0,0,416,417,1,0,0,0,417,39,1,0,0,0,418,423,5,55,0,
	0,419,420,5,18,0,0,420,422,3,42,21,0,421,419,1,0,0,0,422,425,1,0,0,0,423,
	421,1,0,0,0,423,424,1,0,0,0,424,41,1,0,0,0,425,423,1,0,0,0,426,427,7,0,
	0,0,427,43,1,0,0,0,428,429,5,12,0,0,429,430,5,55,0,0,430,434,5,9,0,0,431,
	433,5,57,0,0,432,431,1,0,0,0,433,436,1,0,0,0,434,432,1,0,0,0,434,435,1,
	0,0,0,435,457,1,0,0,0,436,434,1,0,0,0,437,454,3,46,23,0,438,440,5,57,0,
	0,439,438,1,0,0,0,440,443,1,0,0,0,441,439,1,0,0,0,441,442,1,0,0,0,442,444,
	1,0,0,0,443,441,1,0,0,0,444,448,5,10,0,0,445,447,5,57,0,0,446,445,1,0,0,
	0,447,450,1,0,0,0,448,446,1,0,0,0,448,449,1,0,0,0,449,451,1,0,0,0,450,448,
	1,0,0,0,451,453,3,46,23,0,452,441,1,0,0,0,453,456,1,0,0,0,454,452,1,0,0,
	0,454,455,1,0,0,0,455,458,1,0,0,0,456,454,1,0,0,0,457,437,1,0,0,0,457,458,
	1,0,0,0,458,462,1,0,0,0,459,461,5,57,0,0,460,459,1,0,0,0,461,464,1,0,0,
	0,462,460,1,0,0,0,462,463,1,0,0,0,463,465,1,0,0,0,464,462,1,0,0,0,465,468,
	5,11,0,0,466,467,5,6,0,0,467,469,3,38,19,0,468,466,1,0,0,0,468,469,1,0,
	0,0,469,473,1,0,0,0,470,472,5,57,0,0,471,470,1,0,0,0,472,475,1,0,0,0,473,
	471,1,0,0,0,473,474,1,0,0,0,474,476,1,0,0,0,475,473,1,0,0,0,476,477,3,64,
	32,0,477,45,1,0,0,0,478,481,5,55,0,0,479,480,5,6,0,0,480,482,3,38,19,0,
	481,479,1,0,0,0,481,482,1,0,0,0,482,47,1,0,0,0,483,484,5,19,0,0,484,485,
	5,53,0,0,485,494,3,76,38,0,486,488,3,50,25,0,487,489,5,57,0,0,488,487,1,
	0,0,0,489,490,1,0,0,0,490,488,1,0,0,0,490,491,1,0,0,0,491,493,1,0,0,0,492,
	486,1,0,0,0,493,496,1,0,0,0,494,492,1,0,0,0,494,495,1,0,0,0,495,498,1,0,
	0,0,496,494,1,0,0,0,497,499,3,50,25,0,498,497,1,0,0,0,498,499,1,0,0,0,499,
	500,1,0,0,0,500,501,5,1,0,0,501,49,1,0,0,0,502,507,3,62,31,0,503,507,3,
	52,26,0,504,507,3,54,27,0,505,507,3,58,29,0,506,502,1,0,0,0,506,503,1,0,
	0,0,506,504,1,0,0,0,506,505,1,0,0,0,507,51,1,0,0,0,508,510,7,1,0,0,509,
	511,5,53,0,0,510,509,1,0,0,0,510,511,1,0,0,0,511,512,1,0,0,0,512,513,3,
	60,30,0,513,53,1,0,0,0,514,515,5,22,0,0,515,517,3,56,28,0,516,518,3,60,
	30,0,517,516,1,0,0,0,517,518,1,0,0,0,518,55,1,0,0,0,519,520,5,52,0,0,520,
	522,5,23,0,0,521,519,1,0,0,0,521,522,1,0,0,0,522,523,1,0,0,0,523,524,3,
	78,39,0,524,57,1,0,0,0,525,533,5,24,0,0,526,529,7,1,0,0,527,528,5,22,0,
	0,528,530,3,56,28,0,529,527,1,0,0,0,529,530,1,0,0,0,530,534,1,0,0,0,531,
	532,5,22,0,0,532,534,3,56,28,0,533,526,1,0,0,0,533,531,1,0,0,0,534,59,1,
	0,0,0,535,536,5,25,0,0,536,540,5,9,0,0,537,539,5,57,0,0,538,537,1,0,0,0,
	539,542,1,0,0,0,540,538,1,0,0,0,540,541,1,0,0,0,541,543,1,0,0,0,542,540,
	1,0,0,0,543,547,3,78,39,0,544,546,5,57,0,0,545,544,1,0,0,0,546,549,1,0,
	0,0,547,545,1,0,0,0,547,548,1,0,0,0,548,550,1,0,0,0,549,547,1,0,0,0,550,
	551,5,11,0,0,551,554,1,0,0,0,552,554,3,108,54,0,553,535,1,0,0,0,553,552,
	1,0,0,0,554,61,1,0,0,0,555,556,7,2,0,0,556,559,5,55,0,0,557,558,5,6,0,0,
	558,560,3,38,19,0,559,557,1,0,0,0,559,560,1,0,0,0,560,561,1,0,0,0,561,565,
	5,3,0,0,562,564,5,57,0,0,563,562,1,0,0,0,564,567,1,0,0,0,565,563,1,0,0,
	0,565,566,1,0,0,0,566,568,1,0,0,0,567,565,1,0,0,0,568,569,3,78,39,0,569,
	63,1,0,0,0,570,579,3,76,38,0,571,573,3,66,33,0,572,574,5,57,0,0,573,572,
	1,0,0,0,574,575,1,0,0,0,575,573,1,0,0,0,575,576,1,0,0,0,576,578,1,0,0,0,
	577,571,1,0,0,0,578,581,1,0,0,0,579,577,1,0,0,0,579,580,1,0,0,0,580,583,
	1,0,0,0,581,579,1,0,0,0,582,584,3,66,33,0,583,582,1,0,0,0,583,584,1,0,0,
	0,584,585,1,0,0,0,585,586,5,1,0,0,586,65,1,0,0,0,587,593,3,62,31,0,588,
	593,3,68,34,0,589,593,3,70,35,0,590,593,3,72,36,0,591,593,3,74,37,0,592,
	587,1,0,0,0,592,588,1,0,0,0,592,589,1,0,0,0,592,590,1,0,0,0,592,591,1,0,
	0,0,593,67,1,0,0,0,594,595,5,55,0,0,595,599,7,3,0,0,596,598,5,57,0,0,597,
	596,1,0,0,0,598,601,1,0,0,0,599,597,1,0,0,0,599,600,1,0,0,0,600,602,1,0,
	0,0,601,599,1,0,0,0,602,603,3,78,39,0,603,69,1,0,0,0,604,605,5,30,0,0,605,
	606,3,78,39,0,606,71,1,0,0,0,607,608,5,25,0,0,608,612,5,9,0,0,609,611,5,
	57,0,0,610,609,1,0,0,0,611,614,1,0,0,0,612,610,1,0,0,0,612,613,1,0,0,0,
	613,615,1,0,0,0,614,612,1,0,0,0,615,619,3,78,39,0,616,618,5,57,0,0,617,
	616,1,0,0,0,618,621,1,0,0,0,619,617,1,0,0,0,619,620,1,0,0,0,620,622,1,0,
	0,0,621,619,1,0,0,0,622,626,5,11,0,0,623,625,5,57,0,0,624,623,1,0,0,0,625,
	628,1,0,0,0,626,624,1,0,0,0,626,627,1,0,0,0,627,629,1,0,0,0,628,626,1,0,
	0,0,629,647,3,64,32,0,630,632,5,57,0,0,631,630,1,0,0,0,632,635,1,0,0,0,
	633,631,1,0,0,0,633,634,1,0,0,0,634,636,1,0,0,0,635,633,1,0,0,0,636,640,
	5,31,0,0,637,639,5,57,0,0,638,637,1,0,0,0,639,642,1,0,0,0,640,638,1,0,0,
	0,640,641,1,0,0,0,641,645,1,0,0,0,642,640,1,0,0,0,643,646,3,72,36,0,644,
	646,3,64,32,0,645,643,1,0,0,0,645,644,1,0,0,0,646,648,1,0,0,0,647,633,1,
	0,0,0,647,648,1,0,0,0,648,73,1,0,0,0,649,650,5,32,0,0,650,651,5,9,0,0,651,
	652,5,55,0,0,652,653,5,33,0,0,653,654,3,78,39,0,654,658,5,11,0,0,655,657,
	5,57,0,0,656,655,1,0,0,0,657,660,1,0,0,0,658,656,1,0,0,0,658,659,1,0,0,
	0,659,661,1,0,0,0,660,658,1,0,0,0,661,662,3,64,32,0,662,75,1,0,0,0,663,
	667,5,34,0,0,664,666,5,57,0,0,665,664,1,0,0,0,666,669,1,0,0,0,667,665,1,
	0,0,0,667,668,1,0,0,0,668,77,1,0,0,0,669,667,1,0,0,0,670,671,5,55,0,0,671,
	675,5,35,0,0,672,674,5,57,0,0,673,672,1,0,0,0,674,677,1,0,0,0,675,673,1,
	0,0,0,675,676,1,0,0,0,676,678,1,0,0,0,677,675,1,0,0,0,678,681,3,78,39,0,
	679,681,3,80,40,0,680,670,1,0,0,0,680,679,1,0,0,0,681,79,1,0,0,0,682,693,
	3,82,41,0,683,687,5,36,0,0,684,686,5,57,0,0,685,684,1,0,0,0,686,689,1,0,
	0,0,687,685,1,0,0,0,687,688,1,0,0,0,688,690,1,0,0,0,689,687,1,0,0,0,690,
	692,3,82,41,0,691,683,1,0,0,0,692,695,1,0,0,0,693,691,1,0,0,0,693,694,1,
	0,0,0,694,81,1,0,0,0,695,693,1,0,0,0,696,707,3,84,42,0,697,701,5,37,0,0,
	698,700,5,57,0,0,699,698,1,0,0,0,700,703,1,0,0,0,701,699,1,0,0,0,701,702,
	1,0,0,0,702,704,1,0,0,0,703,701,1,0,0,0,704,706,3,84,42,0,705,697,1,0,0,
	0,706,709,1,0,0,0,707,705,1,0,0,0,707,708,1,0,0,0,708,83,1,0,0,0,709,707,
	1,0,0,0,710,722,3,88,44,0,711,715,3,86,43,0,712,714,5,57,0,0,713,712,1,
	0,0,0,714,717,1,0,0,0,715,713,1,0,0,0,715,716,1,0,0,0,716,718,1,0,0,0,717,
	715,1,0,0,0,718,719,3,88,44,0,719,721,1,0,0,0,720,711,1,0,0,0,721,724,1,
	0,0,0,722,720,1,0,0,0,722,723,1,0,0,0,723,85,1,0,0,0,724,722,1,0,0,0,725,
	735,5,38,0,0,726,735,5,39,0,0,727,735,5,40,0,0,728,735,5,41,0,0,729,735,
	5,13,0,0,730,735,5,14,0,0,731,735,5,33,0,0,732,733,5,42,0,0,733,735,5,33,
	0,0,734,725,1,0,0,0,734,726,1,0,0,0,734,727,1,0,0,0,734,728,1,0,0,0,734,
	729,1,0,0,0,734,730,1,0,0,0,734,731,1,0,0,0,734,732,1,0,0,0,735,87,1,0,
	0,0,736,747,3,90,45,0,737,741,7,4,0,0,738,740,5,57,0,0,739,738,1,0,0,0,
	740,743,1,0,0,0,741,739,1,0,0,0,741,742,1,0,0,0,742,744,1,0,0,0,743,741,
	1,0,0,0,744,746,3,90,45,0,745,737,1,0,0,0,746,749,1,0,0,0,747,745,1,0,0,
	0,747,748,1,0,0,0,748,89,1,0,0,0,749,747,1,0,0,0,750,761,3,92,46,0,751,
	755,7,5,0,0,752,754,5,57,0,0,753,752,1,0,0,0,754,757,1,0,0,0,755,753,1,
	0,0,0,755,756,1,0,0,0,756,758,1,0,0,0,757,755,1,0,0,0,758,760,3,92,46,0,
	759,751,1,0,0,0,760,763,1,0,0,0,761,759,1,0,0,0,761,762,1,0,0,0,762,91,
	1,0,0,0,763,761,1,0,0,0,764,768,7,6,0,0,765,767,5,57,0,0,766,765,1,0,0,
	0,767,770,1,0,0,0,768,766,1,0,0,0,768,769,1,0,0,0,769,772,1,0,0,0,770,768,
	1,0,0,0,771,764,1,0,0,0,772,775,1,0,0,0,773,771,1,0,0,0,773,774,1,0,0,0,
	774,776,1,0,0,0,775,773,1,0,0,0,776,777,3,94,47,0,777,93,1,0,0,0,778,782,
	3,100,50,0,779,781,3,96,48,0,780,779,1,0,0,0,781,784,1,0,0,0,782,780,1,
	0,0,0,782,783,1,0,0,0,783,95,1,0,0,0,784,782,1,0,0,0,785,787,7,7,0,0,786,
	785,1,0,0,0,787,790,1,0,0,0,788,786,1,0,0,0,788,789,1,0,0,0,789,791,1,0,
	0,0,790,788,1,0,0,0,791,792,5,18,0,0,792,827,3,42,21,0,793,797,5,9,0,0,
	794,796,5,57,0,0,795,794,1,0,0,0,796,799,1,0,0,0,797,795,1,0,0,0,797,798,
	1,0,0,0,798,801,1,0,0,0,799,797,1,0,0,0,800,802,3,98,49,0,801,800,1,0,0,
	0,801,802,1,0,0,0,802,806,1,0,0,0,803,805,5,57,0,0,804,803,1,0,0,0,805,
	808,1,0,0,0,806,804,1,0,0,0,806,807,1,0,0,0,807,809,1,0,0,0,808,806,1,0,
	0,0,809,827,5,11,0,0,810,814,5,15,0,0,811,813,5,57,0,0,812,811,1,0,0,0,
	813,816,1,0,0,0,814,812,1,0,0,0,814,815,1,0,0,0,815,817,1,0,0,0,816,814,
	1,0,0,0,817,821,3,78,39,0,818,820,5,57,0,0,819,818,1,0,0,0,820,823,1,0,
	0,0,821,819,1,0,0,0,821,822,1,0,0,0,822,824,1,0,0,0,823,821,1,0,0,0,824,
	825,5,16,0,0,825,827,1,0,0,0,826,788,1,0,0,0,826,793,1,0,0,0,826,810,1,
	0,0,0,827,97,1,0,0,0,828,845,3,78,39,0,829,831,5,57,0,0,830,829,1,0,0,0,
	831,834,1,0,0,0,832,830,1,0,0,0,832,833,1,0,0,0,833,835,1,0,0,0,834,832,
	1,0,0,0,835,839,5,10,0,0,836,838,5,57,0,0,837,836,1,0,0,0,838,841,1,0,0,
	0,839,837,1,0,0,0,839,840,1,0,0,0,840,842,1,0,0,0,841,839,1,0,0,0,842,844,
	3,78,39,0,843,832,1,0,0,0,844,847,1,0,0,0,845,843,1,0,0,0,845,846,1,0,0,
	0,846,99,1,0,0,0,847,845,1,0,0,0,848,873,5,52,0,0,849,873,5,54,0,0,850,
	873,5,53,0,0,851,873,7,8,0,0,852,873,5,55,0,0,853,857,5,9,0,0,854,856,5,
	57,0,0,855,854,1,0,0,0,856,859,1,0,0,0,857,855,1,0,0,0,857,858,1,0,0,0,
	858,860,1,0,0,0,859,857,1,0,0,0,860,864,3,78,39,0,861,863,5,57,0,0,862,
	861,1,0,0,0,863,866,1,0,0,0,864,862,1,0,0,0,864,865,1,0,0,0,865,867,1,0,
	0,0,866,864,1,0,0,0,867,868,5,11,0,0,868,873,1,0,0,0,869,873,3,102,51,0,
	870,873,3,104,52,0,871,873,3,108,54,0,872,848,1,0,0,0,872,849,1,0,0,0,872,
	850,1,0,0,0,872,851,1,0,0,0,872,852,1,0,0,0,872,853,1,0,0,0,872,869,1,0,
	0,0,872,870,1,0,0,0,872,871,1,0,0,0,873,101,1,0,0,0,874,878,5,15,0,0,875,
	877,5,57,0,0,876,875,1,0,0,0,877,880,1,0,0,0,878,876,1,0,0,0,878,879,1,
	0,0,0,879,910,1,0,0,0,880,878,1,0,0,0,881,898,3,78,39,0,882,884,5,57,0,
	0,883,882,1,0,0,0,884,887,1,0,0,0,885,883,1,0,0,0,885,886,1,0,0,0,886,888,
	1,0,0,0,887,885,1,0,0,0,888,892,5,10,0,0,889,891,5,57,0,0,890,889,1,0,0,
	0,891,894,1,0,0,0,892,890,1,0,0,0,892,893,1,0,0,0,893,895,1,0,0,0,894,892,
	1,0,0,0,895,897,3,78,39,0,896,885,1,0,0,0,897,900,1,0,0,0,898,896,1,0,0,
	0,898,899,1,0,0,0,899,904,1,0,0,0,900,898,1,0,0,0,901,903,5,57,0,0,902,
	901,1,0,0,0,903,906,1,0,0,0,904,902,1,0,0,0,904,905,1,0,0,0,905,908,1,0,
	0,0,906,904,1,0,0,0,907,909,5,10,0,0,908,907,1,0,0,0,908,909,1,0,0,0,909,
	911,1,0,0,0,910,881,1,0,0,0,910,911,1,0,0,0,911,915,1,0,0,0,912,914,5,57,
	0,0,913,912,1,0,0,0,914,917,1,0,0,0,915,913,1,0,0,0,915,916,1,0,0,0,916,
	918,1,0,0,0,917,915,1,0,0,0,918,919,5,16,0,0,919,103,1,0,0,0,920,939,3,
	76,38,0,921,930,3,106,53,0,922,924,7,9,0,0,923,922,1,0,0,0,924,925,1,0,
	0,0,925,923,1,0,0,0,925,926,1,0,0,0,926,927,1,0,0,0,927,929,3,106,53,0,
	928,923,1,0,0,0,929,932,1,0,0,0,930,928,1,0,0,0,930,931,1,0,0,0,931,936,
	1,0,0,0,932,930,1,0,0,0,933,935,7,9,0,0,934,933,1,0,0,0,935,938,1,0,0,0,
	936,934,1,0,0,0,936,937,1,0,0,0,937,940,1,0,0,0,938,936,1,0,0,0,939,921,
	1,0,0,0,939,940,1,0,0,0,940,941,1,0,0,0,941,942,5,1,0,0,942,105,1,0,0,0,
	943,944,7,10,0,0,944,948,7,11,0,0,945,947,5,57,0,0,946,945,1,0,0,0,947,
	950,1,0,0,0,948,946,1,0,0,0,948,949,1,0,0,0,949,951,1,0,0,0,950,948,1,0,
	0,0,951,952,3,78,39,0,952,107,1,0,0,0,953,954,5,51,0,0,954,958,5,34,0,0,
	955,957,5,60,0,0,956,955,1,0,0,0,957,960,1,0,0,0,958,956,1,0,0,0,958,959,
	1,0,0,0,959,961,1,0,0,0,960,958,1,0,0,0,961,970,3,78,39,0,962,964,5,60,
	0,0,963,962,1,0,0,0,964,965,1,0,0,0,965,963,1,0,0,0,965,966,1,0,0,0,966,
	967,1,0,0,0,967,969,3,78,39,0,968,963,1,0,0,0,969,972,1,0,0,0,970,968,1,
	0,0,0,970,971,1,0,0,0,971,976,1,0,0,0,972,970,1,0,0,0,973,975,5,60,0,0,
	974,973,1,0,0,0,975,978,1,0,0,0,976,974,1,0,0,0,976,977,1,0,0,0,977,979,
	1,0,0,0,978,976,1,0,0,0,979,980,5,1,0,0,980,109,1,0,0,0,131,113,120,122,
	131,135,139,145,163,170,187,191,195,199,208,212,216,233,237,241,252,256,
	260,267,275,282,289,295,298,303,315,324,328,332,344,347,352,355,368,373,
	377,382,386,395,399,408,413,416,423,434,441,448,454,457,462,468,473,481,
	490,494,498,506,510,517,521,529,533,540,547,553,559,565,575,579,583,592,
	599,612,619,626,633,640,645,647,658,667,675,680,687,693,701,707,715,722,
	734,741,747,755,761,768,773,782,788,797,801,806,814,821,826,832,839,845,
	857,864,872,878,885,892,898,904,908,910,915,925,930,936,939,948,958,965,
	970,976];

	private static __ATN: ATN;
	public static get _ATN(): ATN {
		if (!EdictParser.__ATN) {
			EdictParser.__ATN = new ATNDeserializer().deserialize(EdictParser._serializedATN);
		}

		return EdictParser.__ATN;
	}


	static DecisionsToDFA = EdictParser._ATN.decisionToState.map( (ds: DecisionState, index: number) => new DFA(ds, index) );

}

export class DocumentContext extends ParserRuleContext {
	public _kind!: Token;
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public STRING(): TerminalNode {
		return this.getToken(EdictParser.STRING, 0);
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public EOF(): TerminalNode {
		return this.getToken(EdictParser.EOF, 0);
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	public languageDeclaration(): LanguageDeclarationContext {
		return this.getTypedRuleContext(LanguageDeclarationContext, 0) as LanguageDeclarationContext;
	}
	public authorityItem_list(): AuthorityItemContext[] {
		return this.getTypedRuleContexts(AuthorityItemContext) as AuthorityItemContext[];
	}
	public authorityItem(i: number): AuthorityItemContext {
		return this.getTypedRuleContext(AuthorityItemContext, i) as AuthorityItemContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_document;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitDocument) {
			return visitor.visitDocument(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class LanguageDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public STRING(): TerminalNode {
		return this.getToken(EdictParser.STRING, 0);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_languageDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitLanguageDeclaration) {
			return visitor.visitLanguageDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class AuthorityItemContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public property(): PropertyContext {
		return this.getTypedRuleContext(PropertyContext, 0) as PropertyContext;
	}
	public configDeclaration(): ConfigDeclarationContext {
		return this.getTypedRuleContext(ConfigDeclarationContext, 0) as ConfigDeclarationContext;
	}
	public inputDeclaration(): InputDeclarationContext {
		return this.getTypedRuleContext(InputDeclarationContext, 0) as InputDeclarationContext;
	}
	public dataStructDeclaration(): DataStructDeclarationContext {
		return this.getTypedRuleContext(DataStructDeclarationContext, 0) as DataStructDeclarationContext;
	}
	public approverDeclaration(): ApproverDeclarationContext {
		return this.getTypedRuleContext(ApproverDeclarationContext, 0) as ApproverDeclarationContext;
	}
	public extensionDeclaration(): ExtensionDeclarationContext {
		return this.getTypedRuleContext(ExtensionDeclarationContext, 0) as ExtensionDeclarationContext;
	}
	public pdpDeclaration(): PdpDeclarationContext {
		return this.getTypedRuleContext(PdpDeclarationContext, 0) as PdpDeclarationContext;
	}
	public binding(): BindingContext {
		return this.getTypedRuleContext(BindingContext, 0) as BindingContext;
	}
	public functionDeclaration(): FunctionDeclarationContext {
		return this.getTypedRuleContext(FunctionDeclarationContext, 0) as FunctionDeclarationContext;
	}
	public policyDeclaration(): PolicyDeclarationContext {
		return this.getTypedRuleContext(PolicyDeclarationContext, 0) as PolicyDeclarationContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_authorityItem;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitAuthorityItem) {
			return visitor.visitAuthorityItem(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PropertyContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_property;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitProperty) {
			return visitor.visitProperty(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ConfigDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public recordLiteral(): RecordLiteralContext {
		return this.getTypedRuleContext(RecordLiteralContext, 0) as RecordLiteralContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_configDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitConfigDeclaration) {
			return visitor.visitConfigDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class InputDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public typeReference(): TypeReferenceContext {
		return this.getTypedRuleContext(TypeReferenceContext, 0) as TypeReferenceContext;
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public inputField_list(): InputFieldContext[] {
		return this.getTypedRuleContexts(InputFieldContext) as InputFieldContext[];
	}
	public inputField(i: number): InputFieldContext {
		return this.getTypedRuleContext(InputFieldContext, i) as InputFieldContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_inputDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitInputDeclaration) {
			return visitor.visitInputDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class DataStructDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public inputField_list(): InputFieldContext[] {
		return this.getTypedRuleContexts(InputFieldContext) as InputFieldContext[];
	}
	public inputField(i: number): InputFieldContext {
		return this.getTypedRuleContext(InputFieldContext, i) as InputFieldContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_dataStructDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitDataStructDeclaration) {
			return visitor.visitDataStructDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ApproverDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public recordLiteral(): RecordLiteralContext {
		return this.getTypedRuleContext(RecordLiteralContext, 0) as RecordLiteralContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_approverDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitApproverDeclaration) {
			return visitor.visitApproverDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ExtensionDeclarationContext extends ParserRuleContext {
	public _kind!: Token;
	public _name!: Token;
	public _module_!: Token;
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public ID_list(): TerminalNode[] {
            return this.getTokens(EdictParser.ID);
	}
	public ID(i: number): TerminalNode {
		return this.getToken(EdictParser.ID, i);
	}
	public extensionItem_list(): ExtensionItemContext[] {
		return this.getTypedRuleContexts(ExtensionItemContext) as ExtensionItemContext[];
	}
	public extensionItem(i: number): ExtensionItemContext {
		return this.getTypedRuleContext(ExtensionItemContext, i) as ExtensionItemContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_extensionDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitExtensionDeclaration) {
			return visitor.visitExtensionDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PdpDeclarationContext extends ParserRuleContext {
	public _kind!: Token;
	public _name!: Token;
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public ID_list(): TerminalNode[] {
            return this.getTokens(EdictParser.ID);
	}
	public ID(i: number): TerminalNode {
		return this.getToken(EdictParser.ID, i);
	}
	public pdpItem_list(): PdpItemContext[] {
		return this.getTypedRuleContexts(PdpItemContext) as PdpItemContext[];
	}
	public pdpItem(i: number): PdpItemContext {
		return this.getTypedRuleContext(PdpItemContext, i) as PdpItemContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_pdpDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitPdpDeclaration) {
			return visitor.visitPdpDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PdpItemContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public property(): PropertyContext {
		return this.getTypedRuleContext(PropertyContext, 0) as PropertyContext;
	}
	public dataStructDeclaration(): DataStructDeclarationContext {
		return this.getTypedRuleContext(DataStructDeclarationContext, 0) as DataStructDeclarationContext;
	}
	public pdpMethod(): PdpMethodContext {
		return this.getTypedRuleContext(PdpMethodContext, 0) as PdpMethodContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_pdpItem;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitPdpItem) {
			return visitor.visitPdpItem(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PdpMethodContext extends ParserRuleContext {
	public _kind!: Token;
	public _name!: Token;
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID_list(): TerminalNode[] {
            return this.getTokens(EdictParser.ID);
	}
	public ID(i: number): TerminalNode {
		return this.getToken(EdictParser.ID, i);
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	public pdpParameter_list(): PdpParameterContext[] {
		return this.getTypedRuleContexts(PdpParameterContext) as PdpParameterContext[];
	}
	public pdpParameter(i: number): PdpParameterContext {
		return this.getTypedRuleContext(PdpParameterContext, i) as PdpParameterContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_pdpMethod;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitPdpMethod) {
			return visitor.visitPdpMethod(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PdpParameterContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public memberName(): MemberNameContext {
		return this.getTypedRuleContext(MemberNameContext, 0) as MemberNameContext;
	}
	public typeReference(): TypeReferenceContext {
		return this.getTypedRuleContext(TypeReferenceContext, 0) as TypeReferenceContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_pdpParameter;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitPdpParameter) {
			return visitor.visitPdpParameter(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ExtensionItemContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public property(): PropertyContext {
		return this.getTypedRuleContext(PropertyContext, 0) as PropertyContext;
	}
	public signatureDeclaration(): SignatureDeclarationContext {
		return this.getTypedRuleContext(SignatureDeclarationContext, 0) as SignatureDeclarationContext;
	}
	public structDeclaration(): StructDeclarationContext {
		return this.getTypedRuleContext(StructDeclarationContext, 0) as StructDeclarationContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_extensionItem;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitExtensionItem) {
			return visitor.visitExtensionItem(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class StructDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public memberName(): MemberNameContext {
		return this.getTypedRuleContext(MemberNameContext, 0) as MemberNameContext;
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public wireParameter_list(): WireParameterContext[] {
		return this.getTypedRuleContexts(WireParameterContext) as WireParameterContext[];
	}
	public wireParameter(i: number): WireParameterContext {
		return this.getTypedRuleContext(WireParameterContext, i) as WireParameterContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_structDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitStructDeclaration) {
			return visitor.visitStructDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class SignatureDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public memberName(): MemberNameContext {
		return this.getTypedRuleContext(MemberNameContext, 0) as MemberNameContext;
	}
	public wireParameter_list(): WireParameterContext[] {
		return this.getTypedRuleContexts(WireParameterContext) as WireParameterContext[];
	}
	public wireParameter(i: number): WireParameterContext {
		return this.getTypedRuleContext(WireParameterContext, i) as WireParameterContext;
	}
	public wireType(): WireTypeContext {
		return this.getTypedRuleContext(WireTypeContext, 0) as WireTypeContext;
	}
	public recordLiteral(): RecordLiteralContext {
		return this.getTypedRuleContext(RecordLiteralContext, 0) as RecordLiteralContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_signatureDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitSignatureDeclaration) {
			return visitor.visitSignatureDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class WireParameterContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public memberName(): MemberNameContext {
		return this.getTypedRuleContext(MemberNameContext, 0) as MemberNameContext;
	}
	public wireType(): WireTypeContext {
		return this.getTypedRuleContext(WireTypeContext, 0) as WireTypeContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_wireParameter;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitWireParameter) {
			return visitor.visitWireParameter(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class WireTypeContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public qualifiedName(): QualifiedNameContext {
		return this.getTypedRuleContext(QualifiedNameContext, 0) as QualifiedNameContext;
	}
	public wireType_list(): WireTypeContext[] {
		return this.getTypedRuleContexts(WireTypeContext) as WireTypeContext[];
	}
	public wireType(i: number): WireTypeContext {
		return this.getTypedRuleContext(WireTypeContext, i) as WireTypeContext;
	}
	public NUMBER_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NUMBER);
	}
	public NUMBER(i: number): TerminalNode {
		return this.getToken(EdictParser.NUMBER, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_wireType;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitWireType) {
			return visitor.visitWireType(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class InputFieldContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public memberName(): MemberNameContext {
		return this.getTypedRuleContext(MemberNameContext, 0) as MemberNameContext;
	}
	public typeReference(): TypeReferenceContext {
		return this.getTypedRuleContext(TypeReferenceContext, 0) as TypeReferenceContext;
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_inputField;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitInputField) {
			return visitor.visitInputField(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class TypeReferenceContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public qualifiedName(): QualifiedNameContext {
		return this.getTypedRuleContext(QualifiedNameContext, 0) as QualifiedNameContext;
	}
	public typeReference_list(): TypeReferenceContext[] {
		return this.getTypedRuleContexts(TypeReferenceContext) as TypeReferenceContext[];
	}
	public typeReference(i: number): TypeReferenceContext {
		return this.getTypedRuleContext(TypeReferenceContext, i) as TypeReferenceContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_typeReference;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitTypeReference) {
			return visitor.visitTypeReference(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class QualifiedNameContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public memberName_list(): MemberNameContext[] {
		return this.getTypedRuleContexts(MemberNameContext) as MemberNameContext[];
	}
	public memberName(i: number): MemberNameContext {
		return this.getTypedRuleContext(MemberNameContext, i) as MemberNameContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_qualifiedName;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitQualifiedName) {
			return visitor.visitQualifiedName(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class MemberNameContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public ESCAPED_ID(): TerminalNode {
		return this.getToken(EdictParser.ESCAPED_ID, 0);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_memberName;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitMemberName) {
			return visitor.visitMemberName(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class FunctionDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public block(): BlockContext {
		return this.getTypedRuleContext(BlockContext, 0) as BlockContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	public parameter_list(): ParameterContext[] {
		return this.getTypedRuleContexts(ParameterContext) as ParameterContext[];
	}
	public parameter(i: number): ParameterContext {
		return this.getTypedRuleContext(ParameterContext, i) as ParameterContext;
	}
	public typeReference(): TypeReferenceContext {
		return this.getTypedRuleContext(TypeReferenceContext, 0) as TypeReferenceContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_functionDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitFunctionDeclaration) {
			return visitor.visitFunctionDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ParameterContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public typeReference(): TypeReferenceContext {
		return this.getTypedRuleContext(TypeReferenceContext, 0) as TypeReferenceContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_parameter;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitParameter) {
			return visitor.visitParameter(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PolicyDeclarationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public STRING(): TerminalNode {
		return this.getToken(EdictParser.STRING, 0);
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public policyItem_list(): PolicyItemContext[] {
		return this.getTypedRuleContexts(PolicyItemContext) as PolicyItemContext[];
	}
	public policyItem(i: number): PolicyItemContext {
		return this.getTypedRuleContext(PolicyItemContext, i) as PolicyItemContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_policyDeclaration;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitPolicyDeclaration) {
			return visitor.visitPolicyDeclaration(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PolicyItemContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public binding(): BindingContext {
		return this.getTypedRuleContext(BindingContext, 0) as BindingContext;
	}
	public decisionRule(): DecisionRuleContext {
		return this.getTypedRuleContext(DecisionRuleContext, 0) as DecisionRuleContext;
	}
	public requirementRule(): RequirementRuleContext {
		return this.getTypedRuleContext(RequirementRuleContext, 0) as RequirementRuleContext;
	}
	public defaultRule(): DefaultRuleContext {
		return this.getTypedRuleContext(DefaultRuleContext, 0) as DefaultRuleContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_policyItem;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitPolicyItem) {
			return visitor.visitPolicyItem(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class DecisionRuleContext extends ParserRuleContext {
	public _effect!: Token;
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public condition(): ConditionContext {
		return this.getTypedRuleContext(ConditionContext, 0) as ConditionContext;
	}
	public STRING(): TerminalNode {
		return this.getToken(EdictParser.STRING, 0);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_decisionRule;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitDecisionRule) {
			return visitor.visitDecisionRule(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class RequirementRuleContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public requirement(): RequirementContext {
		return this.getTypedRuleContext(RequirementContext, 0) as RequirementContext;
	}
	public condition(): ConditionContext {
		return this.getTypedRuleContext(ConditionContext, 0) as ConditionContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_requirementRule;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitRequirementRule) {
			return visitor.visitRequirementRule(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class RequirementContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public NUMBER(): TerminalNode {
		return this.getToken(EdictParser.NUMBER, 0);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_requirement;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitRequirement) {
			return visitor.visitRequirement(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class DefaultRuleContext extends ParserRuleContext {
	public _effect!: Token;
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public requirement(): RequirementContext {
		return this.getTypedRuleContext(RequirementContext, 0) as RequirementContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_defaultRule;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitDefaultRule) {
			return visitor.visitDefaultRule(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ConditionContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	public whenExpression(): WhenExpressionContext {
		return this.getTypedRuleContext(WhenExpressionContext, 0) as WhenExpressionContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_condition;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitCondition) {
			return visitor.visitCondition(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class BindingContext extends ParserRuleContext {
	public _kind!: Token;
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public typeReference(): TypeReferenceContext {
		return this.getTypedRuleContext(TypeReferenceContext, 0) as TypeReferenceContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_binding;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitBinding) {
			return visitor.visitBinding(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class BlockContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public statement_list(): StatementContext[] {
		return this.getTypedRuleContexts(StatementContext) as StatementContext[];
	}
	public statement(i: number): StatementContext {
		return this.getTypedRuleContext(StatementContext, i) as StatementContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_block;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitBlock) {
			return visitor.visitBlock(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class StatementContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public binding(): BindingContext {
		return this.getTypedRuleContext(BindingContext, 0) as BindingContext;
	}
	public assignment(): AssignmentContext {
		return this.getTypedRuleContext(AssignmentContext, 0) as AssignmentContext;
	}
	public returnStatement(): ReturnStatementContext {
		return this.getTypedRuleContext(ReturnStatementContext, 0) as ReturnStatementContext;
	}
	public ifStatement(): IfStatementContext {
		return this.getTypedRuleContext(IfStatementContext, 0) as IfStatementContext;
	}
	public forStatement(): ForStatementContext {
		return this.getTypedRuleContext(ForStatementContext, 0) as ForStatementContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_statement;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitStatement) {
			return visitor.visitStatement(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class AssignmentContext extends ParserRuleContext {
	public _op!: Token;
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_assignment;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitAssignment) {
			return visitor.visitAssignment(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ReturnStatementContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_returnStatement;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitReturnStatement) {
			return visitor.visitReturnStatement(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class IfStatementContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public block_list(): BlockContext[] {
		return this.getTypedRuleContexts(BlockContext) as BlockContext[];
	}
	public block(i: number): BlockContext {
		return this.getTypedRuleContext(BlockContext, i) as BlockContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	public ifStatement(): IfStatementContext {
		return this.getTypedRuleContext(IfStatementContext, 0) as IfStatementContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_ifStatement;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitIfStatement) {
			return visitor.visitIfStatement(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ForStatementContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public block(): BlockContext {
		return this.getTypedRuleContext(BlockContext, 0) as BlockContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_forStatement;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitForStatement) {
			return visitor.visitForStatement(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ObjectOpenContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_objectOpen;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitObjectOpen) {
			return visitor.visitObjectOpen(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ExpressionContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_expression;
	}
	public override copyFrom(ctx: ExpressionContext): void {
		super.copyFrom(ctx);
	}
}
export class LambdaExpressionContext extends ExpressionContext {
	constructor(parser: EdictParser, ctx: ExpressionContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitLambdaExpression) {
			return visitor.visitLambdaExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class ValueExpressionContext extends ExpressionContext {
	constructor(parser: EdictParser, ctx: ExpressionContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public orExpression(): OrExpressionContext {
		return this.getTypedRuleContext(OrExpressionContext, 0) as OrExpressionContext;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitValueExpression) {
			return visitor.visitValueExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class OrExpressionContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public andExpression_list(): AndExpressionContext[] {
		return this.getTypedRuleContexts(AndExpressionContext) as AndExpressionContext[];
	}
	public andExpression(i: number): AndExpressionContext {
		return this.getTypedRuleContext(AndExpressionContext, i) as AndExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_orExpression;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitOrExpression) {
			return visitor.visitOrExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class AndExpressionContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public comparison_list(): ComparisonContext[] {
		return this.getTypedRuleContexts(ComparisonContext) as ComparisonContext[];
	}
	public comparison(i: number): ComparisonContext {
		return this.getTypedRuleContext(ComparisonContext, i) as ComparisonContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_andExpression;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitAndExpression) {
			return visitor.visitAndExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ComparisonContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public addition_list(): AdditionContext[] {
		return this.getTypedRuleContexts(AdditionContext) as AdditionContext[];
	}
	public addition(i: number): AdditionContext {
		return this.getTypedRuleContext(AdditionContext, i) as AdditionContext;
	}
	public comparisonOperator_list(): ComparisonOperatorContext[] {
		return this.getTypedRuleContexts(ComparisonOperatorContext) as ComparisonOperatorContext[];
	}
	public comparisonOperator(i: number): ComparisonOperatorContext {
		return this.getTypedRuleContext(ComparisonOperatorContext, i) as ComparisonOperatorContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_comparison;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitComparison) {
			return visitor.visitComparison(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ComparisonOperatorContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_comparisonOperator;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitComparisonOperator) {
			return visitor.visitComparisonOperator(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class AdditionContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public multiplication_list(): MultiplicationContext[] {
		return this.getTypedRuleContexts(MultiplicationContext) as MultiplicationContext[];
	}
	public multiplication(i: number): MultiplicationContext {
		return this.getTypedRuleContext(MultiplicationContext, i) as MultiplicationContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_addition;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitAddition) {
			return visitor.visitAddition(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class MultiplicationContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public unary_list(): UnaryContext[] {
		return this.getTypedRuleContexts(UnaryContext) as UnaryContext[];
	}
	public unary(i: number): UnaryContext {
		return this.getTypedRuleContext(UnaryContext, i) as UnaryContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_multiplication;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitMultiplication) {
			return visitor.visitMultiplication(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class UnaryContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public postfix(): PostfixContext {
		return this.getTypedRuleContext(PostfixContext, 0) as PostfixContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_unary;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitUnary) {
			return visitor.visitUnary(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PostfixContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public primary(): PrimaryContext {
		return this.getTypedRuleContext(PrimaryContext, 0) as PrimaryContext;
	}
	public suffix_list(): SuffixContext[] {
		return this.getTypedRuleContexts(SuffixContext) as SuffixContext[];
	}
	public suffix(i: number): SuffixContext {
		return this.getTypedRuleContext(SuffixContext, i) as SuffixContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_postfix;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitPostfix) {
			return visitor.visitPostfix(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class SuffixContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_suffix;
	}
	public override copyFrom(ctx: SuffixContext): void {
		super.copyFrom(ctx);
	}
}
export class CallSuffixContext extends SuffixContext {
	constructor(parser: EdictParser, ctx: SuffixContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	public argumentList(): ArgumentListContext {
		return this.getTypedRuleContext(ArgumentListContext, 0) as ArgumentListContext;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitCallSuffix) {
			return visitor.visitCallSuffix(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class MemberSuffixContext extends SuffixContext {
	constructor(parser: EdictParser, ctx: SuffixContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public memberName(): MemberNameContext {
		return this.getTypedRuleContext(MemberNameContext, 0) as MemberNameContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	public WHEN_NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.WHEN_NL);
	}
	public WHEN_NL(i: number): TerminalNode {
		return this.getToken(EdictParser.WHEN_NL, i);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitMemberSuffix) {
			return visitor.visitMemberSuffix(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class IndexSuffixContext extends SuffixContext {
	constructor(parser: EdictParser, ctx: SuffixContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitIndexSuffix) {
			return visitor.visitIndexSuffix(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ArgumentListContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public expression_list(): ExpressionContext[] {
		return this.getTypedRuleContexts(ExpressionContext) as ExpressionContext[];
	}
	public expression(i: number): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, i) as ExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_argumentList;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitArgumentList) {
			return visitor.visitArgumentList(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class PrimaryContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_primary;
	}
	public override copyFrom(ctx: PrimaryContext): void {
		super.copyFrom(ctx);
	}
}
export class ObjectExpressionContext extends PrimaryContext {
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public recordLiteral(): RecordLiteralContext {
		return this.getTypedRuleContext(RecordLiteralContext, 0) as RecordLiteralContext;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitObjectExpression) {
			return visitor.visitObjectExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class ParenthesizedExpressionContext extends PrimaryContext {
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitParenthesizedExpression) {
			return visitor.visitParenthesizedExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class BytesLiteralContext extends PrimaryContext {
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public BYTES(): TerminalNode {
		return this.getToken(EdictParser.BYTES, 0);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitBytesLiteral) {
			return visitor.visitBytesLiteral(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class ScalarLiteralContext extends PrimaryContext {
	public _value!: Token;
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitScalarLiteral) {
			return visitor.visitScalarLiteral(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class ListExpressionContext extends PrimaryContext {
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public listLiteral(): ListLiteralContext {
		return this.getTypedRuleContext(ListLiteralContext, 0) as ListLiteralContext;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitListExpression) {
			return visitor.visitListExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class TextLiteralContext extends PrimaryContext {
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public STRING(): TerminalNode {
		return this.getToken(EdictParser.STRING, 0);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitTextLiteral) {
			return visitor.visitTextLiteral(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class NameExpressionContext extends PrimaryContext {
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitNameExpression) {
			return visitor.visitNameExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class ConjunctionExpressionContext extends PrimaryContext {
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public whenExpression(): WhenExpressionContext {
		return this.getTypedRuleContext(WhenExpressionContext, 0) as WhenExpressionContext;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitConjunctionExpression) {
			return visitor.visitConjunctionExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
export class NumberLiteralContext extends PrimaryContext {
	constructor(parser: EdictParser, ctx: PrimaryContext) {
		super(parser, ctx.parentCtx, ctx.invokingState);
		super.copyFrom(ctx);
	}
	public NUMBER(): TerminalNode {
		return this.getToken(EdictParser.NUMBER, 0);
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitNumberLiteral) {
			return visitor.visitNumberLiteral(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class ListLiteralContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
	public expression_list(): ExpressionContext[] {
		return this.getTypedRuleContexts(ExpressionContext) as ExpressionContext[];
	}
	public expression(i: number): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, i) as ExpressionContext;
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_listLiteral;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitListLiteral) {
			return visitor.visitListLiteral(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class RecordLiteralContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public objectOpen(): ObjectOpenContext {
		return this.getTypedRuleContext(ObjectOpenContext, 0) as ObjectOpenContext;
	}
	public recordField_list(): RecordFieldContext[] {
		return this.getTypedRuleContexts(RecordFieldContext) as RecordFieldContext[];
	}
	public recordField(i: number): RecordFieldContext {
		return this.getTypedRuleContext(RecordFieldContext, i) as RecordFieldContext;
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_recordLiteral;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitRecordLiteral) {
			return visitor.visitRecordLiteral(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class RecordFieldContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public expression(): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, 0) as ExpressionContext;
	}
	public ID(): TerminalNode {
		return this.getToken(EdictParser.ID, 0);
	}
	public STRING(): TerminalNode {
		return this.getToken(EdictParser.STRING, 0);
	}
	public NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.NL);
	}
	public NL(i: number): TerminalNode {
		return this.getToken(EdictParser.NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_recordField;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitRecordField) {
			return visitor.visitRecordField(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}


export class WhenExpressionContext extends ParserRuleContext {
	constructor(parser?: EdictParser, parent?: ParserRuleContext, invokingState?: number) {
		super(parent, invokingState);
        this.parser = parser;
	}
	public expression_list(): ExpressionContext[] {
		return this.getTypedRuleContexts(ExpressionContext) as ExpressionContext[];
	}
	public expression(i: number): ExpressionContext {
		return this.getTypedRuleContext(ExpressionContext, i) as ExpressionContext;
	}
	public WHEN_NL_list(): TerminalNode[] {
            return this.getTokens(EdictParser.WHEN_NL);
	}
	public WHEN_NL(i: number): TerminalNode {
		return this.getToken(EdictParser.WHEN_NL, i);
	}
    public get ruleIndex(): number {
        return EdictParser.RULE_whenExpression;
	}
	// @Override
	public accept<Result>(visitor: EdictVisitor<Result>): Result {
		if (visitor.visitWhenExpression) {
			return visitor.visitWhenExpression(this);
		} else {
			return visitor.visitChildren(this);
		}
	}
}
