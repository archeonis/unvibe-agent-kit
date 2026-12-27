namespace UnvibeScalar

set_option autoImplicit false

inductive Truth where
  | no | unknown | yes
  deriving DecidableEq, Repr

def Truth.neg : Truth → Truth
  | .no => .yes
  | .yes => .no
  | .unknown => .unknown

def Truth.and : Truth → Truth → Truth
  | .no, _ | _, .no => .no
  | .yes, .yes => .yes
  | _, _ => .unknown

def Truth.or : Truth → Truth → Truth
  | .yes, _ | _, .yes => .yes
  | .no, .no => .no
  | _, _ => .unknown

def Truth.implies (p q : Truth) : Truth := p.neg.or q
def Truth.iff (p q : Truth) : Truth := (p.implies q).and (q.implies p)

inductive ScalarSort where
  | int | bool | string | unit | null | code
  deriving DecidableEq, Repr

inductive Code where
  | primitive (sort : ScalarSort)
  | int (value : Int)
  | bool (value : Bool)
  | string (codeUnits : List Nat)
  | unit | null | empty
  | intInterval (lower upper : Option Int)
  | «universe» (level : Nat)
  | quote (inner : Code)
  deriving DecidableEq, Repr

def Code.level : Code → Nat
  | .universe level => level+1
  | .quote inner => inner.level+1
  | _ => 0

inductive Atom where
  | int (value : Int)
  | bool (value : Bool)
  | string (codeUnits : List Nat)
  | unit | null
  | code (descriptor : Code)
  deriving DecidableEq, Repr

def Atom.sort : Atom → ScalarSort
  | .int _ => .int
  | .bool _ => .bool
  | .string _ => .string
  | .unit => .unit
  | .null => .null
  | .code _ => .code

inductive Descriptor where
  | exact (value : Atom)
  | primitive (sort : ScalarSort)
  | empty
  | intInterval (lower upper : Option Int)
  | «universe» (level : Nat)
  deriving DecidableEq, Repr

inductive Unary where
  | negate | not
  deriving DecidableEq, Repr

inductive Binary where
  | add | sub | mul | concat
  | eq | ne | lt | le | gt | ge | member | notMember
  | and | or | implies | iff
  deriving DecidableEq, Repr

def Unary.fromToken : String → Option Unary
  | "-" => some .negate
  | "not" => some .not
  | _ => none

def Binary.fromToken : String → Option Binary
  | "+" => some .add
  | "-" => some .sub
  | "*" => some .mul
  | "++" => some .concat
  | "=" => some .eq
  | "!=" => some .ne
  | "<" => some .lt
  | "<=" => some .le
  | ">" => some .gt
  | ">=" => some .ge
  | "belongs to" => some .member
  | "not belongs to" => some .notMember
  | "and" => some .and
  | "or" => some .or
  | "implies" => some .implies
  | "iff" => some .iff
  | _ => none

inductive Expr where
  | literal (value : Atom)
  | bound (slot : Nat)
  | primitive (sort : ScalarSort)
  | empty
  | «universe» (level : Nat)
  | quote (descriptor : Expr)
  | el (code : Expr)
  | requireUniverse (level : Nat) (argument body : Expr)
  | unary (op : Unary) (arg : Expr)
  | binary (op : Binary) (left right : Expr)
  | ite (condition yes no : Expr)
  | lookup (items : List Atom) (index : Expr)
  | checkedLet (pointOnly : Bool) (initializer substitutedBody : Expr)
  | checkedAnnotation (pointOnly : Bool) (domain body : Expr)
  | intInterval (lower upper : Expr)
  | intRay (fromLower : Bool) (bound : Expr)
  deriving Repr

inductive Shape where
  | point (sort : ScalarSort)
  | domain (sort : ScalarSort)
  | truth
  | «universe» (level : Nat)
  | code (shape : Shape)
  deriving DecidableEq, Repr

private def truthShape : Shape → Bool
  | .point .unit | .domain .unit | .truth => true
  | _ => false

private def pointShape : Shape → Bool
  | .point _ | .code _ => true
  | _ => false

private def branchShape (a b : Shape) : Option Shape :=
  if a = b then some a
  else if truthShape a && truthShape b then some .truth
  else none

private def primitiveShape : ScalarSort → Shape
  | .unit => .point .unit
  | .null => .point .null
  | sort => .domain sort

private def primitiveValue : ScalarSort → Descriptor
  | .unit => .exact .unit
  | .null => .exact .null
  | sort => .primitive sort

private def codeShape : Code → Shape
  | .primitive s => primitiveShape s
  | .int _ => .point .int
  | .bool _ => .point .bool
  | .string _ => .point .string
  | .unit => .point .unit
  | .null => .point .null
  | .empty => .truth
  | .intInterval _ _ => .domain .int
  | .universe n => .universe n
  | .quote c => .code (codeShape c)

private def shapeLevel : Shape → Nat
  | .universe n => n+1
  | .code s => shapeLevel s+1
  | _ => 0

def form : Expr → Option Shape
  | .literal (.code c) => some (.code (codeShape c))
  | .literal v => some (.point v.sort)
  | .bound _ => none
  | .primitive s => some (primitiveShape s)
  | .empty => some .truth
  | .universe level => some (.universe level)
  | .quote descriptor => (form descriptor).map Shape.code
  | .el code => do
    match ← form code with
    | .code shape => return shape
    | _ => none
  | .requireUniverse level argument body => do
    match ← form argument with
    | .code shape => if shapeLevel shape ≤ level then form body else none
    | _ => none
  | .unary op e => do
    let shape ← form e
    match op with
    | .negate => if shape = .point .int then some (.point .int) else none
    | .not => if truthShape shape then some .truth else none
  | .binary op l r => do
    let a ← form l
    let b ← form r
    match op with
    | .add | .sub | .mul =>
      if a = .point .int && b = .point .int then some (.point .int) else none
    | .concat =>
      if a = .point .string && b = .point .string then some (.point .string) else none
    | .lt | .le | .gt | .ge =>
      if a = .point .int && b = .point .int then some .truth else none
    | .eq | .ne => some .truth
    | .member | .notMember => if pointShape a then some .truth else none
    | .and | .or | .implies | .iff => if truthShape a && truthShape b then some .truth else none
  | .ite c a b => do
    let shape ← form c
    if truthShape shape then branchShape (← form a) (← form b) else none
  | .lookup items key => do
    let first ← items.head?
    let keyShape ← form key
    if keyShape = .point .int && items.all (fun value => decide (value.sort = first.sort)) then
      some (.point first.sort)
    else none
  | .checkedLet pointOnly initializer body => do
    let shape ← form initializer
    if pointOnly && !pointShape shape then none else form body
  | .checkedAnnotation pointOnly domain body => do
    let _ ← form domain
    let shape ← form body
    if pointOnly && !pointShape shape then none else some shape
  | .intInterval lower upper => do
    let a ← form lower
    let b ← form upper
    if a == .point .int && b == .point .int then some (.domain .int) else none
  | .intRay _ bound => do
    let shape ← form bound
    if shape == .point .int then some (.domain .int) else none

private def truthOf : Option Descriptor → Truth
  | some (.exact .unit) | some (.primitive .unit) => .yes
  | some .empty => .no
  | _ => .unknown

private def truthValue : Truth → Option Descriptor
  | .no => some .empty
  | .yes => some (.exact .unit)
  | .unknown => none

private def decideTruth (p : Bool) : Option Descriptor :=
  truthValue (if p then .yes else .no)

private def admits (atom : Atom) : Descriptor → Bool
  | .exact same => decide (atom = same)
  | .primitive sort => decide (atom.sort = sort)
  | .empty => false
  | .intInterval lower upper =>
    match atom with
    | .int value => lower.all (· ≤ value) && upper.all (value ≤ ·)
    | _ => false
  | .universe level =>
    match atom with
    | .code code => decide (code.level ≤ level)
    | _ => false

private def descriptorCode : Descriptor → Code
  | .exact (.int value) => .int value
  | .exact (.bool value) => .bool value
  | .exact (.string value) => .string value
  | .exact .unit => .unit
  | .exact .null => .null
  | .exact (.code value) => .quote value
  | .primitive s => .primitive s
  | .empty => .empty
  | .intInterval lower upper => .intInterval lower upper
  | .universe n => .universe n

private def codeDescriptor : Code → Descriptor
  | .int value => .exact (.int value)
  | .bool value => .exact (.bool value)
  | .string value => .exact (.string value)
  | .unit => .exact .unit
  | .null => .exact .null
  | .quote c => .exact (.code c)
  | .primitive s => primitiveValue s
  | .empty => .empty
  | .intInterval lower upper => .intInterval lower upper
  | .universe n => .universe n

private def quoteValue (value : Option Descriptor) : Option Descriptor :=
  value.map (fun v => .exact (.code (descriptorCode v)))

private def elValue : Option Descriptor → Option Descriptor
  | some (.exact (.code value)) => some (codeDescriptor value)
  | _ => none

private def universeArgument (level : Nat) (argument result : Option Descriptor) : Option Descriptor :=
  match argument with
  | some (.exact (.code code)) => if code.level ≤ level then result else none
  | _ => none

private def unaryValue (op : Unary) (arg : Option Descriptor) : Option Descriptor :=
  match op, arg with
  | .not, value => truthValue (truthOf value).neg
  | .negate, some (.exact (.int value)) => some (.exact (.int (-value)))
  | _, _ => none

private def binaryValue (op : Binary) (left right : Option Descriptor) : Option Descriptor :=
  match op, left, right with
  | .and, a, b => truthValue ((truthOf a).and (truthOf b))
  | .or, a, b => truthValue ((truthOf a).or (truthOf b))
  | .implies, a, b => truthValue ((truthOf a).implies (truthOf b))
  | .iff, a, b => truthValue ((truthOf a).iff (truthOf b))
  | .add, some (.exact (.int a)), some (.exact (.int b)) => some (.exact (.int (a+b)))
  | .sub, some (.exact (.int a)), some (.exact (.int b)) => some (.exact (.int (a-b)))
  | .mul, some (.exact (.int a)), some (.exact (.int b)) => some (.exact (.int (a*b)))
  | .concat, some (.exact (.string a)), some (.exact (.string b)) => some (.exact (.string (a++b)))
  | .eq, some a, some b => decideTruth (a = b)
  | .ne, some a, some b => decideTruth (a ≠ b)
  | .lt, some (.exact (.int a)), some (.exact (.int b)) => decideTruth (a < b)
  | .le, some (.exact (.int a)), some (.exact (.int b)) => decideTruth (a ≤ b)
  | .gt, some (.exact (.int a)), some (.exact (.int b)) => decideTruth (b < a)
  | .ge, some (.exact (.int a)), some (.exact (.int b)) => decideTruth (b ≤ a)
  | .member, some (.exact a), some b => decideTruth (admits a b)
  | .notMember, some (.exact a), some b => decideTruth (!(admits a b))
  | _, _, _ => none

private def lookupValue (items : List Atom) (key : Option Descriptor) : Option Descriptor :=
  match key with
  | some (.exact (.int index)) =>
    if index < 0 then none else (items[index.toNat]?).map Descriptor.exact
  | _ => none

private def intervalValue : Option Descriptor → Option Descriptor → Option Descriptor
  | some (.exact (.int lower)), some (.exact (.int upper)) => some (.intInterval (some lower) (some upper))
  | _, _ => none

private def rayValue (fromLower : Bool) : Option Descriptor → Option Descriptor
  | some (.exact (.int bound)) =>
    some (if fromLower then .intInterval (some bound) none else .intInterval none (some bound))
  | _ => none

def eval : Expr → Option Descriptor
  | .literal v => some (.exact v)
  | .bound _ => none
  | .primitive s => some (primitiveValue s)
  | .empty => some .empty
  | .universe n => some (.universe n)
  | .quote e => quoteValue (eval e)
  | .el e => elValue (eval e)
  | .requireUniverse n a b => universeArgument n (eval a) (eval b)
  | .unary op e => unaryValue op (eval e)
  | .binary op a b => binaryValue op (eval a) (eval b)
  | .ite c a b =>
    match truthOf (eval c) with
    | .yes => eval a
    | .no => eval b
    | .unknown => none
  | .lookup items key => lookupValue items (eval key)
  | .checkedLet _ initializer body =>
    match eval initializer with
    | some _ => eval body
    | none => none
  | .checkedAnnotation _ _ body => eval body
  | .intInterval lower upper => intervalValue (eval lower) (eval upper)
  | .intRay fromLower bound => rayValue fromLower (eval bound)

