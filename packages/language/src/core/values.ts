export class UnitValue {
  readonly kind = "unit";
  private constructor() {}
  static readonly instance = new UnitValue();
}
export const unit = UnitValue.instance;

export type ScalarPoint = bigint | string | boolean | null | UnitValue;

export function describeValue(value: ScalarPoint): string {
  if (value === unit) return "unit";
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}
