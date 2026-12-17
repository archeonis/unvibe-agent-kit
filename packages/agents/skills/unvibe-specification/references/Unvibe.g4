grammar Unvibe;

program: (importDecl | metadata? (moduleDecl | externalModule))* EOF;
importDecl: IMPORT (STRING | wildcardReference);
wildcardReference: name DOT STAR;
declaration: metadata? (typeDecl | operation | typestate | session | role | composition | refinement | constraint | predicateDecl);
metadata: DESCRIPTION STRING;

name: IDENT | STRING;
reference: name (DOT name)*;
typeDecl: TYPE name (LPAREN parameter (COMMA parameter)* RPAREN)? typeExpr (WHERE predicate)? satisfiesClause* END TYPE;
parameter: IDENT COLON typeExpr;
typeExpr: typeAtom (DOT PICK LPAREN names RPAREN)?;
typeAtom: NEVER | UNIT | BOOL | INT | STRING_TYPE | LITERAL signedScalar
  | REF reference | reference (LPAREN terms RPAREN)?
  | PRODUCT field* END PRODUCT
  | SUM field+ END SUM
  | INTERSECT typeExpr (COMMA typeExpr)+ END INTERSECT
  | RELATION typeExpr WHERE predicate END RELATION
  | LIST LBRACK typeExpr (COMMA lengthBounds)? RBRACK
  | SET LBRACK typeExpr (COMMA sizeBounds)? RBRACK
  | MAP LBRACK typeExpr COMMA typeExpr (COMMA sizeBounds)? RBRACK
  | RECORD LBRACK typeExpr COMMA typeExpr (COMMA sizeBounds)? RBRACK
  | RESULT LBRACK typeExpr COMMA typeExpr RBRACK
  | LPAREN typeExpr RPAREN;
field: name COLON typeExpr;
names: name (COMMA name)*;
terms: term (COMMA term)*;
lengthBounds: MIN_LENGTH EQ UINT (COMMA MAX_LENGTH EQ UINT)? | MAX_LENGTH EQ UINT;
sizeBounds: MIN_SIZE EQ UINT (COMMA MAX_SIZE EQ UINT)? | MAX_SIZE EQ UINT;

operation: OPERATION name context? (INPUT COLON typeExpr)? (NEXT COLON typeExpr)? (OUTPUT COLON typeExpr)? equation? satisfiesClause* END OPERATION;
context: CONTEXT (STATE COLON typeExpr)? field* (REQUIRES namedRef* END REQUIRES)? END CONTEXT;
namedRef: name COLON reference;
equation: EQUATION predicate END EQUATION;
typestate: TYPESTATE name STATES COLON typeExpr INITIAL COLON typeExpr (TERMINAL COLON typeExpr)? OPERATIONS namedRef* END OPERATIONS (INVARIANT predicate END INVARIANT)? satisfiesClause* END TYPESTATE;

session: SESSION name PARTICIPANTS names globalSteps satisfiesClause* END SESSION;
globalSteps: globalStep+;
globalStep: SEND name ARROW name COLON reference
  | SEQ globalSteps END SEQ
  | BRANCH name globalCase+ END BRANCH
  | LOOP name globalSteps END LOOP
  | CONTINUE | DONE;
globalCase: CASE name globalSteps END CASE;
role: ROLE name (localSteps | CONJUGATE reference | PROJECT reference FOR name) satisfiesClause* END ROLE;
localSteps: localStep+;
localStep: (SEND | RECV) name COLON reference
  | SEQ localSteps END SEQ
  | SELECT localCase+ END SELECT
  | OFFER localCase+ END OFFER
  | LOOP localSteps END LOOP
  | CONTINUE | DONE;
