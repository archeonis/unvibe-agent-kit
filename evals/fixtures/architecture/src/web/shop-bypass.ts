import { pending } from "../orders/internal/reservations/store.js";
export const showPendingStatus = (id: string) => pending.has(id);
