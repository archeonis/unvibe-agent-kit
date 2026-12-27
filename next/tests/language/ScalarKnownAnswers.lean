import Scalar

open UnvibeScalar

-- These four tables list full independent expected results in F, U, T order.
def inputs : List Truth := [.no, .unknown, .yes]
def pairs := inputs.flatMap fun p => inputs.map fun q => (p,q)
example : inputs.map Truth.neg = [.yes,.unknown,.no] := by decide
example : pairs.map (fun (p,q) => p.and q) =
  [.no,.no,.no,.no,.unknown,.unknown,.no,.unknown,.yes] := by decide
example : pairs.map (fun (p,q) => p.or q) =
  [.no,.unknown,.yes,.unknown,.unknown,.yes,.yes,.yes,.yes] := by decide
example : pairs.map (fun (p,q) => p.implies q) =
  [.yes,.yes,.yes,.unknown,.unknown,.yes,.no,.unknown,.yes] := by decide
example : pairs.map (fun (p,q) => p.iff q) =
  [.yes,.unknown,.no,.unknown,.unknown,.unknown,.no,.unknown,.yes] := by decide

private def integer (value : Int) : Expr := .literal (.int value)
private def truth : Expr := .literal .unit
private def falsity : Expr := .empty
private def undefinedTruth : Expr := .lookup [.unit] (integer 3)

example : judge .point (.binary .add (integer 9007199254740993) (integer 7)) =
  .exact (.int 9007199254741000) := by decide
example : judge .truth (.binary .eq (integer 9007199254740993) (integer 9007199254740992)) =
  .falsity := by decide
example : judge .truth (.binary .eq (.literal (.bool true)) truth) = .falsity := by decide
example : judge .truth (.binary .eq (.primitive .unit) truth) = .truth := by decide
example : judge .truth (.binary .eq (.primitive .null) (.literal .null)) = .truth := by decide
example : judge .truth (.binary .eq (.literal (.string [55357,56960])) (.literal (.string [55357,56960]))) =
  .truth := by decide
example : judge .truth (.binary .member (integer (-10)) (.primitive .int)) = .truth := by decide
example : judge .truth (.binary .member truth (.primitive .int)) = .falsity := by decide
example : judge .truth (.binary .member (integer 4) (integer 4)) = .truth := by decide
example : judge .truth (.binary .and undefinedTruth falsity) = .falsity := by decide
example : judge .truth (.binary .or undefinedTruth truth) = .truth := by decide
example : judge .truth (.binary .and undefinedTruth truth) = .undefined := by decide
example : judge .truth (.literal (.bool true)) = .invalid := by decide
example : judge .point (.ite truth (integer 5) (.literal (.bool false))) = .invalid := by decide
example : Denotes (.binary .and undefinedTruth truth) none := evalSound _

#print axioms UnvibeScalar.evalSound
#print axioms UnvibeScalar.evalComplete

private def window : Expr :=
  .binary .and (.binary .ge (.bound 2) (.bound 0)) (.binary .le (.bound 2) (.bound 1))

example : restrictedMember [2,5] (.int 3) window = .truth := by decide
example : restrictedMember [5,2] (.int 3) window = .falsity := by decide
example : restrictedMember [2,5] (.bool true) window = .falsity := by decide
example : restrictedMember [2] (.int 4)
    (.binary .eq (.lookup [.int 0,.int 1] (.binary .sub (.bound 1) (.bound 0))) (integer 0)) = .undefined := by decide
example : restrictedMember [2] (.int 3) (.binary .add (.bound 0) (.bound 1)) = .invalid := by decide
example : restrictedMember [2] (.int 3) (.binary .eq (.bound 0) (.bound 2)) = .invalid := by decide

#print axioms UnvibeScalar.substituteNewBinder
#print axioms UnvibeScalar.substituteCapturedBinder
#print axioms UnvibeScalar.restrictionFormationIndependent
#print axioms UnvibeScalar.restrictedMemberDenotation

private def quoteInt : Expr := .quote (.primitive .int)
private def quoteUniverse : Expr := .quote (.universe 0)

example : judge .point quoteInt = .exact (.code (.primitive .int)) := by decide
example : judge .truth (.binary .eq quoteInt (.quote (.primitive .string))) = .falsity := by decide
example : judge .point (.el (.quote (integer 7))) = .exact (.int 7) := by decide
example : judge .point (.el (integer 7)) = .invalid := by decide
example : judge .truth (.binary .member quoteInt (.universe 0)) = .truth := by decide
example : judge .truth (.binary .member quoteUniverse (.universe 0)) = .falsity := by decide
example : judge .truth (.binary .member quoteUniverse (.universe 1)) = .truth := by decide
example : judge .point (.requireUniverse 0 quoteUniverse (integer 7)) = .invalid := by decide

#print axioms UnvibeScalar.elQuoteRoundTrip
#print axioms UnvibeScalar.universeClassifiesByLevel
#print axioms UnvibeScalar.quotingRaisesLevel
#print axioms UnvibeScalar.quotationShapeLevel
#print axioms UnvibeScalar.universeArgumentFormation

private def edge (first second : Int) : UnvibeFinite.Edge := (.int first,.int second)

example : UnvibeFinite.compose [edge 1 7,edge 1 8] [edge 7 4,edge 8 4] =
  [.pair (.int 1) (.int 4)] := by decide

