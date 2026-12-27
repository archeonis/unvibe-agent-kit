export type CounterSubject = {
    step(): void;
    observe(): bigint | undefined;
};

export function openCounter(fault: "none" | "uncapped" | "missing" = "none"): CounterSubject {
    let count = 0n;
    return {
        step() {
            if (count < 2n || fault === "uncapped") count += 1n;
        },
        observe() {
            return fault === "missing" ? undefined : count;
        },
    };
}
