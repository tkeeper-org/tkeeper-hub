import { vendor } from './bridge.mjs';

export const {
  CharStream,
  CommonTokenStream,
  Token,
  ATN,
  ATNDeserializer,
  DFA,
  ParserATNSimulator,
  LexerATNSimulator,
  PredictionContextCache,
  PredictionMode,
  Parser,
  Lexer,
  RuleContext,
  ParserRuleContext,
  RecognitionException,
  NoViableAltException,
  FailedPredicateException,
  ErrorListener,
  BailErrorStrategy,
  ParseTreeVisitor,
  TerminalNode,
  RuleNode,
  Interval,
  IntervalSet
} = vendor.antlr4;

export default vendor.antlr4.default;