localCase: CASE name localSteps END CASE;
composition: COMPOSITION name SESSION COLON reference PARTICIPANTS namedRef+ END PARTICIPANTS satisfiesClause* END COMPOSITION;
refinement: REFINEMENT name ABSTRACT COLON reference CONCRETE COLON reference gluing inputGluing? actions? satisfiesClause* END REFINEMENT;
gluing: ABSTRACTION term END ABSTRACTION | GLUING predicate END GLUING;
inputGluing: INPUTS predicate END INPUTS;
actions: ACTIONS (name COLON (name | SILENT))* END ACTIONS;
moduleDecl: MODULE name moduleMember* END MODULE;
moduleMember: declaration | moduleRequires | moduleProvides | satisfiesClause;
moduleRequires: REQUIRES (name DOT name | wildcardReference)+ END REQUIRES;
moduleProvides: PROVIDES name+ END PROVIDES;
externalModule: EXTERNAL MODULE name moduleMember* ADAPTER COLON STRING END EXTERNAL MODULE;
constraint: CONSTRAINT name VARIABLES field* END VARIABLES equation END CONSTRAINT;
predicateDecl: PREDICATE name LPAREN (parameter (COMMA parameter)*)? RPAREN predicate satisfiesClause* END PREDICATE;
satisfiesClause: SATISFIES reference;
predicateCall: reference LPAREN terms? RPAREN;
predicate: disjunction (IMPLIES predicate)?;
disjunction: conjunction (OR conjunction)*;
conjunction: negation (AND negation)*;
negation: NOT negation | predicateAtom;
predicateAtom: TRUE | FALSE | LPAREN predicate RPAREN | quantifier | matchExpr | requiresCall | predicateCall
  | term (comparison term | IN term | NOT IN term | IS name | BELONGS TO typeExpr)
  | (DISTINCT | EMPTY | NONEMPTY) LPAREN term RPAREN
  | STARTS_WITH LPAREN term COMMA term RPAREN
  | MATCHES LPAREN term COMMA STRING RPAREN
  | REACHABLE reference FROM term TO term
  | (DEADLOCK_FREE | PROGRESS | TERMINATES) reference;
comparison: EQ | NEQ | LT | LTE | GT | GTE;
quantifier: FORALL binder predicate END FORALL | EXISTS binder predicate END EXISTS;
binder: IDENT (COLON typeExpr | IN term);
matchExpr: MATCH projection matchCase+ (ELSE predicate END ELSE)? END MATCH;
matchCase: CASE typeExpr AS IDENT (TO typeExpr)? predicate END CASE;
requiresCall: CONTEXT DOT REQUIRES DOT name LPAREN binding (COMMA binding)* RPAREN;
binding: (CONTEXT | INPUT | NEXT | OUTPUT) COLON bindingValue;
bindingValue: term | LBRACE (name COLON bindingValue (COMMA name COLON bindingValue)*)? RBRACE;
term: additive;
additive: multiplicative ((PLUS | MINUS) multiplicative)*;
multiplicative: unary (STAR unary)*;
unary: MINUS unary | termAtom;
termAtom: scalar | UNIT | projection | LPAREN term RPAREN
  | (SIZE | LENGTH) LPAREN term RPAREN
  | CONCAT LPAREN term COMMA term RPAREN
  | TRANSITIVE_CLOSURE LPAREN term RPAREN
  | BEHAVIOR_GRAPH LPAREN reference RPAREN
  | MAP IDENT IN term YIELD term END MAP
  | FILTER IDENT IN term WHERE predicate END FILTER
  | CONST encodedValue;
projection: (IDENT | SELF | CONTEXT | INPUT | NEXT | OUTPUT | ABSTRACT | CONCRETE) (DOT (name | STATE | REQUIRES | INPUT | OUTPUT | NEXT | CONTEXT) | LBRACK UINT RBRACK)*;
encodedValue: signedScalar | UNIT | PRODUCT LBRACE (STRING COLON encodedValue (COMMA STRING COLON encodedValue)*)? RBRACE
  | (LIST | SET) LBRACK values? RBRACK
  | RECORD LBRACE (STRING COLON encodedValue (COMMA STRING COLON encodedValue)*)? RBRACE
  | MAP LBRACE (encodedValue ARROW encodedValue (COMMA encodedValue ARROW encodedValue)*)? RBRACE;
values: encodedValue (COMMA encodedValue)*;
scalar: STRING | UINT | TRUE | FALSE | NULL;
signedScalar: scalar | MINUS UINT;
integer: MINUS? UINT;