inductive Denotes : Expr → Option Descriptor → Prop where
  | literal (v : Atom) : Denotes (.literal v) (some (.exact v))
  | unbound (slot : Nat) : Denotes (.bound slot) none
  | primitive (s : ScalarSort) : Denotes (.primitive s) (some (primitiveValue s))
  | empty : Denotes .empty (some .empty)
  | «universe» (n : Nat) : Denotes (.universe n) (some (.universe n))
  | quote {e : Expr} {v : Option Descriptor} :
      Denotes e v → Denotes (.quote e) (quoteValue v)
  | el {e : Expr} {v : Option Descriptor} :
      Denotes e v → Denotes (.el e) (elValue v)
  | requireUniverse {level : Nat} {argument body : Expr} {a b : Option Descriptor} :
      Denotes argument a → Denotes body b → Denotes (.requireUniverse level argument body) (universeArgument level a b)
  | unary {op : Unary} {arg : Expr} {value : Option Descriptor} :
      Denotes arg value → Denotes (.unary op arg) (unaryValue op value)
  | binary {op : Binary} {l r : Expr} {a b : Option Descriptor} :
      Denotes l a → Denotes r b → Denotes (.binary op l r) (binaryValue op a b)
  | iteYes {c a b : Expr} {condition value : Option Descriptor} :
      Denotes c condition → truthOf condition = .yes → Denotes a value → Denotes (.ite c a b) value
  | iteNo {c a b : Expr} {condition value : Option Descriptor} :
      Denotes c condition → truthOf condition = .no → Denotes b value → Denotes (.ite c a b) value
  | iteUnknown {c a b : Expr} {condition : Option Descriptor} :
      Denotes c condition → truthOf condition = .unknown → Denotes (.ite c a b) none
  | lookup {items : List Atom} {key : Expr} {value : Option Descriptor} :
      Denotes key value → Denotes (.lookup items key) (lookupValue items value)
  | checkedLetDefined {pointOnly : Bool} {initializer body : Expr} {initial : Descriptor} {value : Option Descriptor} :
      Denotes initializer (some initial) → Denotes body value → Denotes (.checkedLet pointOnly initializer body) value
  | checkedLetUndefined {pointOnly : Bool} {initializer body : Expr} :
      Denotes initializer none → Denotes (.checkedLet pointOnly initializer body) none
  | checkedAnnotation {pointOnly : Bool} {domain body : Expr} {value : Option Descriptor} :
      Denotes body value → Denotes (.checkedAnnotation pointOnly domain body) value
  | intInterval {lower upper : Expr} {a b : Option Descriptor} :
      Denotes lower a → Denotes upper b → Denotes (.intInterval lower upper) (intervalValue a b)
  | intRay {fromLower : Bool} {bound : Expr} {value : Option Descriptor} :
      Denotes bound value → Denotes (.intRay fromLower bound) (rayValue fromLower value)

theorem evalSound (expression : Expr) : Denotes expression (eval expression) := by
  induction expression with
  | literal v => exact .literal v
  | bound slot => exact .unbound slot
  | primitive s => exact .primitive s
  | empty => exact .empty
  | «universe» n => exact .universe n
  | quote _ h => exact .quote h
  | el _ h => exact .el h
  | requireUniverse _ _ _ a b => exact .requireUniverse a b
  | unary _ _ h => exact .unary h
  | binary _ _ _ l r => exact .binary l r
  | lookup _ _ h => exact .lookup h
  | checkedLet _ initializer _ hi hb =>
    cases h : eval initializer with
    | some initial => simpa [eval, h] using Denotes.checkedLetDefined (h ▸ hi) hb
    | none => simpa [eval, h] using Denotes.checkedLetUndefined (body := _) (h ▸ hi)
  | checkedAnnotation _ _ _ _ hb => exact .checkedAnnotation hb
  | intInterval _ _ ha hb => exact .intInterval ha hb
  | intRay _ _ h => exact .intRay h
  | ite c _ _ hc ha hb =>
    cases h : truthOf (eval c) with
    | yes => simpa [eval,h] using Denotes.iteYes hc h ha
    | no => simpa [eval,h] using Denotes.iteNo hc h hb
    | unknown => simpa [eval,h] using Denotes.iteUnknown hc h

theorem evalComplete {e : Expr} {r : Option Descriptor} (derivation : Denotes e r) : eval e = r := by
  induction derivation with
  | literal _ | unbound _ | primitive _ | empty | «universe» _ => rfl
  | quote _ h => rw [eval,h]
  | el _ h => rw [eval,h]
  | requireUniverse _ _ ha hb => rw [eval,ha,hb]
  | unary _ h => rw [eval,h]
  | binary _ _ hl hr => rw [eval,hl,hr]
  | lookup _ h => rw [eval,h]
  | checkedLetDefined _ _ hi hb => rw [eval, hi]; exact hb
  | checkedLetUndefined _ hi => rw [eval, hi]
  | checkedAnnotation _ hb => exact hb
  | intInterval _ _ ha hb => rw [eval,ha,hb]
  | intRay _ h => rw [eval,h]
  | iteYes _ condition _ hc ha => rw [eval,hc,condition]; exact ha
  | iteNo _ condition _ hc hb => rw [eval,hc,condition]; exact hb
  | iteUnknown _ condition hc => rw [eval,hc,condition]

inductive Judgment where
  | point | truth
  deriving DecidableEq, Repr

inductive Outcome where
  | exact (atom : Atom)
  | truth | falsity | undefined | invalid
  deriving DecidableEq, Repr

private def truthJudgment (shape : Option Shape) (value : Unit → Option Descriptor) : Outcome :=
  if shape.any truthShape then
    match truthOf (value ()) with
    | .yes => .truth
    | .no => .falsity
    | .unknown => .undefined
  else .invalid

def judge (judgment : Judgment) (expression : Expr) : Outcome :=
  match judgment with
  | .point =>
    if (form expression).any pointShape then
      match eval expression with
      | some (.exact value) => .exact value
      | _ => .undefined
    else .invalid
  | .truth => truthJudgment (form expression) (fun _ => eval expression)

def substituteInts (inputs : List Int) : Expr → Expr
  | .bound slot =>
    match inputs[slot]? with
    | some value => .literal (.int value)
    | none => .bound slot
  | .unary op e => .unary op (substituteInts inputs e)
  | .quote e => .quote (substituteInts inputs e)
  | .el e => .el (substituteInts inputs e)
  | .requireUniverse n a b => .requireUniverse n (substituteInts inputs a) (substituteInts inputs b)
  | .binary op l r => .binary op (substituteInts inputs l) (substituteInts inputs r)
  | .ite c a b => .ite (substituteInts inputs c) (substituteInts inputs a) (substituteInts inputs b)
  | .lookup xs key => .lookup xs (substituteInts inputs key)
  | .checkedLet pointOnly a b => .checkedLet pointOnly (substituteInts inputs a) (substituteInts inputs b)
  | .checkedAnnotation pointOnly a b => .checkedAnnotation pointOnly (substituteInts inputs a) (substituteInts inputs b)
  | .intInterval a b => .intInterval (substituteInts inputs a) (substituteInts inputs b)
  | .intRay fromLower bound => .intRay fromLower (substituteInts inputs bound)
  | expression => expression

theorem substituteNewBinder (captured : List Int) (point : Int) :
    substituteInts (captured ++ [point]) (.bound captured.length) = .literal (.int point) := by
  rw [substituteInts, List.getElem?_concat_length]

theorem substituteCapturedBinder (captured : List Int) (point : Int) (slot : Nat)
    (earlier : slot < captured.length) :
    substituteInts (captured ++ [point]) (.bound slot) = substituteInts captured (.bound slot) := by
  simp only [substituteInts, List.getElem?_append_left earlier]

theorem substituteKeepsShape (left right : List Int) (sameSlots : left.length = right.length)
    (expression : Expr) : form (substituteInts left expression) = form (substituteInts right expression) := by
  induction expression with
  | literal _ | primitive _ | empty | «universe» _ => rfl
  | bound slot =>
    by_cases valid : slot < left.length
    · have alsoValid : slot < right.length := sameSlots ▸ valid
      simp only [substituteInts, List.getElem?_eq_getElem valid, List.getElem?_eq_getElem alsoValid, form, Atom.sort]
    · have invalid : left.length ≤ slot := Nat.le_of_not_gt valid
      have alsoInvalid : right.length ≤ slot := sameSlots ▸ invalid
      simp only [substituteInts, List.getElem?_eq_none invalid, List.getElem?_eq_none alsoInvalid]
  | unary _ _ h => simp only [substituteInts, form, h]
  | quote _ h => simp only [substituteInts, form, h]
  | el _ h => simp only [substituteInts, form, h]
  | requireUniverse _ _ _ a b => simp only [substituteInts, form, a, b]
  | binary _ _ _ l r => simp only [substituteInts, form, l, r]
  | ite _ _ _ c a b => simp only [substituteInts, form, c, a, b]
  | lookup _ _ h => simp only [substituteInts, form, h]
  | checkedLet _ _ _ a b => simp only [substituteInts, form, a, b]
  | checkedAnnotation _ _ _ a b => simp only [substituteInts, form, a, b]
  | intInterval _ _ a b => simp only [substituteInts, form, a, b]
  | intRay _ _ h => simp only [substituteInts, form, h]

def admitsIntRestrictionShape (arity : Nat) (predicate : Expr) : Bool :=
  (form (substituteInts (List.replicate (arity+1) 0) predicate)).any truthShape

theorem restrictionFormationIndependent (captured : List Int) (point : Int) (predicate : Expr) :
    (form (substituteInts (captured ++ [point]) predicate)).any truthShape =
      admitsIntRestrictionShape captured.length predicate := by
  unfold admitsIntRestrictionShape
  rw [substituteKeepsShape (captured ++ [point]) (List.replicate (captured.length+1) 0) (by simp)]

def restrictedMember (captured : List Int) (point : Atom) (predicate : Expr) : Outcome :=
  if admitsIntRestrictionShape captured.length predicate then
    match point with
    | .int value => judge .truth (substituteInts (captured ++ [value]) predicate)
    | _ => .falsity
  else .invalid

theorem restrictedMemberDenotation (captured : List Int) (point : Int) (predicate : Expr)
    (formed : admitsIntRestrictionShape captured.length predicate = true)
    (result : Option Descriptor) (denotation : Denotes (substituteInts (captured ++ [point]) predicate) result) :
    restrictedMember captured (.int point) predicate =
      truthJudgment (form (substituteInts (captured ++ [point]) predicate)) (fun _ => result) := by
  simp only [restrictedMember, formed, if_true, judge, evalComplete denotation]

def canonicalDescriptor : Descriptor → Descriptor
  | .primitive sort => primitiveValue sort
  | other => other

theorem elQuoteRoundTrip (descriptor : Descriptor) :
    elValue (quoteValue (some descriptor)) = some (canonicalDescriptor descriptor) := by
  cases descriptor with
  | exact point => cases point <;> rfl
  | primitive _ | empty | intInterval _ _ | «universe» _ => rfl

theorem universeClassifiesByLevel (code : Code) (level : Nat) :
    admits (.code code) (.universe level) = decide (code.level ≤ level) := rfl

theorem universeCodeJudgment (code : Code) (level : Nat) :
    judge .truth (.binary .member (.literal (.code code)) (.universe level)) =
      if code.level ≤ level then .truth else .falsity := by
  by_cases admitted : code.level ≤ level <;>
    simp [judge, truthJudgment, form, pointShape, truthShape, eval, binaryValue, admits,
      decideTruth, truthValue, truthOf, admitted]

theorem quotingRaisesLevel (code : Code) : (Code.quote code).level = code.level+1 := rfl

theorem quotationShapeLevel (code : Code) : shapeLevel (codeShape code) = code.level := by
  induction code with
  | primitive sort => cases sort <;> rfl
  | quote _ ih => simp only [codeShape, shapeLevel, Code.level, ih]
  | int _ | bool _ | string _ | unit | null | empty | intInterval _ _ | «universe» _ => rfl

theorem universeArgumentFormation (code : Code) (level : Nat) :
    (form (.requireUniverse level (.literal (.code code)) (.literal .unit))).isSome =
      admits (.code code) (.universe level) := by
  by_cases admitted : code.level ≤ level <;>
    simp [form, quotationShapeLevel, admits, admitted]

end UnvibeScalar

namespace UnvibeFinite

open UnvibeScalar

set_option autoImplicit false

inductive Item where
  | scalar (value : Atom)
  | pair (first second : Atom)
  deriving DecidableEq

inductive ItemExpr where
  | scalar (value : UnvibeScalar.Expr)
  | pair (first second : UnvibeScalar.Expr)

inductive Operation where
  | union | intersection | difference

inductive RelationView where
  | domain | range | converse

inductive Expr where
  | literal (items : List ItemExpr)
  | combine (operation : Operation) (left right : Expr)
  | compose (left right : Expr)
  | relationView (view : RelationView) (source : Expr)

inductive Query where
  | point (expression : Expr)
  | equal (left right : Expr) (negated : Bool)
  | contains (item : ItemExpr) (expression : Expr) (negated : Bool)

inductive Failure where
  | invalid | undefined | budget
  deriving DecidableEq

inductive Result where
  | point (items : List Item)
  | truth (value : Bool)

def unique {α : Type} [DecidableEq α] : List α → List α
  | [] => []
  | first :: rest => if first ∈ rest then unique rest else first :: unique rest

theorem memUnique {α : Type} [DecidableEq α] (item : α) (inputs : List α) :
    item ∈ unique inputs ↔ item ∈ inputs := by
  induction inputs with
  | nil => simp [unique]
  | cons first rest ih =>
    by_cases duplicate : first ∈ rest
    · simp [unique, duplicate, ih]
      exact fun equal => equal ▸ duplicate
    · simp [unique, duplicate, ih]

def setOperation (operation : Operation) (left right : List Item) : List Item :=
  unique (match operation with
    | .union => left ++ right
    | .intersection => left.filter (fun point => decide (point ∈ right))
    | .difference => left.filter (fun point => decide (point ∉ right)))

theorem memUnion (item : Item) (left right : List Item) :
    item ∈ setOperation .union left right ↔ item ∈ left ∨ item ∈ right := by
  simp [setOperation, memUnique]

