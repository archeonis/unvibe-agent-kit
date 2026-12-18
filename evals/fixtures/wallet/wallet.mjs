export class Wallet {
  #opening;
  #entries = [];

  constructor(opening) { this.#opening = opening; }

  snapshot() { return { opening: this.#opening, entries: [...this.#entries] }; }

  canWithdraw(amount) {
    const balance = this.#entries.reduce((total, entry) => total + entry, this.#opening);
    return amount >= 0n && amount <= balance;
  }

  withdraw(amount) {
    if (!this.canWithdraw(amount)) return "denied";
    this.#entries.push(-amount);
    return "withdrawn";
  }
}

export class OverdraftWallet extends Wallet {
  canWithdraw(amount) { return amount >= 0n; }
}
