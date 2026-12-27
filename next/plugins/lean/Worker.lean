import Lean
import Scalar

open Lean UnvibeScalar

set_option autoImplicit false

private def decodeSort : String → Except String ScalarSort
  | "int" => .ok .int
  | "bool" => .ok .bool
  | "string" => .ok .string
  | "unit" => .ok .unit
  | "null" => .ok .null
  | _ => .error "unknown scalar sort"

private def decodeLevel (digits : String) : Except String Nat :=
  match digits.toNat? with
  | some level => .ok level
  | none => .error "invalid universe level"

private def decodeInteger (json : Json) : Except String Int := do
  let value ← json.getStr?
  match value.toInt? with
  | some integer => return integer
  | none => throw "invalid exact integer"

private def decodeAtom (json : Json) : Except String Atom := do
  let fields ← json.getArr?
  match fields.toList with
  | [.str "int", digits] => return .int (← decodeInteger digits)
  | [.str "bool", .bool value] => return .bool value
  | [.str "string", units] =>
    let values ← (← units.getArr?).toList.mapM Json.getNat?
    if values.all (· ≤ 65535) then return .string values else throw "invalid UTF-16 code unit"
  | [.str "unit"] => return .unit
  | [.str "null"] => return .null
  | _ => throw "invalid scalar point"

private def decodeUnary (token : String) : Except String Unary :=
  match Unary.fromToken token with
  | some op => .ok op
  | none => .error "unknown unary operation"

private def decodeBinary (token : String) : Except String Binary :=
  match Binary.fromToken token with
  | some op => .ok op
  | none => .error "unknown binary operation"

private def decodeExpr : Nat → Json → Except String UnvibeScalar.Expr
  | 0, _ => .error "scalar syntax depth exceeded"
  | fuel + 1, json => do
    let fields ← json.getArr?
    match fields.toList with
    | [.str "literal", atom] => return .literal (← decodeAtom atom)
    | [.str "bound", slot] => return .bound (← slot.getNat?)
    | [.str "primitive", .str sort] => return .primitive (← decodeSort sort)
    | [.str "empty"] => return .empty
    | [.str "universe", .str level] => return .universe (← decodeLevel level)
    | [.str "quote", descriptor] => return .quote (← decodeExpr fuel descriptor)
    | [.str "el", code] => return .el (← decodeExpr fuel code)
    | [.str "require-universe", .str level, argument, body] =>
      return .requireUniverse (← decodeLevel level) (← decodeExpr fuel argument) (← decodeExpr fuel body)
    | [.str "unary", .str op, arg] => return .unary (← decodeUnary op) (← decodeExpr fuel arg)
    | [.str "binary", .str op, left, right] =>
      return .binary (← decodeBinary op) (← decodeExpr fuel left) (← decodeExpr fuel right)
    | [.str "if", condition, yes, no] =>
      return .ite (← decodeExpr fuel condition) (← decodeExpr fuel yes) (← decodeExpr fuel no)
    | [.str "lookup", items, index] =>
      return .lookup (← (← items.getArr?).toList.mapM decodeAtom) (← decodeExpr fuel index)
    | _ => throw "unknown expression"

private def sortName : ScalarSort → String
  | .int => "int"
  | .bool => "bool"
  | .string => "string"
  | .unit => "unit"
  | .null => "null"
  | .code => "code"

private def encodeCode : Code → Json
  | .primitive sort => .arr #[.str "primitive",.str (sortName sort)]
  | .int n => .arr #[.str "int",.str (toString n)]
  | .bool b => .arr #[.str "bool",.bool b]
  | .string v => .arr #[.str "string",toJson v]
  | .unit => .arr #[.str "unit"]
  | .null => .arr #[.str "null"]
  | .empty => .arr #[.str "empty"]
  | .intInterval lower upper =>
    .arr #[.str "int-interval",toJson (lower.map toString),toJson (upper.map toString)]
  | .universe n => .arr #[.str "universe",.str (toString n)]
  | .quote inner => .arr #[.str "quote",encodeCode inner]