theorem memIntersection (item : Item) (left right : List Item) :
    item ∈ setOperation .intersection left right ↔ item ∈ left ∧ item ∈ right := by
  simp [setOperation, memUnique]

theorem memDifference (item : Item) (left right : List Item) :
    item ∈ setOperation .difference left right ↔ item ∈ left ∧ item ∉ right := by
  simp [setOperation, memUnique]

abbrev Edge := Atom × Atom

def viewPoint (view : RelationView) (edge : Edge) : Item :=
  match view with
  | .domain => .scalar edge.1
  | .range => .scalar edge.2
  | .converse => .pair edge.2 edge.1

def relationView (view : RelationView) (edges : List Edge) : List Item :=
  unique (edges.map (viewPoint view))

theorem memRelationView (view : RelationView) (item : Item) (edges : List Edge) :
    item ∈ relationView view edges ↔ ∃ edge ∈ edges, viewPoint view edge = item := by
  simp [relationView, memUnique, List.mem_map]

def joined (left right : Edge) : List Item :=
  if left.2 = right.1 then [.pair left.1 right.2] else []

def compose (left right : List Edge) : List Item :=
  unique (left.flatMap (fun p => right.flatMap (joined p)))

theorem memCompose (item : Item) (left right : List Edge) :
    item ∈ compose left right ↔
      ∃ p ∈ left, ∃ q ∈ right, p.2 = q.1 ∧ item = Item.pair p.1 q.2 := by
  have membership (p q : Edge) :
      item ∈ joined p q ↔ p.2 = q.1 ∧ item = Item.pair p.1 q.2 := by
    by_cases shared : p.2 = q.1 <;> simp [joined, shared, eq_comm]
  simp [compose, memUnique, List.mem_flatMap, membership]

private def evalPoint (expression : UnvibeScalar.Expr) : Except Failure Atom :=
  match judge .point expression with
  | .exact value => .ok value
  | .undefined => .error .undefined
  | _ => .error .invalid

private def evalItem : ItemExpr → Except Failure Item
  | .scalar expression => Item.scalar <$> evalPoint expression
  | .pair first second => Item.pair <$> evalPoint first <*> evalPoint second

private def edge : Item → Except Failure Edge
  | .pair first second => .ok (first,second)
  | .scalar _ => .error .invalid

private def limit (left right : List Item) : Except Failure Unit :=
  if left.length + right.length > 4096 || left.length * right.length > 16384 then
    .error .budget
  else .ok ()

def eval : Expr → Except Failure (List Item)
  | .literal items => unique <$> items.mapM evalItem
  | .combine operation left right => do
    let a ← eval left
    let b ← eval right
    limit a b
    return setOperation operation a b
  | .compose left right => do
    let a ← eval left
    let b ← eval right
    let edges₁ ← a.mapM edge
    let edges₂ ← b.mapM edge
    limit a b
    if edges₁.length * edges₂.length > 4096 then throw .budget
    return compose edges₁ edges₂
  | .relationView view source => do
    let edges ← (← eval source).mapM edge
    return relationView view edges

def judgeQuery : Query → Except Failure Result
  | .point expression => Result.point <$> eval expression
  | .equal left right negated => do
    let a ← eval left
    let b ← eval right
    limit a b
    let same := a.all (fun value => decide (value ∈ b)) && b.all (fun value => decide (value ∈ a))
    return .truth (same != negated)
  | .contains item expression negated => do
    let value ← evalItem item
    let inputs ← eval expression
    return .truth (decide (value ∈ inputs) != negated)

end UnvibeFinite

namespace UnvibeRecursive

open UnvibeScalar

set_option autoImplicit false

inductive Query where
  | fold (base step : Expr) (terminalPayload : Expr) (depth : Nat)
  | nondecreasing
  | badConstructor

inductive Result where
  | value (value : Int)
  | undefined | invalid | invalidRecursion | budget
  deriving DecidableEq

private def integer (expression : Expr) : Option Int :=
  match eval expression with
  | some (.exact (.int value)) => some value
  | _ => none

def fold (base : Option Int) (step : Int → Option Int) : Nat → Option Int
  | 0 => base
  | n+1 => (fold base step n).bind step

inductive Denotes (base : Option Int) (step : Int → Option Int) : Nat → Option Int → Prop where
  | terminal : Denotes base step 0 base
  | advance {depth : Nat} {previous : Option Int} :
      Denotes base step depth previous → Denotes base step (depth+1) (previous.bind step)

theorem foldDenotes (base : Option Int) (step : Int → Option Int) (depth : Nat) :
    Denotes base step depth (fold base step depth) := by
  induction depth with
  | zero => exact .terminal
  | succ _ hypothesis => exact .advance hypothesis

theorem foldDeterminate {base : Option Int} {step : Int → Option Int} {depth : Nat}
    {value : Option Int} (derivation : Denotes base step depth value) :
    fold base step depth = value := by
  induction derivation with
  | terminal => rfl
  | advance _ hypothesis => simp only [fold, hypothesis]

theorem strictSubpointDecreases (remaining : Nat) : remaining < remaining+1 :=
  Nat.lt_succ_self _

theorem stepFormationIndependent (step : Expr) (sample : Int) :
    form (substituteInts [sample] step) = form (substituteInts [0] step) :=
  substituteKeepsShape [sample] [0] rfl step

def check (query : Query) : Result :=
  match query with
  | .nondecreasing => .invalidRecursion
  | .badConstructor => .invalid
  | .fold base step payload depth =>
    if form base ≠ some (.point .int) || form (substituteInts [0] step) ≠ some (.point .int)
        || form payload ≠ some (.point .unit) then .invalid
    else if depth > 64 then .budget
    else if eval payload = none then .undefined
    else match fold (integer base) (fun input => integer (substituteInts [input] step)) depth with
      | some value => .value value
      | none => .undefined

end UnvibeRecursive

namespace UnvibeGeneral

open UnvibeScalar

inductive Term where
  | atom (value : Atom)
  | builtin (name : String)
  | definition (slot : Nat)
  | local (slot : Nat)
  | bind (count child : Nat)
  | node (tag : String) (labels : List (List Nat)) (children : List Nat)

structure Definition where
  arity : Nat
  root : Nat

inductive Judgment where
  | point | truth | member | contract
  deriving DecidableEq

inductive Point where
  | atom (value : Atom)
  | record (fields : List (List Nat × Point))
  | list (items : List Point)
  | set (items : List Point)
  | map (entries : List (Point × Point))
  | variant (tag : List Nat) (value : Point)
  | quoteReference (viaPoint : Bool) (model module member : List Nat) (entry : Option (List Nat))
      (args : List Point) (level : Nat) (identity : List Nat)

def Point.scalarAtom : Point → Option Atom
  | .atom value => some value
  | _ => none

theorem pointAtomExact (point : Point) (value : Atom) :
    point.scalarAtom = some value ↔ point = .atom value := by
  cases point <;> simp [Point.scalarAtom]

structure Query where
  target : Nat
  kind : Judgment
  args : List Point
  point : Option Point
  definitions : Array Definition
  terms : Array Term

private def builtinName (name : String) : Bool :=
  ["Never", "Unit", "Null", "Bool", "Int", "String", "Quote", "El", "List", "Set", "Map",
    "Union", "Intersect", "Difference", "Restricted", "Variant", "TagIs", "DefinedTruth",
    "cardinality", "keys", "entries", "Members", "fold", "repeat", "codeUnits", "fromCodeUnits",
    "defined"].contains name ||
  match name.toList with
  | 'U' :: digit :: rest => (digit :: rest).all (fun c => '₀' ≤ c && c ≤ '₉')
  | _ => false

private def nodeShape (tag : String) (labels children : Nat) : Bool :=
  match tag with
  | "constructor-name" => labels == 1 && children == 0
  | "call" => labels == 0 && children ≥ 1
  | "projection" | "unary" | "case" => labels == 1 && children == 1
  | "binary" | "pattern-binding" => labels == 1 && children == 2
  | "binder" | "recursive" | "forall" | "exists" | "collect" | "yield-list" | "yield-set" =>
      labels == 0 && children == 1
  | "index" | "let" | "entry" | "where" | "yield-map" | "domain-binding" | "collection-binding" =>
      labels == 0 && children == 2
  | "if" => labels == 0 && children == 3
  | "match" => labels == 0 && children ≥ 2
  | "record" | "sum" | "product" => labels == children
  | "list" | "set" | "map" => labels == 0
  | "declaration" => labels == 1 && children ≥ 1
  | _ => false

/-- Number of enclosing locals needed to interpret a term. Edges must go backwards. -/
def scopeRequirement (definitions : Nat) (seen : Array Nat) : Term → Option Nat
  | .atom _ => some 0
  | .builtin name => if builtinName name then some 0 else none
  | .definition slot => if slot < definitions then some 0 else none
  | .local slot => some (slot + 1)
  | .bind count child => seen[child]?.map (· - count)
  | .node tag labels children =>
      if nodeShape tag labels.length children.length then
        children.foldlM (fun required child => (seen[child]?).map (max required)) 0
      else none

theorem bindClosesExactly {definitions count child required : Nat} {seen : Array Nat}
    (h : seen[child]? = some required) :
    scopeRequirement definitions seen (.bind count child) = some 0 ↔ required ≤ count := by
  simp [scopeRequirement, h, Nat.sub_eq_zero_iff_le]

private def declarationRoot (query : Query) (scopes : Array Nat) (definition : Definition) : Bool :=
  scopes[definition.root]? == some 0 &&
  match query.terms[definition.root]? with
  | some (.node "declaration" [result] parts) =>
    let domains := parts.take definition.arity
    let recognized := ["inferred", "point", "inclusion"].any (fun name => name.toList.map Char.toNat == result)
    let annotations := if result == "inferred".toList.map Char.toNat then 0 else 1
    let bindCount := fun (part, expected) =>
      match query.terms[part]? with
      | some (.bind count _) => count == expected
      | _ => false
    recognized && parts.length == definition.arity + annotations + 1 &&
      ((domains.zipIdx 0).all bindCount) &&
      (parts.drop definition.arity).all (fun part => bindCount (part, definition.arity))
  | _ => false

/-- Check the linked representation. A closed graph does not establish semantic formation. -/
def check (query : Query) : Bool := Id.run do
  let some target := query.definitions[query.target]? | return false
  if target.arity != query.args.length || (query.kind == .member) != query.point.isSome then
    return false
  let mut scopes := #[]
  for term in query.terms do
    let some required := scopeRequirement query.definitions.size scopes term | return false
    scopes := scopes.push required
  return query.definitions.all (declarationRoot query scopes)

inductive Deferred where
  | formation | budget | callAdmission | structured

private abbrev Lower := StateT Nat (Except Deferred)

private def require (value : Option α) : Lower α :=
  match value with
  | some value => pure value
  | none => throw .formation

private def countTerm : Lower Unit := do
  let remaining ← get
  if remaining == 0 then throw .budget
  set (remaining - 1)

private def label (value : List Nat) : String :=
  String.mk (value.map Char.ofNat)

private def universeInName (name : String) : Option Nat :=
  match name.toList with
  | 'U' :: first :: rest =>
    let digits := first :: rest
    if digits.length ≤ 1234 && (first != '₀' || rest.isEmpty) &&
        digits.all (fun digit => '₀' ≤ digit && digit ≤ '₉') then
      some (digits.foldl (fun level digit => level * 10 + (digit.toNat - '₀'.toNat)) 0)
    else none
  | _ => none

private def builtinExpr : String → Option Expr
  | "Never" => some .empty
  | "Int" => some (.primitive .int)
  | "Bool" => some (.primitive .bool)
  | "String" => some (.primitive .string)
  | "Unit" => some (.primitive .unit)
  | "Null" => some (.primitive .null)
  | name => (universeInName name).map Expr.universe

private structure Declaration where
  domains : List Nat
  annotation : Option (Bool × Nat)
  body : Nat

private def declarationOf (query : Query) (slot : Nat) : Option Declaration := do
  let definition ← query.definitions[slot]?
  let .node "declaration" [result] parts ← query.terms[definition.root]? | none
  let scopedBody := fun (part, expected) => do
    let .bind count child ← query.terms[part]? | none
    if count == expected then some child else none
  let domains ← ((parts.take definition.arity).zipIdx 0).mapM scopedBody
  match label result, parts.drop definition.arity with
  | "inferred", [body] => return ⟨domains, none, ← scopedBody (body, definition.arity)⟩
  | "point", [domain, body] | "inclusion", [domain, body] =>
    let descriptor ← scopedBody (domain, definition.arity)
    return ⟨domains, some (label result == "point", descriptor), ← scopedBody (body, definition.arity)⟩
  | _, _ => none

private inductive ScalarControl where
  | expression (expression : Expr)
  | undefined
  | rejected
  | conditional (condition : Expr) (yes no : ScalarControl)

private def runControl : ScalarControl → Except Unit (Option Descriptor)
  | .expression expression => .ok (eval expression)
  | .undefined => .ok none
  | .rejected => .error ()
  | .conditional condition yes no =>
    match truthOf (eval condition) with
    | .yes => runControl yes
    | .no => runControl no
    | .unknown => .ok none

theorem selectedControlBranch (condition : Expr) (yes no : ScalarControl)
    (selected : truthOf (eval condition) = .yes) :
    runControl (.conditional condition yes no) = runControl yes := by
  simp [runControl, selected]

theorem alternateControlBranch (condition : Expr) (yes no : ScalarControl)
    (selected : truthOf (eval condition) = .no) :
    runControl (.conditional condition yes no) = runControl no := by
  simp [runControl, selected]

