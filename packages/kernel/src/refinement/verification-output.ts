export const verificationStateFile = "proof-obligations.lock";
export const verificationWriteMutex = `.${verificationStateFile}.write`;
export const verificationTempPrefix = ".unvibe-verification-tmp-";
export function isVerificationOutput(path: string): boolean {
  const first = path.split("/")[0];
  return [verificationStateFile,verificationWriteMutex,"unvibe-verification.lock.json"].includes(first) || first.startsWith(verificationTempPrefix);
}
