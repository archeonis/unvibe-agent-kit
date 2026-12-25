namespace UnvibeReference

inductive Truth where
  | no | yes | unknown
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

def Truth.code : Truth → Nat
  | .no => 0
  | .yes => 1
  | .unknown => 2

def truth (b : Bool) : Truth := if b then .yes else .no
def pointEq (x y : Option Int) : Truth :=
  match x, y with
  | some a, some b => truth (a == b)
  | _, _ => .unknown

def member (domain : Int → Truth) (x : Option Int) : Truth :=
  match x with
  | some a => domain a
  | none => .unknown

def inclusionAt (source target : Truth) : Truth :=
  match source with
  | .no => .yes
  | .yes => target
  | .unknown => .unknown

def included (xs : List Int) (a b : Int → Truth) : Truth :=
  xs.foldr (fun x result => (inclusionAt (a x) (b x)).and result) .yes

inductive Reachable (initial : Int → Prop) (next : Int → Int → Prop) : Int → Prop where
  | start {state} : initial state → Reachable initial next state
  | step {before after} : Reachable initial next before → next before after → Reachable initial next after

theorem safety (initial invariant : Int → Prop) (next : Int → Int → Prop)
    (base : ∀ s, initial s → invariant s)
    (preservation : ∀ s t, invariant s → next s t → invariant t) :
    ∀ s, Reachable initial next s → invariant s := by
  intro s reachable
  induction reachable with
  | start initialized => exact base _ initialized
  | step _ advanced inductionHypothesis => exact preservation _ _ inductionHypothesis advanced

end UnvibeReference
