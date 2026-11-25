// @ts-nocheck
// Generated from Edict.g4 by ANTLR 4.13.2

import {ParseTreeVisitor} from 'antlr4';


import { DocumentContext } from "./EdictParser.ts";
import { LanguageDeclarationContext } from "./EdictParser.ts";
import { AuthorityItemContext } from "./EdictParser.ts";
import { PropertyContext } from "./EdictParser.ts";
import { ConfigDeclarationContext } from "./EdictParser.ts";
import { InputDeclarationContext } from "./EdictParser.ts";
import { DataStructDeclarationContext } from "./EdictParser.ts";
import { ApproverDeclarationContext } from "./EdictParser.ts";
import { ExtensionDeclarationContext } from "./EdictParser.ts";
import { PdpDeclarationContext } from "./EdictParser.ts";
import { PdpItemContext } from "./EdictParser.ts";
import { PdpMethodContext } from "./EdictParser.ts";
import { PdpParameterContext } from "./EdictParser.ts";
import { ExtensionItemContext } from "./EdictParser.ts";
import { StructDeclarationContext } from "./EdictParser.ts";
import { SignatureDeclarationContext } from "./EdictParser.ts";
import { WireParameterContext } from "./EdictParser.ts";
import { WireTypeContext } from "./EdictParser.ts";
import { InputFieldContext } from "./EdictParser.ts";
import { TypeReferenceContext } from "./EdictParser.ts";
import { QualifiedNameContext } from "./EdictParser.ts";
import { MemberNameContext } from "./EdictParser.ts";
import { FunctionDeclarationContext } from "./EdictParser.ts";
import { ParameterContext } from "./EdictParser.ts";
import { PolicyDeclarationContext } from "./EdictParser.ts";
import { PolicyItemContext } from "./EdictParser.ts";
import { DecisionRuleContext } from "./EdictParser.ts";
import { RequirementRuleContext } from "./EdictParser.ts";
import { RequirementContext } from "./EdictParser.ts";
import { DefaultRuleContext } from "./EdictParser.ts";
import { ConditionContext } from "./EdictParser.ts";
import { BindingContext } from "./EdictParser.ts";
import { BlockContext } from "./EdictParser.ts";
import { StatementContext } from "./EdictParser.ts";
import { AssignmentContext } from "./EdictParser.ts";
import { ReturnStatementContext } from "./EdictParser.ts";
import { IfStatementContext } from "./EdictParser.ts";
import { ForStatementContext } from "./EdictParser.ts";
import { ObjectOpenContext } from "./EdictParser.ts";
import { LambdaExpressionContext } from "./EdictParser.ts";
import { ValueExpressionContext } from "./EdictParser.ts";
import { OrExpressionContext } from "./EdictParser.ts";
import { AndExpressionContext } from "./EdictParser.ts";
import { ComparisonContext } from "./EdictParser.ts";
import { ComparisonOperatorContext } from "./EdictParser.ts";
import { AdditionContext } from "./EdictParser.ts";
import { MultiplicationContext } from "./EdictParser.ts";
import { UnaryContext } from "./EdictParser.ts";
import { PostfixContext } from "./EdictParser.ts";
import { MemberSuffixContext } from "./EdictParser.ts";
import { CallSuffixContext } from "./EdictParser.ts";
import { IndexSuffixContext } from "./EdictParser.ts";
import { ArgumentListContext } from "./EdictParser.ts";
import { NumberLiteralContext } from "./EdictParser.ts";
import { BytesLiteralContext } from "./EdictParser.ts";
import { TextLiteralContext } from "./EdictParser.ts";
import { ScalarLiteralContext } from "./EdictParser.ts";
import { NameExpressionContext } from "./EdictParser.ts";
import { ParenthesizedExpressionContext } from "./EdictParser.ts";
import { ListExpressionContext } from "./EdictParser.ts";
import { ObjectExpressionContext } from "./EdictParser.ts";
import { ConjunctionExpressionContext } from "./EdictParser.ts";
import { ListLiteralContext } from "./EdictParser.ts";
import { RecordLiteralContext } from "./EdictParser.ts";
import { RecordFieldContext } from "./EdictParser.ts";
import { WhenExpressionContext } from "./EdictParser.ts";


/**
 * This interface defines a complete generic visitor for a parse tree produced
 * by `EdictParser`.
 *
 * @param <Result> The return type of the visit operation. Use `void` for
 * operations with no return type.
 */
