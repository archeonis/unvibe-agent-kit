grammar Unvibe;

// Unvibe 7: keyword-delimited syntax. This grammar recognizes surface
// expressions; the elaborator assigns Type / Term / Predicate sorts.
program : topLevel* EOF ;
topLevel : importDecl | metadata? moduleDecl ;
metadata : ('describe' | 'description') STRING ;
importDecl : 'import' (STRING | wildcard) ;
moduleDecl : 'module' IDENT moduleMember* 'end' 'module' ;
moduleMember : metadata? declaration | requiresBlock | providesBlock ;
requiresBlock : 'requires' (qualifiedSymbol | wildcard)+ 'end' 'requires' ;
providesBlock : 'provides' IDENT+ 'end' 'provides' ;
qualifiedSymbol : IDENT '.' IDENT ;
wildcard : IDENT '.' '*' ;
declaration : typeDecl | termDecl | predicateDecl | refinementDecl ;
typeDecl : 'type' IDENT parameters? '=' expression 'end' 'type' ;
termDecl : 'term' IDENT parameters? ':' valueExpression '=' expression 'end' 'term' ;
// Separate the result annotation at the declaration =: the expression
// is a type/term expression, not a top-level logical comparison.
predicateDecl : 'predicate' IDENT parameters? '=' expression 'end' 'predicate' ;
refinementDecl : 'refinement' IDENT parameters?
    'abstract' ':' valueExpression 'concrete' ':' valueExpression
    ('gluing' expression 'end' 'gluing'
    | 'abstraction' expression 'end' 'abstraction')
    'end' 'refinement' ;
parameters : '(' (parameter (',' parameter)*)? ')' ;
parameter : IDENT ':' valueExpression ;

// Let binding's RHS is a value expression; bare "in" ends the binding,
// rather than being parsed as a membership predicate. Parentheses, match
// and conditional expression bodies can contain full expressions.
expression : letExpression | ifExpression | iffExpression ;
letExpression : 'let' valueName '=' letValue 'in' expression ;
letValue : valueExpression | 'if' expression 'then' letValue 'else' letValue ;
ifExpression : 'if' expression 'then' expression 'else' expression ;
iffExpression : implication ('iff' implication)* ;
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
primary : valueName | STRING | INTEGER | 'true' | 'false' | 'null' | 'unit'
        | '(' expression ')' | productBlock | sumBlock | recursiveType
        | setLiteral | listLiteral | mapBlock | collectBlock
        | matchBlock | forallBlock | existsBlock ;
productBlock : ('exact' | 'open')? 'product' (field (','? field)*)? 'end' 'product' ;
field : fieldName ':' expression ;
// Some contextual keyword labels already occur in ordinary data models.
fieldName : valueName | STRING | 'gluing' | 'refinement' | 'unit' ;
valueName : IDENT | 'abstract' | 'concrete' ;
sumBlock : 'sum' field (','? field)* 'end' 'sum' ;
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
