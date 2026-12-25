import { observeState } from "@archeonis/unvibe-sut-api";

export default function makePermit() {
  let state = 0n;
  return {
    [observeState]() { return state; },
    step({ tag }) {
      if (state === 0n && tag === "DenyReview") {
        state = 1n;
        return "recorded";
      }
      if (state === 1n && tag === "Use") {
        state = 2n;
        return "rejected";
      }
      throw new Error("Command is unavailable in the current permit state");
    },
  };
}