theorem unknownControlCondition (condition : Expr) (yes no : ScalarControl)
    (unknown : truthOf (eval condition) = .unknown) :
    runControl (.conditional condition yes no) = .ok none := by
  simp [runControl, unknown]

theorem controlledBranchesForm (condition yes no : Expr) (shape : Shape) :
    form (.ite condition yes no) = some shape ↔
      ∃ conditionShape yesShape noShape,
        form condition = some conditionShape ∧ truthShape conditionShape = true ∧
        form yes = some yesShape ∧ form no = some noShape ∧ branchShape yesShape noShape = some shape := by
  cases c : form condition <;> cases y : form yes <;> cases n : form no <;> simp [form, c, y, n]
  all_goals split <;> simp_all

private inductive Lowered where
  | scalar (expression : Expr)
  | record (defined : Expr) (fields : List (List Nat × Lowered))
  | controlled (formation : Expr) (control : ScalarControl)

private def Lowered.expression : Lowered → Option Expr
  | .scalar expression => some expression
  | .record _ _ | .controlled _ _ => none

private def Lowered.initializer : Lowered → Expr
  | .scalar expression | .record expression _ | .controlled expression _ => expression

private def Lowered.ordinaryInitializer : Lowered → Lower Expr
  | .scalar expression | .record expression _ => pure expression
  | .controlled _ _ => throw .callAdmission

private def Lowered.after (initializer : Expr) : Lowered → Lower Lowered
  | .scalar expression => pure (.scalar (.checkedLet false initializer expression))
  | .record defined fields => pure (.record (.checkedLet false initializer defined) fields)
  | .controlled _ _ => throw .callAdmission

private def Lowered.control : Lowered → Option (Expr × ScalarControl)
  | .scalar expression => some (expression, .expression expression)
  | .controlled formation execution => some (formation, execution)
  | .record _ _ => none

private def lowerDeclared (lower : Nat → Lower Lowered) (declaration : Declaration) :
    Lower (Lowered × Option Expr) := do
  match declaration.annotation with
  | none => return (← lower declaration.body, none)
  | some (pointOnly, result) =>
    let domain ← require (← lower result).expression
    let body ← require (← lower declaration.body).expression
    return (.scalar (.checkedAnnotation pointOnly domain body), some domain)

private def recordGuard : List Expr → Expr
  | [] => .literal .unit
  | field :: rest => .checkedLet true field (recordGuard rest)

private inductive Admission where
  | admitted | invalid | undefined | rejected
  deriving DecidableEq

private def admit : List (Atom × Expr) → Admission
  | [] => .admitted
  | (argument, domain) :: rest =>
    if (form domain).isNone then .invalid else
      match eval domain with
      | none => .undefined
      | some descriptor => if admits argument descriptor then admit rest else .rejected

private def lowerArgumentExpressions (lowerDomain : List Lowered → Nat → Lower Lowered)
    (domains : List Nat) (arguments : List Expr) : Lower (List Lowered × List Expr) := do
  if domains.length != arguments.length then throw .callAdmission
  let (locals, reversed) ← (domains.zip arguments).foldlM
    (fun (locals, checks) (domain, argument) => do
      let expression ← require (← lowerDomain locals domain).expression
      pure (.scalar argument :: locals, expression :: checks))
    ([], [])
  return (locals, reversed.reverse)

private def lowerArguments (lowerDomain : List Lowered → Nat → Lower Lowered)
    (domains : List Nat) (arguments : List Atom) : Lower (List Lowered × List (Atom × Expr)) := do
  let (locals, checks) ← lowerArgumentExpressions lowerDomain domains (arguments.map Expr.literal)
  return (locals, arguments.zip checks)

private def pointSort : Shape → Option ScalarSort
  | .point sort => some sort
  | .code _ => some .code
  | _ => none

private def compatibleArgument (actual domain : Expr) : Bool :=
  match (form actual).bind pointSort, form domain with
  | some sort, some (.domain expected) | some sort, some (.point expected) => sort == expected
  | some .code, some (.universe _) | some .code, some (.code _) => true
  | _, _ => false

private def expansionRemaining : Nat → List (Nat × Expr) → Option Nat
  | remaining, [] => some remaining
  | 0, _ :: _ => none
  | remaining + 1, (depth, expression) :: pending =>
    if depth ≥ 96 then none else
      let next := depth + 1
      let children := match expression with
        | .unary _ a | .lookup _ a | .quote a | .el a | .intRay _ a => [(next, a)]
        | .checkedLet _ a b | .checkedAnnotation _ a b | .binary _ a b | .requireUniverse _ a b |
          .intInterval a b =>
          [(next, a), (next, b)]
        | .ite a b c => [(next, a), (next, b), (next, c)]
        | _ => []
      expansionRemaining remaining (children ++ pending)

private def inspectExpansion (expressions : List Expr) : Lower Unit := do
  let remaining ← get
  let some unused := expansionRemaining remaining (expressions.map (0, ·)) | throw .budget
  set unused

private def exactActual (expression : Expr) : Option Atom :=
  if (form expression).any pointShape then
    match eval expression with
    | some (.exact value) => some value
    | _ => none
  else none

theorem exactActualAgrees (expression : Expr) (value : Atom) :
    exactActual expression = some value ↔
      (form expression).any pointShape = true ∧ eval expression = some (.exact value) := by
  cases formed : (form expression).any pointShape with
  | false => simp [exactActual, formed]
  | true =>
    cases evaluated : eval expression with
    | none => simp [exactActual, formed, evaluated]
    | some descriptor => cases descriptor <;> simp [exactActual, formed, evaluated]

private def isIntervalVariable (query : Query) (index : Nat) : Bool :=
  match query.terms[index]? with
  | some (.local 0) => true
  | _ => false

private inductive IntComparison where
  | atLeast | greaterThan | atMost | lessThan

private def IntComparison.holds (comparison : IntComparison) (endpoint value : Int) : Prop :=
  match comparison with
  | .atLeast => endpoint ≤ value
  | .greaterThan => endpoint < value
  | .atMost => value ≤ endpoint
  | .lessThan => value < endpoint

private structure ClosedBounds where
  lower : Option Int := none
  upper : Option Int := none

private def ClosedBounds.permits (bounds : ClosedBounds) (value : Int) : Prop :=
  (match bounds.lower with | some bound => bound ≤ value | none => True) ∧
  (match bounds.upper with | some bound => value ≤ bound | none => True)

private def ClosedBounds.withLower (bounds : ClosedBounds) (endpoint : Int) : ClosedBounds :=
  { bounds with lower := some (max (bounds.lower.getD endpoint) endpoint) }

private def ClosedBounds.withUpper (bounds : ClosedBounds) (endpoint : Int) : ClosedBounds :=
  { bounds with upper := some (min (bounds.upper.getD endpoint) endpoint) }

private def ClosedBounds.add (bounds : ClosedBounds) (comparison : IntComparison) (endpoint : Int) : ClosedBounds :=
  match comparison with
  | .atLeast => bounds.withLower endpoint
  | .greaterThan => bounds.withLower (endpoint + 1)
  | .atMost => bounds.withUpper endpoint
  | .lessThan => bounds.withUpper (endpoint - 1)

private theorem strictUpper (value endpoint : Int) : value ≤ endpoint - 1 ↔ value < endpoint := by omega

theorem intersectBoundAgrees (bounds : ClosedBounds) (comparison : IntComparison) (endpoint value : Int) :
    (bounds.add comparison endpoint).permits value ↔ bounds.permits value ∧ comparison.holds endpoint value := by
  rcases bounds with ⟨lower, upper⟩
  cases comparison <;> cases lower <;> cases upper <;>
    simp [ClosedBounds.add, ClosedBounds.withLower, ClosedBounds.withUpper, ClosedBounds.permits,
      IntComparison.holds, Int.max_le, Int.le_min, Int.add_one_le_iff, strictUpper,
      and_assoc, and_left_comm, and_comm]

private def addBounds : List (IntComparison × Int) → ClosedBounds → ClosedBounds
  | [], bounds => bounds
  | (comparison, endpoint) :: rest, bounds => addBounds rest (bounds.add comparison endpoint)

theorem intersectBoundsAgree (comparisons : List (IntComparison × Int)) (bounds : ClosedBounds) (value : Int) :
    (addBounds comparisons bounds).permits value ↔ bounds.permits value ∧
      ∀ comparison ∈ comparisons, comparison.1.holds comparison.2 value := by
  induction comparisons generalizing bounds with
  | nil => simp [addBounds]
  | cons comparison rest ih =>
    rcases comparison with ⟨operator, endpoint⟩
    rw [addBounds, ih, intersectBoundAgrees]
    simp [and_assoc]

private def closedPredicate (query : Query) (arguments : List Nat) : Option Nat := do
  let [base, predicate] := arguments | none
  let .builtin "Int" ← query.terms[base]? | none
  let .node "binder" [] [scope] ← query.terms[predicate]? | none
  let .bind 1 body ← query.terms[scope]? | none
  return body

private def intervalConstraint (op : String) (variableOnLeft : Bool) : Option IntComparison :=
  match op, variableOnLeft with
  | ">=", true | "<=", false => some .atLeast
  | ">", true | "<", false => some .greaterThan
  | "<=", true | ">=", false => some .atMost
  | "<", true | ">", false => some .lessThan
  | _, _ => none

private def collectIntervalConstraints (query : Query) : Nat → Nat → Lower (List (IntComparison × Nat))
  | 0, _ => throw .budget
  | depth + 1, index => do
    countTerm
    let .node "binary" [operator] [left, right] ← require query.terms[index]? | throw .formation
    let name := label operator
    if name == "and" then
      return (← collectIntervalConstraints query depth left) ++ (← collectIntervalConstraints query depth right)
    if isIntervalVariable query left then return [(← require (intervalConstraint name true), right)]
    if isIntervalVariable query right then return [(← require (intervalConstraint name false), left)]
    throw .formation

private def lowerEndpoint (query : Query) (locals : List Lowered) (lower : Nat → Lower Lowered)
    (index : Nat) : Lower Expr := do
  match ← require query.terms[index]? with
  | .atom (.int value) => return .literal (.int value)
  | .local (slot + 1) => require (← require locals[slot]?).expression
  | .definition _ => require (← lower index).expression
  | .node "unary" [op] [child] =>
    let .atom (.int value) ← require query.terms[child]? | throw .formation
    if label op == "-" then return .literal (.int (-value)) else throw .formation
  | _ => throw .formation

private def mayReturnInterval : Expr → Bool
  | .intInterval _ _ | .intRay _ _ => true
  | .ite _ yes no => mayReturnInterval yes || mayReturnInterval no
  | .checkedLet _ _ body | .checkedAnnotation _ _ body | .requireUniverse _ _ body => mayReturnInterval body
  | .el _ => true
  | _ => false

private def lowerTerm (query : Query) : Nat → List Lowered → Nat → Lower Lowered
  | 0, _, _ => throw .budget
  | depth + 1, locals, index => do
    countTerm
    let lower := lowerTerm query depth locals
    let scalar := fun child => do require (← lower child).expression
    match ← require query.terms[index]? with
    | .atom value => return .scalar (.literal value)
    | .builtin name => return .scalar (← require (builtinExpr name))
    | .local slot => require locals[slot]?
    | .definition slot =>
      let declaration ← require (declarationOf query slot)
      if !declaration.domains.isEmpty then throw .formation
      return (← lowerDeclared (lowerTerm query depth []) declaration).1
    | .node "call" [] (callee :: arguments) =>
      let target ← require query.terms[callee]?
      if let .builtin "El" := target then
        let [argument] := arguments | throw .formation
        return .scalar (.el (← scalar argument))
      if let .builtin "Restricted" := target then
        let predicate ← require (closedPredicate query arguments)
        let constraints ← collectIntervalConstraints query depth predicate
        let bounds ← constraints.mapM fun (comparison, index) => do
          let endpoint ← lowerEndpoint query locals lower index
          inspectExpansion [endpoint]
          let some (.int bound) := exactActual endpoint | throw .formation
          return (comparison, bound)
        match addBounds bounds {} with
        | ⟨some lo, some hi⟩ => return .scalar (.intInterval (.literal (.int lo)) (.literal (.int hi)))
        | ⟨some lo, none⟩ => return .scalar (.intRay true (.literal (.int lo)))
        | ⟨none, some hi⟩ => return .scalar (.intRay false (.literal (.int hi)))
        | ⟨none, none⟩ => throw .formation
      let .definition slot := target | throw .formation
      let declaration ← require (declarationOf query slot)
      let actuals ← arguments.mapM scalar
      inspectExpansion actuals
      let (bindings, domains) ← lowerArgumentExpressions (lowerTerm query depth) declaration.domains actuals
      inspectExpansion domains
      let admission :=
        match actuals.mapM exactActual with
        | some points => admit (points.zip domains)
        | none =>
          if actuals.any (fun actual => (eval actual).isNone) then .undefined else .invalid
      if admission == .admitted then
        return (← lowerDeclared (lowerTerm query depth bindings) declaration).1
      if admission == .invalid || !(actuals.zip domains).all (fun (actual, domain) => compatibleArgument actual domain) then
        throw .callAdmission
      let (body, _) ← lowerDeclared (lowerTerm query depth bindings) declaration
      let some formation := body.expression | throw .callAdmission
      let control := if admission == .rejected then ScalarControl.rejected else .undefined
      return .controlled formation control
    | .node "unary" [op] [arg] =>
      return .scalar (.unary (← require (Unary.fromToken (label op))) (← scalar arg))
    | .node "binary" [op] [left, right] =>
      let operator ← require (Binary.fromToken (label op))
      let a ← scalar left
      let b ← scalar right
      if operator == .eq || operator == .ne then
        inspectExpansion [a, b]
        if mayReturnInterval a || mayReturnInterval b then throw .formation
      return .scalar (.binary operator a b)
    | .node "if" [] [condition, yes, no] =>
      let condition ← scalar condition
      let yes ← lower yes
      let no ← lower no
      match yes, no with
      | .scalar a, .scalar b => return .scalar (.ite condition a b)
      | _, _ =>
        let (yesForm, yesControl) ← require yes.control
        let (noForm, noControl) ← require no.control
        return .controlled (.ite condition yesForm noForm) (.conditional condition yesControl noControl)
    | .node "record" labels children =>
      if labels.eraseDups.length != labels.length then throw .formation
      let fields ← children.mapM lower
      return .record (recordGuard (← fields.mapM Lowered.ordinaryInitializer)) (labels.zip fields)
    | .node "projection" [field] [base] =>
      match ← lower base with
      | .record defined fields =>
        match fields.lookup field with
        | some value => value.after defined
        | none => return .scalar (.bound 0)
      | .scalar _ => return .scalar (.bound 0)
      | .controlled _ _ => throw .callAdmission
    | .node "index" [] [base, key] =>
      match ← require query.terms[base]? with
      | .node "list" [] items =>
        let atoms ← items.mapM fun index => do
          countTerm
          match ← require query.terms[index]? with
          | .atom value => pure value
          | _ => throw .formation
        let first ← require atoms.head?
        if !(atoms.all (fun value => decide (value.sort = first.sort))) then throw .formation
        return .scalar (.lookup atoms (← scalar key))
      | _ => throw .formation
    | .node "let" [] [value, scope] =>
      match ← require query.terms[scope]? with
      | .bind 1 body =>
        let initializer ← lower value
        let expression ← initializer.ordinaryInitializer
        (← lowerTerm query depth (initializer :: locals) body).after expression
      | _ => throw .formation
    | _ => throw .formation

