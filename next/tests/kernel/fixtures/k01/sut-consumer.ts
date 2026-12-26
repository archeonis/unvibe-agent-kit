import type { CheckContext, ObservationBatch } from "@archeonis/unvibe-plugin-api";
import type { SutProfile } from "@archeonis/unvibe-sut-api";

export async function inspect(profile: SutProfile<unknown>, context: CheckContext): Promise<ObservationBatch> {
    const instance = await profile.open(context);
    try {
        return await instance.observe("fixture");
    } finally {
        await instance.close();
    }
}
