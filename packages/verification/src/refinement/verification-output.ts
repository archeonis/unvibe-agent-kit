export const verificationStateFile = "unvibe-verification.lock.json";
export const verificationWriteMutex = `.${verificationStateFile}.write`;
export const verificationTempPrefix = ".unvibe-verification-tmp-";
export function isVerificationOutput(path: string): boolean {
  const first = path.split("/")[0];
  return [verificationStateFile,verificationWriteMutex,"proof-obligations.lock"].includes(first) || first.startsWith(verificationTempPrefix);
}
