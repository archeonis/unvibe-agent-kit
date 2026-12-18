export class Inventory {
  available = true;
  attempts = [];

  async release(id) {
    const outcome = this.available ? "released" : "unavailable";
    this.attempts.push({ id, outcome });
    return outcome;
  }
}

export class Checkout {
  #orders = new Map();
  #inventory;

  constructor(inventory) { this.#inventory = inventory; }
  reserve(id) { this.#orders.set(id, "reserved"); }
  status(id) { return this.#orders.get(id); }

  dispatch(id) {
    if (this.status(id) !== "reserved") return "denied";
    this.#orders.set(id, "dispatched");
    return "dispatched";
  }

  async requestRelease(id) { return this.#inventory.release(id); }

  async cancel(id) {
    const status = this.status(id);
    if (status === "cancelled") return status;
    if (status !== "reserved") return "denied";
    if (await this.requestRelease(id) !== "released") return "retry";
    this.#orders.set(id, "cancelled");
    return "cancelled";
  }
}

export class IgnoreReleaseCheckout extends Checkout {
  async requestRelease(id) {
    await super.requestRelease(id);
    return "released";
  }
}