inductive Result where
  | scalar (outcome : Outcome)
  | point (value : Point)
  | rejected
  | contract (observation : Atom) (satisfied : Bool)
  | pointContract (observation : Point) (satisfied : Bool)
  | inclusion (witness : Option Atom)

private def materializePoint : Nat → Lowered → Option Point
  | 0, _ => none
  | _ + 1, .controlled _ _ => none
  | _ + 1, .scalar expression =>
    match eval expression with
    | some (.exact atom) => some (.atom atom)
    | _ => none
  | depth + 1, .record _ fields => do
    return .record (← fields.mapM fun (label, field) => do
      return (label, ← materializePoint depth field))

theorem materializePointAtom (depth : Nat) (expression : Expr) (value : Atom) :
    materializePoint (depth + 1) (.scalar expression) = some (.atom value) ↔
      eval expression = some (.exact value) := by
  cases h : eval expression with
  | none => simp [materializePoint, h]
  | some descriptor => cases descriptor <;> simp [materializePoint, h]

theorem materializePointRecord (depth : Nat) (guard : Expr) (fields : List (List Nat × Lowered)) :
    (materializePoint (depth + 1) (.record guard fields)).map
      (fun result => match result with
        | .record points => points.map Prod.fst
        | _ => []) =
      (fields.mapM fun (label, field) => (materializePoint depth field).map (fun _ => label)) := by
  induction fields with
  | nil => rfl
  | cons field rest h =>
    rcases field with ⟨label, expression⟩
    simp only [materializePoint, List.mapM_cons] at h ⊢
    cases head : materializePoint depth expression <;> simp [head]
    rw [← h]
    cases tail : rest.mapM (m := Option) (fun field => do
      let point ← materializePoint depth field.2
      pure (field.1, point)) <;> simp [tail, Function.comp]

mutual
  inductive SingletonKey where
    | atom (value : Atom)
    | record (fields : FieldKeys)
    deriving DecidableEq
  inductive FieldKeys where
    | nil
    | cons (label : List Nat) (value : SingletonKey) (tail : FieldKeys)
    deriving DecidableEq
end

def orderRecordFields (fields : List (List Nat × α)) : List (List Nat × α) :=
  fields.mergeSort (fun a b => compare a.1 b.1 != .gt)

theorem orderRecordFieldsPreserves (fields : List (List Nat × α)) :
    (orderRecordFields fields).Perm fields := List.mergeSort_perm _ _

private def singletonKey : Nat → Point → Option SingletonKey
  | 0, _ => none
  | _ + 1, .atom (.code _) => none
  | _ + 1, .atom value => some (.atom value)
  | depth + 1, .record fields => do
    let keys ← (orderRecordFields fields).mapM fun (label, point) => do
      return (label, ← singletonKey depth point)
    return .record (keys.foldr (fun (label, key) tail => .cons label key tail) .nil)
  | _ + 1, _ => none

private def singletonMember (candidate target : Point) : Option Bool := do
  let key ← singletonKey 96 candidate
  let targetKey ← singletonKey 96 target
  return decide (key = targetKey)

theorem singletonMemberAgrees (candidate target : Point) :
    singletonMember candidate target = some true ↔
      ∃ key, singletonKey 96 candidate = some key ∧ singletonKey 96 target = some key := by
  cases a : singletonKey 96 candidate <;> cases b : singletonKey 96 target <;>
    simp [singletonMember, a, b]
  exact eq_comm

theorem singletonMismatchAgrees (candidate target : Point) :
    singletonMember candidate target = some false ↔
      ∃ key targetKey, singletonKey 96 candidate = some key ∧
        singletonKey 96 target = some targetKey ∧ key ≠ targetKey := by
  cases a : singletonKey 96 candidate <;> cases b : singletonKey 96 target <;>
    simp [singletonMember, a, b]

private def pointContract (body domain : Expr) : Option (Atom × Bool) := do
  let .exact value ← eval body | none
  let descriptor ← eval domain
  return (value, admits value descriptor)

theorem annotationValue (pointOnly : Bool) (domain body : Expr) :
    eval (.checkedAnnotation pointOnly domain body) = eval body := rfl

theorem annotationFormation (pointOnly : Bool) (domain body : Expr) (shape : Shape) :
    form (.checkedAnnotation pointOnly domain body) = some shape ↔
      (form domain).isSome = true ∧ form body = some shape ∧
        (pointOnly = true → pointShape shape = true) := by
  cases d : form domain <;> cases b : form body <;> simp [form, d, b]
  case some.some domainShape bodyShape =>
    cases pointOnly <;> cases p : pointShape bodyShape <;> simp [p]
    all_goals intro h <;> subst shape <;> simp [p]

theorem pointContractAgrees (body domain : Expr) (value : Atom) (satisfied : Bool) :
    pointContract body domain = some (value, satisfied) ↔
      eval body = some (.exact value) ∧
        ∃ descriptor, eval domain = some descriptor ∧ admits value descriptor = satisfied := by
  cases actual : eval body with
  | none => simp [pointContract, actual]
  | some actualValue =>
    cases actualValue <;> cases expected : eval domain <;> simp [pointContract, actual, expected, and_comm]
    intro same
    rw [same]

private def emptyInterval (lo hi : Option Int) : Bool :=
  lo.any (fun lower => hi.any (· < lower))

private def lowerEntails (source target : Option Int) : Bool :=
  target.all (fun bound => source.any (bound ≤ ·))

private def upperEntails (source target : Option Int) : Bool :=
  target.all (fun bound => source.any (· ≤ bound))

private theorem lowerEntailsSound {source target : Option Int} {value : Int}
    (known : lowerEntails source target = true) (member : source.all (· ≤ value) = true) :
    target.all (· ≤ value) = true := by
  cases source <;> cases target <;> simp [lowerEntails] at known member ⊢
  exact Int.le_trans known member

private theorem upperEntailsSound {source target : Option Int} {value : Int}
    (known : upperEntails source target = true) (member : source.all (value ≤ ·) = true) :
    target.all (value ≤ ·) = true := by
  cases source <;> cases target <;> simp [upperEntails] at known member ⊢
  exact Int.le_trans member known

private def intervalInclusion (lo hi : Option Int) : Descriptor → Bool
  | .primitive .int => true
  | .intInterval a b => emptyInterval lo hi || (lowerEntails lo a && upperEntails hi b)
  | .exact (.int n) => emptyInterval lo hi || (lo == some n && hi == some n)
  | _ => emptyInterval lo hi

theorem intervalInclusionSound {lo hi : Option Int} {target : Descriptor} {point : Atom}
    (known : intervalInclusion lo hi target = true) (member : admits point (.intInterval lo hi) = true) :
    admits point target = true := by
  cases point <;> simp [admits] at member
  case int value =>
    have nonempty : emptyInterval lo hi = false := by
      cases lo <;> cases hi <;> simp [emptyInterval] at member ⊢
      exact Int.le_trans member.1 member.2
    cases target with
    | exact targetValue =>
      cases targetValue <;> simp [intervalInclusion, nonempty] at known
      case int point =>
        simp [known.1, known.2] at member
        have equal : value = point :=
          Int.le_antisymm member.2 member.1
        simp [admits, equal]
    | primitive sort =>
      cases sort <;> simp [intervalInclusion, nonempty] at known
      simp [admits, Atom.sort]
    | empty => simp [intervalInclusion, nonempty] at known
    | «universe» _ => simp [intervalInclusion, nonempty] at known
    | intInterval a b =>
      simp [intervalInclusion, nonempty] at known
      simp [admits, lowerEntailsSound known.1 member.1, upperEntailsSound known.2 member.2]

theorem intervalPredicateAgrees (lo hi value : Int) :
    truthOf (eval (.binary .and
      (.binary .ge (.literal (.int value)) (.literal (.int lo)))
      (.binary .le (.literal (.int value)) (.literal (.int hi))))) =
    (if admits (.int value) (.intInterval (some lo) (some hi)) then Truth.yes else Truth.no) := by
  change truthOf (truthValue ((truthOf (decideTruth (lo ≤ value))).and
    (truthOf (decideTruth (value ≤ hi))))) = _
  by_cases lower : lo ≤ value <;> by_cases upper : value ≤ hi <;>
    simp [decideTruth, truthValue, truthOf, Truth.and, admits, lower, upper]

theorem lowerRayPredicateAgrees (bound value : Int) :
    truthOf (eval (.binary .ge (.literal (.int value)) (.literal (.int bound)))) =
    (if admits (.int value) (.intInterval (some bound) none) then Truth.yes else Truth.no) := by
  change truthOf (decideTruth (bound ≤ value)) = _
  by_cases member : bound ≤ value <;> simp [decideTruth, truthValue, truthOf, admits, member]

theorem upperRayPredicateAgrees (bound value : Int) :
    truthOf (eval (.binary .le (.literal (.int value)) (.literal (.int bound)))) =
    (if admits (.int value) (.intInterval none (some bound)) then Truth.yes else Truth.no) := by
  change truthOf (decideTruth (value ≤ bound)) = _
  by_cases member : value ≤ bound <;> simp [decideTruth, truthValue, truthOf, admits, member]

private def knownInclusion : Descriptor → Descriptor → Bool
  | .empty, _ => true
  | .exact value, target => admits value target
  | .primitive source, .primitive target => source == target
  | .primitive .unit, .exact .unit | .primitive .null, .exact .null => true
  | .universe source, .universe target => source ≤ target
  | .universe _, .primitive target => target == .code
  | .intInterval lo hi, target => intervalInclusion lo hi target
  | _, _ => false

theorem knownInclusionSound {source target : Descriptor} {value : Atom}
    (known : knownInclusion source target = true) (member : admits value source = true) :
    admits value target = true := by
  cases source with
  | empty => simp [admits] at member
  | exact point =>
    have same : value = point := by simpa [admits] using member
    simpa [knownInclusion, same] using known
  | primitive sort =>
    cases target with
    | primitive targetSort =>
      have same : sort = targetSort := by simpa [knownInclusion] using known
      simpa [same] using member
    | exact targetValue =>
      cases sort <;> cases targetValue <;> simp [knownInclusion] at known
      all_goals cases value <;> simp [admits, Atom.sort] at member ⊢
    | empty => simp [knownInclusion] at known
    | «universe» _ => simp [knownInclusion] at known
    | intInterval _ _ => simp [knownInclusion] at known
  | intInterval lo hi => exact intervalInclusionSound (lo := lo) (hi := hi) known member
  | «universe» sourceLevel =>
    cases target with
    | «universe» targetLevel =>
      have levels : sourceLevel ≤ targetLevel := by simpa [knownInclusion] using known
      cases value <;> simp [admits] at member ⊢
      exact Nat.le_trans member levels
    | primitive sort =>
      have same : sort = .code := by simpa [knownInclusion] using known
      cases value <;> simp [admits, Atom.sort, same] at member ⊢
    | exact _ => simp [knownInclusion] at known
    | empty => simp [knownInclusion] at known
    | intInterval _ _ => simp [knownInclusion] at known

private def samples : ScalarSort → List Atom
  | .int => [.int 0, .int 1]
  | .bool => [.bool false, .bool true]
  | .string => [.string [], .string [97]]
  | .unit => [.unit]
  | .null => [.null]
  | .code => [.code .empty, .code .unit]