DESCRIPTION: 'description';
PREDICATE: 'predicate';
TRANSITIVE_CLOSURE: 'transitive_closure';
BEHAVIOR_GRAPH: 'behavior_graph';
FILTER: 'filter';
SELF: 'self'; NULL: 'null'; FROM: 'from';

IMPORT: 'import'; TYPE: 'type'; WHERE: 'where'; END: 'end'; OPERATION: 'operation'; CONTEXT: 'context'; STATE: 'state'; REQUIRES: 'requires'; EQUATION: 'equation'; TYPESTATE: 'typestate'; STATES: 'states'; INITIAL: 'initial'; TERMINAL: 'terminal'; OPERATIONS: 'operations'; INVARIANT: 'invariant'; SESSION: 'session'; PARTICIPANTS: 'participants'; SEND: 'send'; SEQ: 'seq'; BRANCH: 'branch'; LOOP: 'loop'; CONTINUE: 'continue'; DONE: 'done'; CASE: 'case'; ROLE: 'role'; RECV: 'recv'; SELECT: 'select'; OFFER: 'offer'; CONJUGATE: 'conjugate'; PROJECT: 'project'; FOR: 'for'; AS: 'as'; COMPOSITION: 'composition'; REFINEMENT: 'refinement'; ABSTRACT: 'abstract'; CONCRETE: 'concrete'; ABSTRACTION: 'abstraction'; GLUING: 'gluing'; INPUTS: 'inputs'; ACTIONS: 'actions'; SILENT: 'silent'; ADAPTER: 'adapter'; MODULE: 'module'; PROVIDES: 'provides'; EXTERNAL: 'external'; CONSTRAINT: 'constraint'; SATISFIES: 'satisfies'; VARIABLES: 'variables'; IMPLIES: 'implies'; OR: 'or'; AND: 'and'; NOT: 'not'; TRUE: 'true'; FALSE: 'false'; IN: 'in'; IS: 'is'; BELONGS: 'belongs'; TO: 'to'; DISTINCT: 'distinct'; EMPTY: 'empty'; NONEMPTY: 'nonempty'; STARTS_WITH: 'starts_with'; MATCHES: 'matches'; REACHABLE: 'reachable'; DEADLOCK_FREE: 'deadlock_free'; PROGRESS: 'progress'; TERMINATES: 'terminates'; FORALL: 'forall'; EXISTS: 'exists'; MATCH: 'match'; ELSE: 'else'; INPUT: 'input'; NEXT: 'next'; OUTPUT: 'output'; SIZE: 'size'; LENGTH: 'length'; CONCAT: 'concat'; YIELD: 'yield'; CONST: 'const'; PICK: 'pick'; NEVER: 'never'; UNIT: 'unit'; BOOL: 'bool'; INT: 'int'; STRING_TYPE: 'string'; LITERAL: 'literal'; REF: 'ref'; PRODUCT: 'product'; SUM: 'sum'; INTERSECT: 'intersect'; RELATION: 'relation'; LIST: 'list'; SET: 'set'; MAP: 'map'; RECORD: 'record'; RESULT: 'result'; MIN_LENGTH: 'minLength'; MAX_LENGTH: 'maxLength'; MIN_SIZE: 'minSize'; MAX_SIZE: 'maxSize'; ARROW: '->'; NEQ: '!='; LTE: '<='; GTE: '>='; DOT: '.'; COMMA: ','; COLON: ':'; EQ: '='; LT: '<'; GT: '>'; PLUS: '+'; MINUS: '-'; STAR: '*'; LPAREN: '('; RPAREN: ')'; LBRACK: '['; RBRACK: ']'; LBRACE: '{'; RBRACE: '}';
STRING: '"' ('\\' . | ~["\\\r\n])* '"';
UINT: '0' | [1-9] [0-9]*;
IDENT: [A-Za-z_] [A-Za-z0-9_]*;
HASH_COMMENT: '#' ~[\r\n]* -> channel(HIDDEN);
BLOCK_COMMENT: '(*' .*? '*)' -> channel(HIDDEN);
WS: [ \t\r\n]+ -> skip;