example : UnvibeFinite.compose [edge 1 7] [edge 8 4] = [] := by decide
example : UnvibeFinite.compose [] [edge 7 4] = [] := by decide

example : UnvibeFinite.relationView .domain [edge 1 4,edge 1 5] = [.scalar (.int 1)] := by decide
example : UnvibeFinite.relationView .converse [edge 1 4] = [.pair (.int 4) (.int 1)] := by decide

#print axioms UnvibeFinite.memUnion
#print axioms UnvibeFinite.memIntersection
#print axioms UnvibeFinite.memDifference
#print axioms UnvibeFinite.memCompose
#print axioms UnvibeFinite.memRelationView

private def increment : Expr := .binary .add (integer 1) (.bound 0)
private def partialStep : Expr := .lookup [.int 7] (.bound 0)

example : UnvibeRecursive.check (.fold (integer 0) increment truth 3) = .value 3 := by decide
example : UnvibeRecursive.check (.fold (integer 2) partialStep truth 1) = .undefined := by decide
example : UnvibeRecursive.check (.fold (integer 0) increment truth 64) = .value 64 := by decide
example : UnvibeRecursive.check (.fold (integer 0) increment truth 65) = .budget := by decide
example : UnvibeRecursive.check (.fold (integer 0) increment (integer 1) 3) = .invalid := by decide
example : UnvibeRecursive.check .nondecreasing = .invalidRecursion := by decide

#print axioms UnvibeRecursive.foldDenotes
#print axioms UnvibeRecursive.foldDeterminate
#print axioms UnvibeRecursive.strictSubpointDecreases
#print axioms UnvibeRecursive.stepFormationIndependent
#print axioms UnvibeGeneral.bindClosesExactly
#print axioms UnvibeGeneral.nearestLocal
#print axioms UnvibeGeneral.enclosingLocal
#print axioms UnvibeGeneral.letFormation
#print axioms UnvibeGeneral.letDenotation
#print axioms UnvibeGeneral.recordFormation
#print axioms UnvibeGeneral.recordDenotation
#print axioms UnvibeGeneral.projectionOfDefinedRecord
#print axioms UnvibeGeneral.projectionOfUndefinedRecord
#print axioms UnvibeGeneral.materializePointAtom
#print axioms UnvibeGeneral.materializePointRecord
#print axioms UnvibeGeneral.argumentsAdmitted
#print axioms UnvibeGeneral.exactActualAgrees
#print axioms UnvibeGeneral.annotationValue
#print axioms UnvibeGeneral.annotationFormation
#print axioms UnvibeGeneral.pointContractAgrees
#print axioms UnvibeGeneral.descriptorInclusionSound
#print axioms UnvibeGeneral.descriptorCounterexampleSound
#print axioms UnvibeGeneral.selectedControlBranch
#print axioms UnvibeGeneral.alternateControlBranch
#print axioms UnvibeGeneral.unknownControlCondition
#print axioms UnvibeGeneral.controlledBranchesForm
#print axioms UnvibeGeneral.intervalInclusionSound
#print axioms UnvibeGeneral.intervalPredicateAgrees
#print axioms UnvibeGeneral.intersectBoundAgrees
#print axioms UnvibeGeneral.intersectBoundsAgree
#print axioms UnvibeGeneral.lowerRayPredicateAgrees
#print axioms UnvibeGeneral.upperRayPredicateAgrees

namespace UnvibeFiniteQuantifier

open UnvibeScalar

set_option autoImplicit false

theorem andAssoc (p q r : Truth) : (p.and q).and r = p.and (q.and r) := by
  cases p <;> cases q <;> cases r <;> decide

theorem orAssoc (p q r : Truth) : (p.or q).or r = p.or (q.or r) := by
  cases p <;> cases q <;> cases r <;> decide

theorem andIdentity (p : Truth) : Truth.yes.and p = p := by cases p <;> decide
theorem orIdentity (p : Truth) : Truth.no.or p = p := by cases p <;> decide

theorem allAppend (left right : List Truth) :
    (left ++ right).foldr Truth.and .yes =
      (left.foldr Truth.and .yes).and (right.foldr Truth.and .yes) := by
  induction left with
  | nil => simp [andIdentity]
  | cons p rest hypothesis => simp [hypothesis, andAssoc]

theorem anyAppend (left right : List Truth) :
    (left ++ right).foldr Truth.or .no =
      (left.foldr Truth.or .no).or (right.foldr Truth.or .no) := by
  induction left with
  | nil => simp [orIdentity]
  | cons p rest hypothesis => simp [hypothesis, orAssoc]

theorem allFalse (values : List Truth) :
    values.foldr Truth.and .yes = .no ↔ Truth.no ∈ values := by
  induction values with
  | nil => simp
  | cons value rest hypothesis =>
    cases value <;> cases observation : rest.foldr Truth.and .yes <;>
      simp_all [Truth.and]

theorem anyTrue (values : List Truth) :
    values.foldr Truth.or .no = .yes ↔ Truth.yes ∈ values := by
  induction values with
  | nil => simp
  | cons value rest hypothesis =>
    cases value <;> cases observation : rest.foldr Truth.or .no <;>
      simp_all [Truth.or]

example : ([.unknown,.no] : List Truth).foldr Truth.and .yes = .no := by decide
example : ([.unknown,.yes] : List Truth).foldr Truth.or .no = .yes := by decide
example : ([.unknown,.yes] : List Truth).foldr Truth.and .yes = .unknown := by decide

end UnvibeFiniteQuantifier
