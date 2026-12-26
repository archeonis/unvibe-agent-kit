import type { CheckContext, ObservationBatch } from "@archeonis/unvibe-plugin-api";

export type SutInstance<Input> = Readonly<{
    step(input: Input): void | Promise<void>;
    observe(projection: string): ObservationBatch | Promise<ObservationBatch>;
    close(): void | Promise<void>;
}>;

export type SutProfile<Input> = Readonly<{
    id: string;
    setupVersion: string;
    observationVersion: string;
    open(context: CheckContext): SutInstance<Input> | Promise<SutInstance<Input>>;
}>;