private def counterexamples (source target : Descriptor) : List Atom :=
  let base :=
    match source with
    | .exact value => [value]
    | .empty => []
    | .primitive sort => samples sort
    | .universe _ => samples .code
    | .intInterval (some lower) (some upper) => [.int lower, .int upper]
    | .intInterval (some lower) none => [.int lower, .int (lower + 1)]
    | .intInterval none (some upper) => [.int upper, .int (upper - 1)]
    | .intInterval none none => samples .int
  match target with
  | .universe level => .code (.universe level) :: base
  | .intInterval lower upper =>
    (lower.map (fun bound => Atom.int (bound - 1))).toList ++ base ++
      (upper.map (fun bound => Atom.int (bound + 1))).toList
  | _ => base

/-- A successful result either proves inclusion or supplies a checked counterexample. -/
def descriptorInclusion (source target : Descriptor) : Option (Option Atom) :=
  if knownInclusion source target then some none
  else ((counterexamples source target).find? fun value => admits value source && !admits value target).map some

theorem descriptorInclusionSound {source target : Descriptor}
    (result : descriptorInclusion source target = some none) :
    ∀ value, admits value source = true → admits value target = true := by
  cases known : knownInclusion source target with
  | true => exact fun _ member => knownInclusionSound known member
  | false =>
    unfold descriptorInclusion at result
    simp only [known, Bool.false_eq_true, if_false] at result
    cases (counterexamples source target).find? (fun point => admits point source && !admits point target) <;>
      simp at result

theorem descriptorCounterexampleSound {source target : Descriptor} {value : Atom}
    (result : descriptorInclusion source target = some (some value)) :
    admits value source = true ∧ admits value target = false := by
  unfold descriptorInclusion at result
  split at result
  · simp at result
  · simp at result
    simpa using List.find?_some result

private def membershipPoint (query : Query) : Except Deferred (Option Atom) :=
  match query.point with
  | none => .ok none
  | some (.atom atom) => .ok (some atom)
  | some _ => .error .structured

private def judgePlan (query : Query) (lowered : Lowered) (annotation : Option Expr) : Except Deferred Result := do
  match lowered with
  | .scalar expression =>
    match query.kind with
    | .point => return .scalar (judge .point expression)
    | .truth => return .scalar (judge .truth expression)
    | .member =>
      let some point ← membershipPoint query | return .scalar .invalid
      return .scalar (judge .truth (.binary .member (.literal point) expression))
    | .contract =>
      let some domain := annotation | return .scalar .invalid
      let some shape := form expression | return .scalar .invalid
      if pointShape shape then
        match pointContract expression domain with
        | some (value, satisfied) => return .contract value satisfied
        | none => return .scalar .undefined
      else
        let some source := eval expression | return .scalar .undefined
        let some target := eval domain | return .scalar .undefined
        let some witness := descriptorInclusion source target | throw .formation
        return .inclusion witness
  | .record guard _ =>
    if form guard != some (.point .unit) || query.kind == .truth || query.kind == .contract then
      return .scalar .invalid
    if (eval guard).isNone then return .scalar .undefined
    if query.kind == .member then
      match query.point with
      | none => return .scalar .invalid
      | some (.record fields) =>
        let some target := materializePoint 96 lowered | throw .budget
        let some member := singletonMember (.record fields) target | throw .structured
        return .scalar (if member then .truth else .falsity)
      | some _ => return .scalar .falsity
    let some point := materializePoint 96 lowered | throw .formation
    return .point point
  | .controlled formation execution =>
    let some shape := form formation | return .scalar .invalid
    if query.kind == .contract then throw .callAdmission
    if (query.kind == .point && !pointShape shape) || (query.kind == .truth && !truthShape shape) then
      return .scalar .invalid
    match runControl execution with
    | .error _ => return .rejected
    | .ok value =>
      match query.kind with
      | .point =>
        match value with
        | some (.exact atom) => return .scalar (.exact atom)
        | _ => return .scalar .undefined
      | .truth => return .scalar (truthJudgment (some shape) (fun _ => value))
      | .member =>
        let some point ← membershipPoint query | return .scalar .invalid
        return .scalar (truthJudgment (some .truth) (fun _ => binaryValue .member (some (.exact point)) value))
      | .contract => throw .callAdmission

theorem argumentsAdmitted (entries : List (Atom × Expr)) :
    admit entries = .admitted ↔
      ∀ entry ∈ entries, (form entry.2).isSome = true ∧
        ∃ descriptor, eval entry.2 = some descriptor ∧ admits entry.1 descriptor = true := by
  induction entries with
  | nil => simp [admit]
  | cons entry rest h =>
    obtain ⟨argument, domain⟩ := entry
    cases shape : form domain with
    | none => simp [admit, shape]
    | some shapeValue =>
      cases value : eval domain with
      | none => simp [admit, shape, value]
      | some descriptor =>
        cases membership : admits argument descriptor <;> simp [admit, shape, value, membership, h]

private def lowerEntry (query : Query) (args : List Atom) : Lower ((Lowered × Option Expr) × List (Atom × Expr)) := do
  let declaration ← require (declarationOf query query.target)
  let (locals, checks) ← lowerArguments (lowerTerm query 96) declaration.domains args
  return (← lowerDeclared (lowerTerm query 96 locals) declaration, checks)

private inductive StructuralDomain where
  | scalar (descriptor : Descriptor)
  | list (element : StructuralDomain)
  | set (element : StructuralDomain)
  | map (key value : StructuralDomain)
  | product (fields : List (List Nat × StructuralDomain))
  | sum (cases : List (List Nat × StructuralDomain))
  | intersection (domains : List StructuralDomain)
  | fieldSet (names : List (List Nat))
  | nonEmptyString
  | stringSet (values : List (List Nat))
  | recursive (body : StructuralDomain)
  | self

private def builtinArguments (query : Query) (index : Nat) (name : String) : Option (List Nat) := do
  let .node "call" [] (callee :: arguments) ← query.terms[index]? | none
  let .builtin linkedName ← query.terms[callee]? | none
  if linkedName == name then some arguments else none

private def isBuiltin (query : Query) (index : Nat) (name : String) : Bool :=
  match query.terms[index]? with
  | some (.builtin actual) => actual == name
  | _ => false

private def binaryArguments (query : Query) (index : Nat) (operator : String) : Option (Nat × Nat) := do
  let .node "binary" [token] [left, right] ← query.terms[index]? | none
  if label token == operator then some (left, right) else none

private def hasEmptyProduct (query : Query) (index : Nat) : Bool :=
  match query.terms[index]? with
  | some (.bind 0 child) =>
    match query.terms[child]? with
    | some (.node "product" [] []) => true
    | _ => false
  | _ => false

private def binderBody (query : Query) (index : Nat) : Option Nat := do
  let .node "binder" [] [scope] ← query.terms[index]? | none
  let .bind 1 body ← query.terms[scope]? | none
  return body

private def isLocal (query : Query) (index slot : Nat) : Bool :=
  match query.terms[index]? with
  | some (.local actual) => actual == slot
  | _ => false

private def isCodeUnitDomain (query : Query) (index : Nat) : Bool :=
  match (lowerTerm query 96 [] index).run 2048 with
  | .ok (.scalar expression, _) =>
    if (expansionRemaining 2048 [(0, expression)]).isNone then false
    else match eval expression with
    | some (.intInterval (some lo) (some hi)) => lo == 0 && hi == 65535
    | _ => false
  | _ => false

private def isUnitsFamily (query : Query) (declaration : Declaration) : Bool := Id.run do
  let [domain] := declaration.domains | return false
  let some [parameter] := builtinArguments query declaration.body "codeUnits" | return false
  if !isBuiltin query domain "String" || !isLocal query parameter 0 then return false
  let some (_, annotation) := declaration.annotation | return true
  let some [element] := builtinArguments query annotation "List" | return false
  return isBuiltin query element "Int" || isCodeUnitDomain query element

private def unitsOfLocal (query : Query) (index slot : Nat) : Bool := Id.run do
  let some (.node "call" [] [callee, parameter]) := query.terms[index]? | return false
  if !isLocal query parameter slot then return false
  if isBuiltin query callee "codeUnits" then return true
  let some (.definition reference) := query.terms[callee]? | return false
  let some declaration := declarationOf query reference | return false
  return isUnitsFamily query declaration

private def nonEmptyStringRule (query : Query) (arguments : List Nat) : Bool := Id.run do
  let [base, predicate] := arguments | return false
  if !isBuiltin query base "String" then return false
  let some body := binderBody query predicate | return false
  let some (left, right) := binaryArguments query body ">" | return false
  let some (.atom (.int 0)) := query.terms[right]? | return false
  let some [units] := builtinArguments query left "cardinality" | return false
  return unitsOfLocal query units 0

private def capturedKeysEquality (query : Query) (index : Nat) : Option Unit := do
  let .node "binary" [operator] [left, right] ← query.terms[index]? | none
  let [record] ← builtinArguments query left "keys" | none
  if label operator == "=" && isLocal query record 0 && isLocal query right 1 then some () else none

/-- Recognize the linked rule Restricted(product end product, r => keys(r) = names).
    Binder slots distinguish the record from the captured set. -/
private def fieldSetFamily (query : Query) (declaration : Declaration) : Option Unit := do
  let [domain] := declaration.domains | none
  let [element] ← builtinArguments query domain "Set" | none
  let .builtin "String" ← query.terms[element]? | none
  let [base, predicate] ← builtinArguments query declaration.body "Restricted" | none
  if declaration.annotation.isSome || !hasEmptyProduct query base then none
  else capturedKeysEquality query (← binderBody query predicate)

private def literalStringSet (query : Query) (index : Nat) : Lower (List (List Nat)) := do
  let .node "set" [] fields ← require query.terms[index]? | throw .formation
  fields.mapM fun field => do
    countTerm
    let .atom (.string name) ← require query.terms[field]? | throw .formation
    return name

private def stringSetRestriction (query : Query) (arguments : List Nat) : Option Nat := do
  let [base, predicate] := arguments | none
  if !isBuiltin query base "String" then none else do
    let body ← binderBody query predicate
    let (value, choices) ← binaryArguments query body "in"
    if isLocal query value 0 then some choices else none

private def fieldSetArgument : Point → Option (List (List Nat))
  | .set fields => fields.mapM fun
    | .atom (.string name) => some name
    | _ => none
  | _ => none

/-- A recursive reference is admitted only after descending into a structural field.
    The slot changes when product fields introduce their own binders. -/
private def lowerStructuralDomain (query : Query) : Nat → Option (Nat × Bool) → Nat → Lower StructuralDomain
  | 0, _, _ => throw .budget
  | depth + 1, scope, index => do
    countTerm
    let lower := lowerStructuralDomain query depth
    let underneath := scope.map (fun (slot, _) => (slot, true))
    let fields := fun bindingCount labels children => do
      if labels.eraseDups.length != labels.length then throw .formation
      let inside := underneath.map (fun (slot, guarded) => (slot + bindingCount, guarded))
      return labels.zip (← children.mapM (lower inside))
    match ← require query.terms[index]? with
    | .atom (.code _) => throw .formation
    | .atom atom => return .scalar (.exact atom)
    | .builtin "Never" => return .scalar .empty
    | .builtin "Int" => return .scalar (.primitive .int)
    | .builtin "Bool" => return .scalar (.primitive .bool)
    | .builtin "String" => return .scalar (.primitive .string)
    | .builtin "Unit" => return .scalar (.exact .unit)
    | .builtin "Null" => return .scalar (.exact .null)
    | .local slot =>
      if scope == some (slot, true) then return .self else throw .formation
    | .definition slot =>
      let declaration ← require (declarationOf query slot)
      if !declaration.domains.isEmpty || declaration.annotation.isSome then throw .formation
      lower none declaration.body
    | .node "call" [] (callee :: arguments) =>
      match ← require query.terms[callee]?, arguments with
      | .builtin "List", [element] => return .list (← lower underneath element)
      | .builtin "Set", [element] => return .set (← lower underneath element)
      | .builtin "Map", [key, value] => return .map (← lower underneath key) (← lower underneath value)
      | .builtin "Intersect", _ :: _ => return .intersection (← arguments.mapM (lower scope))
      | .builtin "Restricted", [_, _] =>
        if nonEmptyStringRule query arguments then return .nonEmptyString
        if let some choices := stringSetRestriction query arguments then
          return .stringSet (← literalStringSet query choices)
        let expression ← require (← lowerTerm query depth [] index).expression
        inspectExpansion [expression]
        let _ ← require (form expression)
        let .intInterval lower upper ← require (eval expression) | throw .formation
        return .scalar (.intInterval lower upper)
      | .definition slot, [argument] =>
        let declaration ← require (declarationOf query slot)
        let _ ← require (fieldSetFamily query declaration)
        return .fieldSet (← literalStringSet query argument)
      | _, _ => throw .formation
    | .node "recursive" [] [binder] =>
      if scope.isSome then throw .formation
      let .bind 1 body ← require query.terms[binder]? | throw .formation
      let .node "sum" _ _ ← require query.terms[body]? | throw .formation
      return .recursive (← lower (some (0, false)) body)
    | .bind count child =>
      let .node "product" labels children ← require query.terms[child]? | throw .formation
      if count != labels.length then throw .formation
      return .product (← fields count labels children)
    | .node "sum" labels children => return .sum (← fields 0 labels children)
    | _ => throw .formation

