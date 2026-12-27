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

private def decodeAtom (json : Json) : Except String Atom := do
  let fields ← json.getArr?
  match fields.toList with
  | [.str "int", .str digits] =>
    match digits.toInt? with
    | some value => return .int value
    | none => throw "invalid exact integer"
  | [.str "bool", .bool value] => return .bool value
  | [.str "string", units] =>
    let values ← (← units.getArr?).toList.mapM Json.getNat?
    if values.all (· ≤ 65535) then return .string values else throw "invalid UTF-16 code unit"
  | [.str "unit"] => return .unit
  | [.str "null"] => return .null
  | _ => throw "invalid scalar point"

private def decodeUnary : String → Except String Unary
  | "-" => .ok .negate
  | "not" => .ok .not
  | _ => .error "unknown unary operation"

private def decodeBinary : String → Except String Binary
  | "+" => .ok .add
  | "-" => .ok .sub
  | "*" => .ok .mul
  | "++" => .ok .concat
  | "=" => .ok .eq
  | "!=" => .ok .ne
  | "<" => .ok .lt
  | "<=" => .ok .le
  | ">" => .ok .gt
  | ">=" => .ok .ge
  | "belongs to" => .ok .member
  | "not belongs to" => .ok .notMember
  | "and" => .ok .and
  | "or" => .ok .or
  | "implies" => .ok .implies
  | "iff" => .ok .iff
  | _ => .error "unknown binary operation"

private def decodeExpr : Nat → Json → Except String UnvibeScalar.Expr
  | 0, _ => .error "scalar syntax depth exceeded"
  | fuel + 1, json => do
    let fields ← json.getArr?
    match fields.toList with
    | [.str "literal", atom] => return .literal (← decodeAtom atom)
    | [.str "primitive", .str sort] => return .primitive (← decodeSort sort)
    | [.str "empty"] => return .empty
    | [.str "unary", .str op, arg] => return .unary (← decodeUnary op) (← decodeExpr fuel arg)
    | [.str "binary", .str op, left, right] =>
      return .binary (← decodeBinary op) (← decodeExpr fuel left) (← decodeExpr fuel right)
    | [.str "if", condition, yes, no] =>
      return .ite (← decodeExpr fuel condition) (← decodeExpr fuel yes) (← decodeExpr fuel no)
    | [.str "lookup", items, index] =>
      return .lookup (← (← items.getArr?).toList.mapM decodeAtom) (← decodeExpr fuel index)
    | _ => throw "unknown expression"

private def encodeAtom : Atom → Json
  | .int n => .arr #[.str "int",.str (toString n)]
  | .bool b => .arr #[.str "bool",.bool b]
  | .string v => .arr #[.str "string",toJson v]
  | .unit => .arr #[.str "unit"]
  | .null => .arr #[.str "null"]

private def encodeOutcome : Outcome → Json
  | .exact atom => Json.mkObj [("kind",.str "point"),("value",encodeAtom atom)]
  | .truth => Json.mkObj [("kind",.str "true")]
  | .falsity => Json.mkObj [("kind",.str "false")]
  | .undefined => Json.mkObj [("kind",.str "undefined")]
  | .invalid => Json.mkObj [("kind",.str "invalid"),("diagnostic",.str "invalid-formation")]

private abbrev Cache := List (String × UnvibeScalar.Expr)

private def handle (cache : Cache) (request : Json) : Except String (Json × Cache) := do
  let version : Nat ← request.getObjValAs? Nat "protocol"
  if version != 1 then throw "unsupported scalar protocol"
  let id ← request.getObjValAs? String "id"
  let key ← request.getObjValAs? String "key"
  let mode ← request.getObjValAs? String "judgment"
  let judgment ← match mode with
    | "point" => pure Judgment.point
    | "truth" => pure Judgment.truth
    | _ => throw "unsupported scalar judgment"
  let previous := cache.lookup key
  let expression ← match previous with
    | some expression => pure expression
    | none => decodeExpr 96 (← request.getObjVal? "expression")
  let next := if previous.isSome then cache else (key,expression) :: cache.take 63
  return (Json.mkObj [("protocol",toJson (1 : Nat)),("id",.str id),("cached",.bool previous.isSome),
    ("result",encodeOutcome (judge judgment expression))], next)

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
