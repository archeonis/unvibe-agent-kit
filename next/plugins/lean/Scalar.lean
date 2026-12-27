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
  | int | bool | string | unit | null
  deriving DecidableEq, Repr

inductive Atom where
  | int (value : Int)
  | bool (value : Bool)
  | string (codeUnits : List Nat)
  | unit | null
  deriving DecidableEq, Repr

def Atom.sort : Atom → ScalarSort
  | .int _ => .int
  | .bool _ => .bool
  | .string _ => .string
  | .unit => .unit
  | .null => .null

inductive Descriptor where
  | exact (value : Atom)
  | primitive (sort : ScalarSort)
  | empty
  deriving DecidableEq, Repr

inductive Unary where
  | negate | not
  deriving DecidableEq, Repr

inductive Binary where
  | add | sub | mul | concat
  | eq | ne | lt | le | gt | ge | member | notMember
  | and | or | implies | iff
  deriving DecidableEq, Repr

inductive Expr where
  | literal (value : Atom)
  | primitive (sort : ScalarSort)
  | empty
  | unary (op : Unary) (arg : Expr)
  | binary (op : Binary) (left right : Expr)
  | ite (condition yes no : Expr)
  | lookup (items : List Atom) (index : Expr)
  deriving Repr

inductive Shape where
  | point (sort : ScalarSort)
  | domain (sort : ScalarSort)
  | truth
  deriving DecidableEq, Repr

private def truthShape : Shape → Bool
  | .point .unit | .domain .unit | .truth => true
  | _ => false

private def pointShape : Shape → Bool
  | .point _ => true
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

def form : Expr → Option Shape
  | .literal v => some (.point v.sort)
  | .primitive s => some (primitiveShape s)
  | .empty => some .truth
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

def eval : Expr → Option Descriptor
  | .literal v => some (.exact v)
  | .primitive s => some (primitiveValue s)
  | .empty => some .empty
  | .unary op e => unaryValue op (eval e)
  | .binary op a b => binaryValue op (eval a) (eval b)
  | .ite c a b =>
    match truthOf (eval c) with
    | .yes => eval a
    | .no => eval b
    | .unknown => none
  | .lookup items key => lookupValue items (eval key)

inductive Denotes : Expr → Option Descriptor → Prop where
  | literal (v : Atom) : Denotes (.literal v) (some (.exact v))
  | primitive (s : ScalarSort) : Denotes (.primitive s) (some (primitiveValue s))
  | empty : Denotes .empty (some .empty)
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

theorem evalSound (expression : Expr) : Denotes expression (eval expression) := by
  induction expression with
  | literal v => exact .literal v
  | primitive s => exact .primitive s
  | empty => exact .empty
  | unary _ _ h => exact .unary h
  | binary _ _ _ l r => exact .binary l r
  | lookup _ _ h => exact .lookup h
  | ite c _ _ hc ha hb =>
    cases h : truthOf (eval c) with
    | yes => simpa [eval,h] using Denotes.iteYes hc h ha
    | no => simpa [eval,h] using Denotes.iteNo hc h hb
    | unknown => simpa [eval,h] using Denotes.iteUnknown hc h

theorem evalComplete {e : Expr} {r : Option Descriptor} (derivation : Denotes e r) : eval e = r := by
  induction derivation with
  | literal _ | primitive _ | empty => rfl
  | unary _ h => rw [eval,h]
  | binary _ _ hl hr => rw [eval,hl,hr]
  | lookup _ h => rw [eval,h]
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

def judge (judgment : Judgment) (expression : Expr) : Outcome :=
  match judgment, form expression with
  | .point, some (.point _) =>
    match eval expression with
    | some (.exact value) => .exact value
    | _ => .undefined
  | .truth, some shape =>
    if truthShape shape then
      match truthOf (eval expression) with
      | .yes => .truth
      | .no => .falsity
      | .unknown => .undefined
    else .invalid
  | _, _ => .invalid

end UnvibeScalar