private def exactFieldNames (names : List (List Nat)) (fields : List (List Nat × Point)) : Bool :=
  let actual := fields.map Prod.fst
  names.all actual.contains && actual.all names.contains

private def productFields : List (List Nat × StructuralDomain) → List (List Nat × Point) →
    Option (List (StructuralDomain × Point))
  | [], _ => some []
  | (label, domain) :: rest, fields => do
    let point ← fields.lookup label
    return (domain, point) :: (← productFields rest fields)

/-- Use a shared work budget as well as a depth bound. A recursive binder retains
    the current point; only a guarded reference returns to its body. -/
private def structuralMember : Nat → Option StructuralDomain → StructuralDomain → Point → Lower Bool
  | 0, _, _, _ => throw .budget
  | depth + 1, binding, domain, point => do
    countTerm
    let member := structuralMember depth binding
    match domain, point with
    | .scalar descriptor, .atom atom => return admits atom descriptor
    | .nonEmptyString, .atom (.string units) => return !units.isEmpty
    | .stringSet values, .atom (.string units) => return values.contains units
    | .list element, .list items | .set element, .set items => items.allM (member element)
    | .map key value, .map entries =>
      entries.allM fun (k, v) => do
        if ← member key k then member value v else pure false
    | .product required, .record fields =>
      let some checks := productFields required fields | return false
      checks.allM fun (requiredDomain, value) => member requiredDomain value
    | .sum cases, .variant label payload =>
      let some target := cases.lookup label | return false
      member target payload
    | .intersection domains, value => domains.allM (fun target => member target value)
    | .fieldSet names, .record fields => return exactFieldNames names fields
    | .recursive body, value => structuralMember depth (some body) body value
    | .self, value =>
      let some body := binding | throw .formation
      member body value
    | _, _ => return false

private def decideStructuralMembership (domain : StructuralDomain) (point : Point) : Except Deferred Bool :=
  (structuralMember 384 none domain point).run 2048 |>.map Prod.fst

theorem productMembershipFields (required : List (List Nat × StructuralDomain))
    (fields : List (List Nat × Point)) :
    (productFields required fields).isSome = true ↔
      ∀ entry ∈ required, ∃ point, fields.lookup entry.1 = some point := by
  induction required with
  | nil => simp [productFields]
  | cons entry rest ih =>
    rcases entry with ⟨label, domain⟩
    cases h : fields.lookup label with
    | none => simp [productFields, h]
    | some point =>
      cases tail : productFields rest fields <;> simpa [productFields, h, tail] using ih

theorem fieldSetMembershipNames (names : List (List Nat)) (fields : List (List Nat × Point)) :
    exactFieldNames names fields = true ↔ ∀ name, name ∈ names ↔ name ∈ fields.map Prod.fst := by
  simp only [exactFieldNames, Bool.and_eq_true, List.all_eq_true, List.contains_iff_mem]
  constructor
  · intro ⟨included, complete⟩ name
    exact ⟨included name, complete name⟩
  · intro h
    exact ⟨fun name => (h name).mp, fun name => (h name).mpr⟩

theorem stringSetMembership (depth : Nat) (values : List (List Nat)) (units : List Nat) :
    structuralMember (depth + 1) none (.stringSet values) (.atom (.string units)) =
      (do countTerm; pure (decide (units ∈ values))) := by
  have comparison : values.contains units = decide (units ∈ values) := by
    apply Bool.eq_iff_iff.mpr
    rw [List.contains_iff_mem, decide_eq_true_eq]
  change (do countTerm; pure (values.contains units)) = _
  rw [comparison]

theorem recursiveMembershipReusesBinder (depth : Nat) (body : StructuralDomain) (value : Point) :
    structuralMember (depth + 1) none (.recursive body) value =
      (do countTerm; structuralMember depth (some body) body value) := rfl

theorem recursiveMembershipExhausts :
    structuralMember 0 binding domain point = throw .budget := rfl

private def checkStructuralMembership (query : Query) : Except Deferred Result := do
  let some point := query.point | throw .formation
  let some declaration := declarationOf query query.target | throw .formation
  let domain ← match query.args with
    | [] =>
      if !declaration.domains.isEmpty || declaration.annotation.isSome then throw .formation
      let (domain, _) ← (lowerStructuralDomain query 96 none declaration.body).run 2048
      match domain with
      | .scalar (.intInterval _ _) => pure domain
      | .scalar _ => throw .formation
      | _ => pure domain
    | [argument] =>
      let some () := fieldSetFamily query declaration | throw .formation
      let some names := fieldSetArgument argument | return .rejected
      pure (.fieldSet names)
    | _ => throw .formation
  return .scalar (if ← decideStructuralMembership domain point then .truth else .falsity)

private def encodeUnits (units : List Nat) : List Point :=
  units.map (fun unit => .atom (.int (Int.ofNat unit)))

private def decodeUnit : Point → Option Nat
  | .atom (.int unit) => if 0 ≤ unit ∧ unit ≤ 65535 then some unit.toNat else none
  | _ => none

private def decodeUnits (points : List Point) : Option (List Nat) :=
  points.mapM decodeUnit

theorem codeUnitsRoundTrip (units : List Nat) (bounded : units.all (· ≤ 65535) = true) :
    decodeUnits (encodeUnits units) = some units := by
  induction units with
  | nil => rfl
  | cons unit rest ih =>
    simp only [List.all_cons, Bool.and_eq_true, decide_eq_true_eq] at bounded
    have inRange : 0 ≤ (Int.ofNat unit) ∧ (Int.ofNat unit) ≤ 65535 :=
      ⟨Int.ofNat_nonneg _, Int.ofNat_le.mpr bounded.1⟩
    have decoded : decodeUnit (.atom (.int (Int.ofNat unit))) = some unit := by
      rw [decodeUnit, if_pos inRange]
      rfl
    change List.mapM decodeUnit (.atom (.int (Int.ofNat unit)) :: encodeUnits rest) = _
    rw [List.mapM_cons, decoded]
    change (do
      let others ← decodeUnits (encodeUnits rest)
      pure (unit :: others)) = some (unit :: rest)
    rw [ih bounded.2]
    rfl

private inductive UnitConversion where
  | toList | toString

private def unitConversion (query : Query) (body : Nat) : Option UnitConversion := do
  let .node "call" [] [callee, argument] ← query.terms[body]? | none
  let .local 0 ← query.terms[argument]? | none
  match query.terms[callee]? with
  | some (.builtin "codeUnits") => some .toList
  | some (.builtin "fromCodeUnits") => some .toString
  | _ => none

private def conversionDomain (conversion : UnitConversion) : StructuralDomain → Bool :=
  match conversion with
  | .toList => fun
    | .scalar (.primitive .string) | .scalar (.exact (.string _)) => true
    | _ => false
  | .toString => fun
    | .list (.scalar (.primitive .int)) | .list (.scalar (.exact (.int _)))
    | .list (.scalar (.intInterval _ _)) | .list (.scalar .empty) => true
    | _ => false

private def applyUnitConversion (conversion : UnitConversion) (point : Point) : Except Deferred (Option Point) :=
  match conversion, point with
  | .toList, .atom (.string units) =>
    if units.length > 100000 then .error .budget else .ok (some (.list (encodeUnits units)))
  | .toString, .list elements =>
    .ok ((decodeUnits elements).map (fun units => .atom (.string units)))
  | _, _ => .ok none

private def checkUnitConversion (query : Query) : Except Deferred Result := do
  let [argument] := query.args | throw .formation
  let some declaration := declarationOf query query.target | throw .formation
  let [parameter] := declaration.domains | throw .formation
  let some conversion := unitConversion query declaration.body | throw .formation
  let (domain, remaining) ← (lowerStructuralDomain query 96 none parameter).run 2048
  if !conversionDomain conversion domain then return .scalar .invalid
  let resultDomain ← match declaration.annotation with
    | none => pure none
    | some (_, index) =>
      some <$> Prod.fst <$> (lowerStructuralDomain query 96 none index).run remaining
  if !(← decideStructuralMembership domain argument) then return .rejected
  let some result ← applyUnitConversion conversion argument | return .scalar .invalid
  if query.kind == .contract then
    let some expected := resultDomain | return .scalar .invalid
    return .pointContract result (← decideStructuralMembership expected result)
  match result with
  | .atom atom => return .scalar (.exact atom)
  | _ => return .point result

private def cardinalityOfLocal (query : Query) (index slot : Nat) : Bool :=
  match builtinArguments query index "cardinality" with
  | some [target] => isLocal query target slot
  | _ => false

private def isIndexBuilder (query : Query) (index : Nat) : Bool := Id.run do
  let some (.node "binder" [] [scope]) := query.terms[index]? | return false
  let some (.bind 2 body) := query.terms[scope]? | return false
  let some (accumulator, singleton) := binaryArguments query body "union" | return false
  let some (.node "set" [] [item]) := query.terms[singleton]? | return false
  return isLocal query accumulator 0 && isLocal query item 1

private def isDecodedLocal (query : Query) (index slot : Nat) : Bool :=
  match builtinArguments query index "El" with
  | some [type] => isLocal query type slot
  | _ => false

private def isGenericList (query : Query) (levelDomain list : Nat) : Bool :=
  isBuiltin query levelDomain "U₀" &&
    match builtinArguments query list "List" with
    | some [element] => isDecodedLocal query element 0
    | _ => false

/-- Recognize the linked construction of the zero-based indices of a list. -/
private def isIndicesFamily (query : Query) (declaration : Declaration) : Bool := Id.run do
  let [levelDomain, list] := declaration.domains | return false
  if !isGenericList query levelDomain list then return false
  let some (true, annotation) := declaration.annotation | return false
  let some [annotationType] := builtinArguments query annotation "Set" | return false
  let some [count, initial, step] := builtinArguments query declaration.body "repeat" | return false
  let some (.node "set" [] []) := query.terms[initial]? | return false
  return isBuiltin query annotationType "Int" && cardinalityOfLocal query count 0 &&
    isIndexBuilder query step

private def collectionBinding (query : Query) (index : Nat) (kind : String) : Option (Nat × Nat) := do
  let .node "collect" [] [binder] ← query.terms[index]? | none
  let .node "collection-binding" [] [source, scope] ← query.terms[binder]? | none
  let .bind 1 body ← query.terms[scope]? | none
  let .node yieldKind [] [element] ← query.terms[body]? | none
  if yieldKind == kind then some (source, element) else none

private def isToSetFamily (query : Query) (declaration : Declaration) : Bool := Id.run do
  let [levelDomain, list] := declaration.domains | return false
  let some (true, annotation) := declaration.annotation | return false
  let some [annotationType] := builtinArguments query annotation "Set" | return false
  let some (source, value) := collectionBinding query declaration.body "yield-set" | return false
  return isGenericList query levelDomain list && isDecodedLocal query annotationType 1 &&
    isLocal query source 0 && isLocal query value 0

private def countFilter (query : Query) (index : Nat) : Bool := Id.run do
  let some (.node "collect" [] [binder]) := query.terms[index]? | return false
  let some (.node "collection-binding" [] [source, scope]) := query.terms[binder]? | return false
  let some (.bind 1 body) := query.terms[scope]? | return false
  let some (.node "where" [] [condition, yielding]) := query.terms[body]? | return false
  let some (item, target) := binaryArguments query condition "=" | return false
  let some (.node "yield-list" [] [value]) := query.terms[yielding]? | return false
  return isLocal query source 1 && isLocal query item 0 && isLocal query target 1 && isLocal query value 0

private def isCountFamily (query : Query) (declaration : Declaration) : Bool := Id.run do
  let [levelDomain, list, target] := declaration.domains | return false
  let some (true, annotation) := declaration.annotation | return false
  let some [collection] := builtinArguments query declaration.body "cardinality" | return false
  return isGenericList query levelDomain list && isDecodedLocal query target 1 &&
    isBuiltin query annotation "Int" && countFilter query collection

theorem scalarSetConversionMembership (atom : Atom) (items : List Atom) :
    atom ∈ UnvibeFinite.unique items ↔ atom ∈ items :=
  UnvibeFinite.memUnique _ _

private def scalarCollectionArguments (quote list : Point) : Except Deferred (Option (Descriptor × List Atom)) :=
  match quote, list with
  | .quoteReference _ _ _ _ _ _ _ _, _ => .error .structured
  | .atom (.code descriptor), .list values =>
    if descriptor.level != 0 then .ok none
    else do
      let domain := codeDescriptor descriptor
      let admitted ← decideStructuralMembership (.list (.scalar domain)) (.list values)
      if !admitted then return none
      let some atoms := values.mapM Point.scalarAtom | throw .structured
      return some (domain, atoms)
  | _, _ => .ok none

private def collectionResult (query : Query) (observation : Point) (domain : StructuralDomain) :
    Except Deferred Result :=
  if query.kind == .contract then do
    return .pointContract observation (← decideStructuralMembership domain observation)
  else
    match observation with
    | .atom atom => .ok (.scalar (.exact atom))
    | _ => .ok (.point observation)

