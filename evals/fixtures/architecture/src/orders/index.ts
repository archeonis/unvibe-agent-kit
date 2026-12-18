import { pending } from "./internal/reservations/store.js";
export const hasPendingOrder = (id: string) => pending.has(id);