private def encodeAtom : Atom → Json
  | .int n => .arr #[.str "int",.str (toString n)]
  | .bool b => .arr #[.str "bool",.bool b]
  | .string v => .arr #[.str "string",toJson v]
  | .unit => .arr #[.str "unit"]
  | .null => .arr #[.str "null"]
  | .code descriptor => .arr #[.str "code",encodeCode descriptor]

private def encodeOutcome : Outcome → Json
  | .exact atom => Json.mkObj [("kind",.str "point"),("value",encodeAtom atom)]
  | .truth => Json.mkObj [("kind",.str "true")]
  | .falsity => Json.mkObj [("kind",.str "false")]
  | .undefined => Json.mkObj [("kind",.str "undefined")]
  | .invalid => Json.mkObj [("kind",.str "invalid"),("diagnostic",.str "invalid-formation")]

private def decodeItem (json : Json) : Except String UnvibeFinite.ItemExpr := do
  match (← json.getArr?).toList with
  | [.str "scalar", value] => return .scalar (← decodeExpr 96 value)
  | [.str "pair", first, second] => return .pair (← decodeExpr 96 first) (← decodeExpr 96 second)
  | _ => throw "invalid finite point"

private def decodeFinite : Nat → Json → Except String UnvibeFinite.Expr
  | 0, _ => .error "finite syntax depth exceeded"
  | fuel + 1, json => do
    match (← json.getArr?).toList with
    | [.str "set", items] => return .literal (← (← items.getArr?).toList.mapM decodeItem)
    | [.str "compose", left, right] => return .compose (← decodeFinite fuel left) (← decodeFinite fuel right)
    | [.str "domain", source] => return .relationView .domain (← decodeFinite fuel source)
    | [.str "range", source] => return .relationView .range (← decodeFinite fuel source)
    | [.str "converse", source] => return .relationView .converse (← decodeFinite fuel source)
    | [.str op, left, right] =>
      let operation : UnvibeFinite.Operation ← match op with
        | "union" => pure .union
        | "intersection" => pure .intersection
        | "difference" => pure .difference
        | _ => throw "invalid finite operation"
      return .combine operation (← decodeFinite fuel left) (← decodeFinite fuel right)
    | _ => throw "unknown finite expression"

private def decodeFiniteQuery (json : Json) : Except String UnvibeFinite.Query := do
  match (← json.getArr?).toList with
  | [.str "point", expression] => return .point (← decodeFinite 96 expression)
  | [.str "equal", left, right, .bool negated] =>
    return .equal (← decodeFinite 96 left) (← decodeFinite 96 right) negated
  | [.str "contains", item, expression, .bool negated] =>
    return .contains (← decodeItem item) (← decodeFinite 96 expression) negated
  | _ => throw "unknown finite judgment"

private def encodeItem : UnvibeFinite.Item → Json
  | .scalar value => encodeAtom value
  | .pair first second =>
    .arr #[.str "record",.arr #[.arr #[.str "first",encodeAtom first],.arr #[.str "second",encodeAtom second]]]

private def compareUnits : List Nat → List Nat → Ordering
  | [], [] => .eq
  | [], _ :: _ => .lt
  | _ :: _, [] => .gt
  | a :: as, b :: bs =>
    match compare a b with
    | .eq => compareUnits as bs
    | other => other

private def atomOrder : Atom → Nat
  | .unit => 0
  | .null => 1
  | .bool _ => 2
  | .int _ => 3
  | .string _ => 4
  | .code _ => 10

private def compareAtom (a b : Atom) : Ordering :=
  match a, b with
  | .int x, .int y => compare x y
  | .bool x, .bool y => compare x y
  | .string x, .string y => compareUnits x y
  | .code x, .code y => compare (encodeCode x).compress (encodeCode y).compress
  | x, y => compare (atomOrder x) (atomOrder y)

private def encodeGeneralPoint : Nat → UnvibeGeneral.Point → Option Json
  | 0, _ => none
  | _ + 1, .atom atom => some (encodeAtom atom)
  | depth + 1, .record fields => do
    let encoded ← (UnvibeGeneral.orderRecordFields fields).mapM fun (label, point) => do
      return Json.arr #[toJson label, ← encodeGeneralPoint depth point]
    return .arr #[.str "record",.arr encoded.toArray]
  | depth + 1, .list items => do
    let encoded ← items.mapM (encodeGeneralPoint depth)
    return .arr #[.str "list",.arr encoded.toArray]
  | _ + 1, .set items => do
    let atoms ← items.mapM UnvibeGeneral.Point.scalarAtom
    let ordered := atoms.mergeSort (fun a b => compareAtom a b != .gt)
    return .arr #[.str "set",.arr (ordered.map encodeAtom).toArray]
  | _, _ => none