private def checkGenericCollection (query : Query) : Except Deferred Result := do
  let some declaration := declarationOf query query.target | throw .formation
  if isCountFamily query declaration then
    let [type, list, candidate] := query.args | throw .formation
    let some (domain, atoms) ← scalarCollectionArguments type list | return .rejected
    let some target := candidate.scalarAtom | return .rejected
    if !admits target domain then return .rejected
    let count := (atoms.filter (· == target)).length
    return ← collectionResult query (.atom (.int (Int.ofNat count))) (.scalar (.primitive .int))
  let toSet := isToSetFamily query declaration
  if !toSet && !isIndicesFamily query declaration then throw .formation
  let [type, list] := query.args | throw .formation
  let some (domain, atoms) ← scalarCollectionArguments type list | return .rejected
  if toSet then
    let unique := (UnvibeFinite.unique atoms).map Point.atom
    return ← collectionResult query (.set unique) (.set (.scalar domain))
  let indices := encodeUnits (List.range atoms.length)
  collectionResult query (.set indices) (.set (.scalar (.primitive .int)))

private def prefixIndices (query : Query) (index : Nat) : Bool := Id.run do
  let some (.node "call" [] [callee, type, list]) := query.terms[index]? | return false
  let some (.definition reference) := query.terms[callee]? | return false
  let some declaration := declarationOf query reference | return false
  let some [codeUnit] := builtinArguments query type "Quote" | return false
  return isLocal query list 1 && isIndicesFamily query declaration && isCodeUnitDomain query codeUnit

private def indexesLocal (query : Query) (index list : Nat) : Bool :=
  match query.terms[index]? with
  | some (.node "index" [] [base, slot]) => isLocal query base list && isLocal query slot 0
  | _ => false

private def prefixComparison (query : Query) (index : Nat) : Bool := Id.run do
  let some (.node "forall" [] [binder]) := query.terms[index]? | return false
  let some (.node "collection-binding" [] [source, scope]) := query.terms[binder]? | return false
  let some (.bind 1 body) := query.terms[scope]? | return false
  let some (left, right) := binaryArguments query body "=" | return false
  return prefixIndices query source && indexesLocal query left 2 && indexesLocal query right 1

private def letParts (query : Query) (index : Nat) : Option (Nat × Nat) := do
  let .node "let" [] [value, scope] ← query.terms[index]? | none
  let .bind 1 body ← query.terms[scope]? | none
  return (value, body)

private def prefixFamily (query : Query) (declaration : Declaration) : Bool := Id.run do
  let [first, second] := declaration.domains | return false
  if declaration.annotation.isSome || !isBuiltin query first "String" || !isBuiltin query second "String" then
    return false
  let some (candidate, rest) := letParts query declaration.body | return false
  let some (text, decision) := letParts query rest | return false
  let some (.node "if" [] [test, failure, comparison]) := query.terms[decision]? | return false
  let some (prefixLength, textLength) := binaryArguments query test ">" | return false
  return unitsOfLocal query candidate 1 && unitsOfLocal query text 1 &&
    cardinalityOfLocal query prefixLength 1 && cardinalityOfLocal query textLength 0 &&
    isBuiltin query failure "Never" && prefixComparison query comparison

theorem prefixUsesCodeUnits (candidate text : List Nat) :
    candidate.isPrefixOf text = true ↔ candidate = text.take candidate.length :=
  List.isPrefixOf_iff_prefix.trans List.prefix_iff_eq_take

theorem nonEmptyStringHasCodeUnits (depth : Nat) (units : List Nat) :
    structuralMember (depth + 1) none .nonEmptyString (.atom (.string units)) =
      (do countTerm; pure (!units.isEmpty)) := rfl

private def checkPrefix (query : Query) : Except Deferred Result := do
  let some declaration := declarationOf query query.target | throw .formation
  if !prefixFamily query declaration then throw .formation
  let [.atom (.string candidate), .atom (.string text)] := query.args | return .rejected
  if candidate.length > 100000 || text.length > 100000 then throw .budget
  return .scalar (if candidate.isPrefixOf text then .truth else .falsity)

private inductive PointReading where
  | literal (atom : Atom)
  | projection (slot : Nat) (path : List (List Nat))

private def readOperand (query : Query) : Nat → Nat → Lower PointReading
  | 0, _ => throw .budget
  | depth + 1, index => do
    countTerm
    match ← require query.terms[index]? with
    | .atom (.code _) => throw .formation
    | .atom atom => return .literal atom
    | .local slot => return .projection slot []
    | .node "projection" [field] [base] =>
      let .projection slot reversed ← readOperand query depth base | throw .formation
      return .projection slot (field :: reversed)
    | _ => throw .formation

private def projectedDomain : List (List Nat) → StructuralDomain → Option StructuralDomain
  | [], domain => some domain
  | field :: rest, .product fields => do
    projectedDomain rest (← fields.lookup field)
  | _ :: _, _ => none

private def projectedPoint : List (List Nat) → Point → Option Point
  | [], point => some point
  | field :: rest, .record fields => do
    projectedPoint rest (← fields.lookup field)
  | _ :: _, _ => none

theorem projectionFollowsExactField (name : List Nat) (fields : List (List Nat × Point))
    (path : List (List Nat)) (selected : Point) :
    projectedPoint (name :: path) (.record fields) = some selected ↔
      ∃ value, fields.lookup name = some value ∧ projectedPoint path value = some selected := by
  cases h : fields.lookup name <;> simp [projectedPoint, h]

private def readingDomain (domains : Array StructuralDomain) : PointReading → Option StructuralDomain
  | .literal atom => some (.scalar (.exact atom))
  | .projection slot reversed => do
    projectedDomain reversed.reverse (← domains[slot]?)

private def readPoint (arguments : Array Point) : PointReading → Option Point
  | .literal atom => some (.atom atom)
  | .projection slot reversed => do
    projectedPoint reversed.reverse (← arguments[slot]?)

private def scalarReading : StructuralDomain → Bool
  | .scalar _ | .nonEmptyString | .stringSet _ => true
  | _ => false

private inductive ProjectionJudgment where
  | value (operand : PointReading)
  | equal (left right : PointReading) (negated : Bool)
  | inSet (candidate collection : PointReading) (negated : Bool)

private def formProjectionJudgment (query : Query) (domains : Array StructuralDomain) (body : Nat) :
    Lower ProjectionJudgment := do
  let read := fun index => do
    let operand ← readOperand query 96 index
    return (operand, ← require (readingDomain domains operand))
  match query.kind with
  | .point | .contract =>
    let (operand, domain) ← read body
    if !scalarReading domain then throw .formation
    return .value operand
  | .truth =>
    let .node "binary" [operator] [left, right] ← require query.terms[body]? | throw .formation
    let op := label operator
    let (first, firstDomain) ← read left
    let (second, secondDomain) ← read right
    if !scalarReading firstDomain then throw .formation
    if (op == "=" || op == "!=") && scalarReading secondDomain then
      return .equal first second (op == "!=")
    if op == "in" || op == "not in" then
      let .set element := secondDomain | throw .formation
      if scalarReading element then return .inSet first second (op == "not in")
    throw .formation
  | .member => throw .formation

private def checkStructuralArguments (query : Query) (declaration : Declaration) :
    Except Deferred (ProjectionJudgment × Option StructuralDomain × Bool) :=
  (do
    let lower := lowerStructuralDomain query 96 none
    let domains ← declaration.domains.mapM lower
    let plan ← formProjectionJudgment query domains.reverse.toArray declaration.body
    let annotation ← declaration.annotation.mapM fun (_, index) => lower index
    let valid ← (domains.zip query.args).allM fun (domain, point) => structuralMember 384 none domain point
    return (plan, annotation, valid) : Lower (ProjectionJudgment × Option StructuralDomain × Bool)).run 2048 |>.map Prod.fst

private def checkPointProjection (query : Query) : Except Deferred Result := do
  let some declaration := declarationOf query query.target | throw .formation
  if declaration.domains.isEmpty || declaration.domains.length != query.args.length ||
      (query.kind == .truth && declaration.annotation.isSome) then throw .formation
  let (plan, annotation, admitted) ← checkStructuralArguments query declaration
  if !admitted then return .rejected
  let read := readPoint query.args.reverse.toArray
  match plan with
  | .value operand =>
    let some (.atom atom) := read operand | throw .formation
    if query.kind == .contract then
      let some domain := annotation | return .scalar .invalid
      return .contract atom (← decideStructuralMembership domain (.atom atom))
    return .scalar (.exact atom)
  | .equal left right negated =>
    let some (.atom first) := read left | throw .formation
    let some (.atom second) := read right | throw .formation
    return .scalar (if (decide (first = second)) != negated then .truth else .falsity)
  | .inSet candidate collection negated =>
    let some (.atom atom) := read candidate | throw .formation
    let some (.set items) := read collection | throw .formation
    let found := items.any (fun point => point.scalarAtom == some atom)
    return .scalar (if found != negated then .truth else .falsity)

/-- Check argument domains in declaration order before judging the body. -/
private def evaluateLinked (query : Query) : Except Deferred Result :=
  match query.args.mapM Point.scalarAtom with
  | none => .error .structured
  | some args => do
    let (((lowered, annotation), checks), _) ← (lowerEntry query args).run 2048
    let expansion := (0, lowered.initializer) :: checks.map (fun entry => (0, entry.2))
    if (expansionRemaining 2048 expansion).isNone then throw .budget
    match admit checks with
    | .admitted => judgePlan query lowered annotation
    | .invalid => return .scalar .invalid
    | .undefined => return .scalar .undefined
    | .rejected => return .rejected

def evaluate (query : Query) : Except Deferred Result :=
  let original := evaluateLinked query
  let recover := fun (result : Except Deferred Result) => match result with
    | .error .formation => original
    | result => result
  let projectIfOpen := fun (result : Except Deferred Result) => match result with
    | .error .formation => recover (checkPointProjection query)
    | result => result
  match original with
  | .error .formation | .error .structured =>
    match query.kind with
    | .member => recover (checkStructuralMembership query)
    | .point | .contract =>
      match checkGenericCollection query with
      | .error .formation => projectIfOpen (checkUnitConversion query)
      | result => result
    | .truth => projectIfOpen (checkPrefix query)
  | .error .callAdmission =>
    if query.kind == .truth then recover (checkPrefix query) else original
  | result => result

theorem scalarRouteKeepsStructuredArgumentsOpen (query : Query)
    (h : query.args.mapM Point.scalarAtom = none) :
    evaluateLinked query = .error .structured := by
  simp [evaluateLinked, h]

theorem scalarMembershipKeepsStructuredInputOpen (query : Query) (point : Point)
    (present : query.point = some point) (structured : point.scalarAtom = none) :
    membershipPoint query = .error .structured := by
  cases point <;> simp_all [membershipPoint, Point.scalarAtom]

theorem nearestLocal (initializer : Expr) (locals : List Expr) :
    (initializer :: locals)[0]? = some initializer := rfl

theorem enclosingLocal (initializer : Expr) (locals : List Expr) (slot : Nat) :
    (initializer :: locals)[slot + 1]? = locals[slot]? := rfl

theorem letFormation (initializer body : Expr) (shape : Shape) :
    form (.checkedLet false initializer body) = some shape ↔
      (∃ initializerShape, form initializer = some initializerShape) ∧ form body = some shape := by
  cases h : form initializer <;> simp [form, h]

theorem letDenotation (pointOnly : Bool) (initializer body : Expr) {value : Option Descriptor} :
    Denotes (.checkedLet pointOnly initializer body) value ↔
      (Denotes initializer none ∧ value = none) ∨
      (∃ point : Descriptor, Denotes initializer (some point) ∧ Denotes body value) := by
  constructor
  · intro h
    cases h with
    | checkedLetDefined initializerDenotes bodyDenotes => exact .inr ⟨_, initializerDenotes, bodyDenotes⟩
    | checkedLetUndefined initializerDenotes => exact .inl ⟨initializerDenotes, rfl⟩
  · intro h
    rcases h with ⟨initializerDenotes, rfl⟩ | ⟨_, initializerDenotes, bodyDenotes⟩
    · exact .checkedLetUndefined initializerDenotes
    · exact .checkedLetDefined initializerDenotes bodyDenotes

theorem recordFormation (fields : List Expr) :
    form (recordGuard fields) = some (.point .unit) ↔
      ∀ field ∈ fields, ∃ shape, form field = some shape ∧ pointShape shape = true := by
  induction fields with
  | nil => simp [recordGuard, form, Atom.sort]
  | cons field rest h =>
    cases shape : form field with
    | none => simp [recordGuard, form, shape]
    | some shapeValue =>
      cases point : pointShape shapeValue <;> simp [recordGuard, form, shape, point, h]

theorem recordDenotation (fields : List Expr) :
    eval (recordGuard fields) = some (.exact .unit) ↔
      ∀ field ∈ fields, (eval field).isSome = true := by
  induction fields with
  | nil => simp [recordGuard, eval]
  | cons field rest h =>
    cases fieldValue : eval field <;> simp [recordGuard, eval, fieldValue, h]

theorem projectionOfDefinedRecord (fields : List Expr) (selected : Expr)
    (defined : ∀ field ∈ fields, (eval field).isSome = true) :
    eval (.checkedLet false (recordGuard fields) selected) = eval selected := by
  rw [eval, (recordDenotation fields).2 defined]

theorem projectionOfUndefinedRecord {fields : List Expr} {field : Expr} (selected : Expr)
    (member : field ∈ fields) (undefined : eval field = none) :
    eval (.checkedLet false (recordGuard fields) selected) = none := by
  induction fields with
  | nil => simp at member
  | cons first rest h =>
    rcases List.mem_cons.mp member with rfl | inRest
    · simp [recordGuard, eval, undefined]
    · cases firstValue : eval first with
      | none => simp [recordGuard, eval, firstValue]
      | some value =>
        simp only [recordGuard, eval, firstValue]
        exact h inRest

end UnvibeGeneral
