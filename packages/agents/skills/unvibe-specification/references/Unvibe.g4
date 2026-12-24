grammar Unvibe;

// Unvibe candidate: one semantic declaration category.
// All expressions denote descriptors; formation checks point, domain,
// universe and truth-domain requirements. Refinement declarations bind checked descriptors.
program : topLevel* EOF ;
topLevel : importDecl | metadata? moduleDecl ;
metadata : 'describe' STRING ;
importDecl : 'import' (STRING | wildcard) ;
moduleDecl : 'module' IDENT moduleMember* 'end' 'module' ;
moduleMember : metadata? typeDecl | metadata? refinementDecl | requiresBlock | providesBlock ;
// Contextual clause names are checked by the AST projection so existing
// descriptor names and record labels keep their meaning.
refinementDecl : IDENT IDENT (refinementAbstract refinementConcrete refinementGluing | refinementClaim (refinementConcrete refinementGluing?)?) refinementBound* 'end' IDENT ;
refinementAbstract : IDENT IDENT qualifiedSymbol IDENT qualifiedSymbol 'end' IDENT ;
refinementClaim : IDENT IDENT qualifiedSymbol (qualifiedSymbol qualifiedSymbol)? 'end' IDENT ;
refinementConcrete : IDENT STRING ;
refinementGluing : IDENT qualifiedSymbol ;
refinementBound : IDENT qualifiedSymbol ;
requiresBlock : 'requires' (qualifiedSymbol | wildcard)+ 'end' 'requires' ;
providesBlock : 'provides' IDENT+ 'end' 'provides' ;
qualifiedSymbol : IDENT '.' IDENT ;
wildcard : IDENT '.' '*' ;
// Optional inclusion annotation; point additionally requires a canonical point.
// The annotation excludes top-level comparison to delimit the assignment.
typeDecl : 'type' IDENT parameters? (':' 'point'? valueExpression)? '=' expression 'end' 'type' ;
parameters : '(' (parameter (',' parameter)*)? ')' ;
parameter : IDENT ':' valueExpression ;

// Let binding's RHS is a value expression; bare "in" ends the binding,
// rather than being parsed as a membership predicate. Parentheses, match
// and conditional expression bodies can contain full expressions.
expression : letExpression | ifExpression | iffExpression ;
letExpression : 'let' name '=' letValue 'in' expression ;
letValue : valueExpression | 'if' expression 'then' letValue 'else' letValue ;
ifExpression : 'if' expression 'then' expression 'else' expression ;
iffExpression : implication ('iff' implication)? ;
implication : disjunction ('implies' (letExpression | ifExpression | implication))? ;
disjunction : conjunction ('or' conjunction)* ;
conjunction : negation ('and' negation)* ;
negation : 'not' negation | comparison ;
comparison : valueExpression (comparisonOperator valueExpression)? ;
comparisonOperator : '=' | '!=' | '<' | '<=' | '>' | '>='
                   | 'in' | 'not' 'in' | 'belongs' 'to' | 'not' 'belongs' 'to' ;
valueExpression : collectionExpression ;
collectionExpression : additive (('union' | 'intersection' | 'difference') additive)* ;
additive : multiplicative (('+' | '-' | '++') multiplicative)* ;
multiplicative : unary ('*' unary)* ;
unary : '-' unary | postfix ;
postfix : primary postfixSuffix* ;
postfixSuffix : '(' (argument (',' argument)*)? ')' | '.' fieldName | '[' expression ']' ;
argument : binderBody | expression ;
binderBody : (IDENT | '(' IDENT (',' IDENT)+ ')') '=>' expression ;
primary : name | STRING | INTEGER | 'true' | 'false' | 'null' | 'unit'
        | '(' expression ')' | productBlock | recordBlock | sumBlock | recursiveType
        | setLiteral | listLiteral | mapBlock | collectBlock
        | matchBlock | forallBlock | existsBlock ;
// All expressions are descriptors. Product is always an open domain;
// record constructs an exact structural point, never a field-shape domain.
// Field entries are comma-delimited, in a single canonical notation.
productBlock : 'product' (field (',' field)*)? 'end' 'product' ;
recordBlock : 'record' (field (',' field)*)? 'end' 'record' ;
field : fieldName ':' expression ;
// Former declaration keywords are ordinary identifiers in v8.
fieldName : name | STRING | 'unit' ;
name : IDENT ;
sumBlock : 'sum' field (',' field)* 'end' 'sum' ;
recursiveType : 'recursive' IDENT '.' valueExpression ;
setLiteral : 'set' '[' (expression (',' expression)*)? ']' ;
listLiteral : '[' (expression (',' expression)*)? ']' ;
mapBlock : 'map' (mapEntry (',' mapEntry)*)? 'end' 'map' ;
mapEntry : expression '->' expression ;
collectBlock : 'collect' ('set' | 'list') generators ('where' expression)? 'yield' expression 'end' 'collect'
             | 'collect' 'map' generators ('where' expression)? 'yield' expression '->' expression 'end' 'collect' ;
generators : generator (',' generator)* ;
generator : IDENT 'in' valueExpression | pattern 'matches' valueExpression ;
pattern : (IDENT | STRING) ('(' IDENT ')')? ;
matchBlock : 'match' valueExpression matchCase+ 'end' 'match' ;
matchCase : 'case' pattern 'then' expression 'end' 'case' ;
forallBlock : 'forall' binders 'where' expression 'end' 'forall' ;
existsBlock : 'exists' binders 'where' expression 'end' 'exists' ;
binders : binder (',' binder)* ;
binder : IDENT (':' valueExpression | 'in' valueExpression) ;

IDENT : [a-zA-Z_] [a-zA-Z_0-9\u2080-\u2089]* ;
INTEGER : '0' | [1-9] [0-9]* ;
STRING : '"' ( '\\' (["\\/bfnrt] | 'u' HEX HEX HEX HEX) | ~["\\\u0000-\u001F] )* '"' ;
fragment HEX : [0-9a-fA-F] ;
LINE_COMMENT : '//' ~[\r\n]* -> channel(HIDDEN) ;
BLOCK_COMMENT : '/*' .*? '*/' -> channel(HIDDEN) ;
WS : [ \t\r\n]+ -> channel(HIDDEN) ;