private def linkedBudget : Json :=
  Json.mkObj [("kind",.str "unknown"),("diagnostic",.str "linked-budget")]

private def encodeGeneralResult : Except UnvibeGeneral.Deferred UnvibeGeneral.Result → Json
  | .ok (.scalar outcome) => encodeOutcome outcome
  | .ok .rejected => Json.mkObj [("kind",.str "invalid"),("diagnostic",.str "invalid-argument")]
  | .ok (.contract observation satisfied) =>
    let value := encodeAtom observation
    let fields := [("kind",.str "contract"),("satisfied",.bool satisfied),("observation",value)]
    Json.mkObj (if satisfied then fields else fields ++ [("witness",value)])
  | .ok (.pointContract observation satisfied) =>
    match encodeGeneralPoint 96 observation with
    | some value =>
      if value.compress.utf8ByteSize > (if satisfied then 131072 else 65536) then linkedBudget
      else
        let fields := [("kind",.str "contract"),("satisfied",.bool satisfied),("observation",value)]
        Json.mkObj (if satisfied then fields else fields ++ [("witness",value)])
    | none => linkedBudget
  | .ok (.inclusion witness) =>
    let fields := [("kind",.str "contract"),("satisfied",.bool witness.isNone)]
    Json.mkObj (match witness with
      | some value => fields ++ [("witness",encodeAtom value)]
      | none => fields)
  | .ok (.point value) =>
    match encodeGeneralPoint 96 value with
    | some encoded =>
      if encoded.compress.utf8ByteSize > 131072 then linkedBudget
      else Json.mkObj [("kind",.str "point"),("value",encoded)]
    | none => linkedBudget
  | .error .formation =>
    Json.mkObj [("kind",.str "unknown"),("diagnostic",.str "formation-required")]
  | .error .callAdmission =>
    Json.mkObj [("kind",.str "unknown"),("diagnostic",.str "call-admission-required")]
  | .error .structured =>
    Json.mkObj [("kind",.str "unknown"),("diagnostic",.str "structured-judgment-required")]
  | .error .budget => linkedBudget

private def compareFiniteItem : UnvibeFinite.Item → UnvibeFinite.Item → Ordering
  | .scalar a, .scalar b => compareAtom a b
  | .scalar a, .pair _ _ => compare (atomOrder a) 5
  | .pair _ _, .scalar b => compare 5 (atomOrder b)
  | .pair a₁ a₂, .pair b₁ b₂ =>
    match compareAtom a₁ b₁ with
    | .eq => compareAtom a₂ b₂
    | other => other