export default class EdictVisitor<Result> extends ParseTreeVisitor<Result> {
	/**
	 * Visit a parse tree produced by `EdictParser.document`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitDocument?: (ctx: DocumentContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.languageDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitLanguageDeclaration?: (ctx: LanguageDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.authorityItem`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitAuthorityItem?: (ctx: AuthorityItemContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.property`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitProperty?: (ctx: PropertyContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.configDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitConfigDeclaration?: (ctx: ConfigDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.inputDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitInputDeclaration?: (ctx: InputDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.dataStructDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitDataStructDeclaration?: (ctx: DataStructDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.approverDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitApproverDeclaration?: (ctx: ApproverDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.extensionDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitExtensionDeclaration?: (ctx: ExtensionDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.pdpDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitPdpDeclaration?: (ctx: PdpDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.pdpItem`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitPdpItem?: (ctx: PdpItemContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.pdpMethod`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitPdpMethod?: (ctx: PdpMethodContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.pdpParameter`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitPdpParameter?: (ctx: PdpParameterContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.extensionItem`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitExtensionItem?: (ctx: ExtensionItemContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.structDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitStructDeclaration?: (ctx: StructDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.signatureDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitSignatureDeclaration?: (ctx: SignatureDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.wireParameter`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitWireParameter?: (ctx: WireParameterContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.wireType`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitWireType?: (ctx: WireTypeContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.inputField`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitInputField?: (ctx: InputFieldContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.typeReference`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitTypeReference?: (ctx: TypeReferenceContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.qualifiedName`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitQualifiedName?: (ctx: QualifiedNameContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.memberName`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitMemberName?: (ctx: MemberNameContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.functionDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitFunctionDeclaration?: (ctx: FunctionDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.parameter`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitParameter?: (ctx: ParameterContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.policyDeclaration`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitPolicyDeclaration?: (ctx: PolicyDeclarationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.policyItem`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitPolicyItem?: (ctx: PolicyItemContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.decisionRule`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitDecisionRule?: (ctx: DecisionRuleContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.requirementRule`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitRequirementRule?: (ctx: RequirementRuleContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.requirement`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitRequirement?: (ctx: RequirementContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.defaultRule`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitDefaultRule?: (ctx: DefaultRuleContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.condition`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitCondition?: (ctx: ConditionContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.binding`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitBinding?: (ctx: BindingContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.block`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitBlock?: (ctx: BlockContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.statement`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitStatement?: (ctx: StatementContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.assignment`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitAssignment?: (ctx: AssignmentContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.returnStatement`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitReturnStatement?: (ctx: ReturnStatementContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.ifStatement`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitIfStatement?: (ctx: IfStatementContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.forStatement`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitForStatement?: (ctx: ForStatementContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.objectOpen`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitObjectOpen?: (ctx: ObjectOpenContext) => Result;
	/**
	 * Visit a parse tree produced by the `lambdaExpression`
	 * labeled alternative in `EdictParser.expression`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitLambdaExpression?: (ctx: LambdaExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by the `valueExpression`
	 * labeled alternative in `EdictParser.expression`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitValueExpression?: (ctx: ValueExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.orExpression`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitOrExpression?: (ctx: OrExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.andExpression`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitAndExpression?: (ctx: AndExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.comparison`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitComparison?: (ctx: ComparisonContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.comparisonOperator`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitComparisonOperator?: (ctx: ComparisonOperatorContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.addition`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitAddition?: (ctx: AdditionContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.multiplication`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitMultiplication?: (ctx: MultiplicationContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.unary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitUnary?: (ctx: UnaryContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.postfix`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitPostfix?: (ctx: PostfixContext) => Result;
	/**
	 * Visit a parse tree produced by the `memberSuffix`
	 * labeled alternative in `EdictParser.suffix`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitMemberSuffix?: (ctx: MemberSuffixContext) => Result;
	/**
	 * Visit a parse tree produced by the `callSuffix`
	 * labeled alternative in `EdictParser.suffix`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitCallSuffix?: (ctx: CallSuffixContext) => Result;
	/**
	 * Visit a parse tree produced by the `indexSuffix`
	 * labeled alternative in `EdictParser.suffix`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitIndexSuffix?: (ctx: IndexSuffixContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.argumentList`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitArgumentList?: (ctx: ArgumentListContext) => Result;
	/**
	 * Visit a parse tree produced by the `numberLiteral`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitNumberLiteral?: (ctx: NumberLiteralContext) => Result;
	/**
	 * Visit a parse tree produced by the `bytesLiteral`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitBytesLiteral?: (ctx: BytesLiteralContext) => Result;
	/**
	 * Visit a parse tree produced by the `textLiteral`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitTextLiteral?: (ctx: TextLiteralContext) => Result;
	/**
	 * Visit a parse tree produced by the `scalarLiteral`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitScalarLiteral?: (ctx: ScalarLiteralContext) => Result;
	/**
	 * Visit a parse tree produced by the `nameExpression`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitNameExpression?: (ctx: NameExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by the `parenthesizedExpression`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitParenthesizedExpression?: (ctx: ParenthesizedExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by the `listExpression`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitListExpression?: (ctx: ListExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by the `objectExpression`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitObjectExpression?: (ctx: ObjectExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by the `conjunctionExpression`
	 * labeled alternative in `EdictParser.primary`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitConjunctionExpression?: (ctx: ConjunctionExpressionContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.listLiteral`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitListLiteral?: (ctx: ListLiteralContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.recordLiteral`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitRecordLiteral?: (ctx: RecordLiteralContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.recordField`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitRecordField?: (ctx: RecordFieldContext) => Result;
	/**
	 * Visit a parse tree produced by `EdictParser.whenExpression`.
	 * @param ctx the parse tree
	 * @return the visitor result
	 */
	visitWhenExpression?: (ctx: WhenExpressionContext) => Result;
}

