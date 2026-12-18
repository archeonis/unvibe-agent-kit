import { hasPendingOrder } from "../orders/index.js";
export const showPendingStatus = (id: string) => hasPendingOrder(id);