private def encodeFiniteResult : Except UnvibeFinite.Failure UnvibeFinite.Result → Json
  | .ok (.point items) =>
    let ordered := items.mergeSort (fun a b => compareFiniteItem a b != .gt)
    let encoded := ordered.map encodeItem
    Json.mkObj [("kind",.str "point"),("value",.arr #[.str "set",.arr encoded.toArray])]
  | .ok (.truth true) => encodeOutcome .truth
  | .ok (.truth false) => encodeOutcome .falsity
  | .error .invalid => encodeOutcome .invalid
  | .error .undefined => encodeOutcome .undefined
  | .error .budget => Json.mkObj [("kind",.str "unknown"),("diagnostic",.str "finite-budget")]

private def decodeRecursive (json : Json) : Except String UnvibeRecursive.Query := do
  match (← json.getArr?).toList with
  | [.str "nondecreasing"] => return .nondecreasing
  | [.str "bad-constructor"] => return .badConstructor
  | [.str "fold", base, step, payload, .str depth] =>
    return .fold (← decodeExpr 96 base) (← decodeExpr 96 step) (← decodeExpr 96 payload) (← decodeLevel depth)
  | _ => throw "invalid recursive query"

private def encodeRecursive : UnvibeRecursive.Result → Json
  | .value integer => encodeOutcome (.exact (.int integer))
  | .undefined => encodeOutcome .undefined
  | .invalid => encodeOutcome .invalid
  | .invalidRecursion => Json.mkObj [("kind",.str "invalid"),("diagnostic",.str "invalid-recursion")]
  | .budget => Json.mkObj [("kind",.str "unknown"),("diagnostic",.str "recursion-budget")]

private def decodeCodeUnits (value : Json) : Except String (List Nat) := do
  let units ← (← value.getArr?).toList.mapM Json.getNat?
  if units.all (· ≤ 65535) then return units else throw "invalid UTF-16 code unit"

private def decodeCode : Nat → Json → Except String Code
  | 0, _ => .error "linked code depth exceeded"
  | depth + 1, json => do
    match (← json.getArr?).toList with
    | [.str "empty"] => return .empty
    | [.str "primitive", .str "int"] => return .primitive .int
    | [.str "primitive", .str "bool"] => return .primitive .bool
    | [.str "primitive", .str "string"] => return .primitive .string
    | [.str "universe", .str level] => return .universe (← decodeLevel level)
    | [.str "int-interval", lower, upper] =>
      let decodeBound : Json → Except String (Option Int)
        | .null => pure none
        | raw => some <$> decodeInteger raw
      return .intInterval (← decodeBound lower) (← decodeBound upper)
    | [.str "quote", inner] => return .quote (← decodeCode depth inner)
    | _ =>
      match ← decodeAtom json with
      | .int value => return .int value
      | .bool value => return .bool value
      | .string value => return .string value
      | .unit => return .unit
      | .null => return .null
      | .code _ => throw "expected a scalar code"

private def decodeGeneralPoint : Nat → Json → Except String UnvibeGeneral.Point
  | 0, _ => .error "linked point depth exceeded"
  | depth + 1, json => do
    let child := decodeGeneralPoint depth
    match (← json.getArr?).toList with
    | [.str "code", descriptor] => return .atom (.code (← decodeCode depth descriptor))
    | [.str "record", fields] =>
      let pairs ← (← fields.getArr?).toList.mapM fun field => do
        let [label, point] := (← field.getArr?).toList | throw "invalid record field"
        return (← decodeCodeUnits label, ← child point)
      let labels := pairs.map Prod.fst
      unless labels.eraseDups.length == labels.length do throw "duplicate record field"
      return .record pairs
    | [.str "list", items] => return .list (← (← items.getArr?).toList.mapM child)
    | [.str "set", items] => return .set (← (← items.getArr?).toList.mapM child)
    | [.str "map", entries] =>
      let pairs ← (← entries.getArr?).toList.mapM fun entry => do
        let [key, value] := (← entry.getArr?).toList | throw "invalid map entry"
        return (← child key, ← child value)
      return .map pairs
    | [.str "variant", tag, value] => return .variant (← decodeCodeUnits tag) (← child value)
    | [.str "quote", .str spelling, model, module, member, entry, args, .str level, identity] =>
      unless spelling == "point" || spelling == "quote" do throw "invalid quotation reference mode"
      let entry ← match entry with
        | .null => pure none
        | raw => some <$> decodeCodeUnits raw
      return .quoteReference (spelling == "point") (← decodeCodeUnits model)
        (← decodeCodeUnits module) (← decodeCodeUnits member) entry
        (← (← args.getArr?).toList.mapM child) (← decodeLevel level) (← decodeCodeUnits identity)
    | _ => return .atom (← decodeAtom json)

private def decodeGeneralTerm (json : Json) : Except String UnvibeGeneral.Term := do
  match (← json.getArr?).toList with
  | [.str "atom", value] => return .atom (← decodeAtom value)
  | [.str "builtin", .str name] => return .builtin name
  | [.str "definition", slot] => return .definition (← slot.getNat?)
  | [.str "local", slot] => return .local (← slot.getNat?)
  | [.str "bind", count, child] => return .bind (← count.getNat?) (← child.getNat?)
  | [.str "node", .str tag, labels, children] =>
    return .node tag (← (← labels.getArr?).toList.mapM decodeCodeUnits)
      (← (← children.getArr?).toList.mapM Json.getNat?)
  | _ => throw "invalid linked term"

private def decodeGeneralQuery (json : Json) : Except String UnvibeGeneral.Query := do
  let target ← json.getObjValAs? Nat "target"
  let kind ← match (← json.getObjValAs? String "kind") with
    | "point" => pure UnvibeGeneral.Judgment.point
    | "truth" => pure .truth
    | "member" => pure .member
    | "contract" => pure .contract
    | _ => throw "invalid linked judgment kind"
  let args ← (← (← json.getObjVal? "args").getArr?).toList.mapM (decodeGeneralPoint 96)
  let point ← match (← json.getObjVal? "point") with
    | .null => pure none
    | raw => some <$> decodeGeneralPoint 96 raw
  let definitions ← (← (← json.getObjVal? "definitions").getArr?).mapM
    fun item => (return ⟨← item.getObjValAs? Nat "arity", ← item.getObjValAs? Nat "root"⟩ :
      Except String UnvibeGeneral.Definition)
  let terms ← (← (← json.getObjVal? "terms").getArr?).mapM decodeGeneralTerm
  return ⟨target, kind, args, point, definitions, terms⟩

private inductive Prepared where
  | scalar (expression : UnvibeScalar.Expr)
  | finite (query : UnvibeFinite.Query)
  | recursive (query : UnvibeRecursive.Query)
  | general (query : Option UnvibeGeneral.Query)

private abbrev Cache := List (String × Prepared)

private def evaluate (request : Json) (expression : UnvibeScalar.Expr) : Except String Outcome := do
  let mode ← request.getObjValAs? String "judgment"
  match mode with
  | "point" => return judge .point expression
  | "truth" => return judge .truth expression
  | "int-restriction" =>
    let captured ← (← (← request.getObjVal? "captured").getArr?).toList.mapM decodeInteger
    let point ← decodeAtom (← request.getObjVal? "point")
    return restrictedMember captured point expression
  | _ => throw "unsupported scalar judgment"

private def handle (cache : Cache) (request : Json) : Except String (Json × Cache) := do
  let version : Nat ← request.getObjValAs? Nat "protocol"
  if version != 1 then throw "unsupported scalar protocol"
  let id ← request.getObjValAs? String "id"
  let key ← request.getObjValAs? String "key"
  let previous := cache.lookup key
  let mode ← request.getObjValAs? String "judgment"
  let prepared ← match previous with
    | some prepared => pure prepared
    | none =>
      let raw ← request.getObjVal? "expression"
      match mode with
      | "finite" => Prepared.finite <$> decodeFiniteQuery raw
      | "recursive" => Prepared.recursive <$> decodeRecursive raw
      | "general" =>
        match raw with
        | .null => pure (.general none)
        | _ => (fun query => Prepared.general (some query)) <$> decodeGeneralQuery raw
      | _ => Prepared.scalar <$> decodeExpr 96 raw
  let result ← match prepared with
    | .scalar expression => encodeOutcome <$> evaluate request expression
    | .finite query => pure (encodeFiniteResult (UnvibeFinite.judgeQuery query))
    | .recursive query => pure (encodeRecursive (UnvibeRecursive.check query))
    | .general none => pure linkedBudget
    | .general (some query) =>
      if UnvibeGeneral.check query then
        pure (encodeGeneralResult (UnvibeGeneral.evaluate query))
      else pure (Json.mkObj [("kind",.str "invalid"),("diagnostic",.str "invalid-linked-judgment")])
  let next := if previous.isSome then cache else (key,prepared) :: cache.take 63
  return (Json.mkObj [("protocol",toJson (1 : Nat)),("id",.str id),("cached",.bool previous.isSome),
    ("result",result)], next)

private def serve (input output : IO.FS.Stream) : IO Unit := do
  let mut cache : Cache := []
  repeat
    let line ← input.getLine
    if line.isEmpty then break
    let response := if line.utf8ByteSize > 131072 then .error "request is too large"
      else (Json.parse line).bind (handle cache)
    match response with
    | .ok (result, next) =>
      cache := next
      output.putStrLn result.compress
    | .error message =>
      output.putStrLn (Json.mkObj [("protocol",toJson (1 : Nat)),("error",.str message)]).compress
    output.flush

def main : IO Unit := do
  serve (← IO.getStdin) (← IO.getStdout)
