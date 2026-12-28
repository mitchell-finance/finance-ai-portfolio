import { exercises } from "../../assets/exercises.mjs";

export const roles = ["Local lead", "Technology", "Operations", "Group controller"];
export const scopes = ["Projects", "Subscriptions"];
const format = p => (p / 100).toLocaleString("en-GB",{style:"currency",currency:"GBP"});

// Two independent entities with separate cutover windows. Amounts in pence.
export function batch(scope) {
  if (!scopes.includes(scope)) throw Error("Unknown entity");
  return Array.from({length:1000}, (_,i) => ({
    id: scope.slice(0,3) + "-" + (1001+i), entity:scope,
    account: i % 2 ? "Revenue" : "Costs",
    pence: 5000 + ((i * 73 + scopes.indexOf(scope)*97) % 50000),
  }));
}

export function reconcile(source, target) {
  const expected = new Map(source.map(row => [row.id,row]));
  if (!expected.size || expected.size !== source.length) throw Error("Invalid snapshot");
  const errors = [];
  for (const row of target) {
    const original = expected.get(row.id);
    if (!original || ["entity","account","pence"].some(k => original[k] !== row[k]))
      errors.push(row.id);
    expected.delete(row.id);
  }
  errors.push(...expected.keys());
  const total = rows => rows.reduce((n,row) => n + row.pence,0);
  return {errors, sourceTotal:total(source), targetTotal:total(target)};
}

export class Wave {
  constructor(scope) {
    this.scope = scope;
    this.source = batch(scope);
    this.version = 1;
    this.signatures = new Set();
    this.log = [];
    this.released = false;
    this.cutover = "rehearsal";
    this.mapping = true;
    this.cleared = false;
    this.imported = false;
    this.online = true;
    this.target = new Map(this.source.map(r => [r.id,r]));
    this.record("Opened independent rehearsal");
  }
  record(text) { this.log.push(this.scope + " v" + this.version + " · " + text); }
  update(reason) {
    const prior = this.released ? "Release withdrawn. " : "";
    this.version++;
    this.signatures.clear();
    this.released = false;
    this.record(prior + reason + ". Sign again against this version.");
  }
  setCutover(phase) {
    if (this.scope === "Projects" && this.cutover !== phase) {
      this.cutover = phase;
      this.update("Opening rehearsal " + phase);
    }
  }
  changeMapping() {
    this.mapping = !this.mapping;
    const first = this.source[0];
    if (this.target.has(first.id)) this.target.set(first.id,
      this.mapping ? first : {...first,account:"Revenue"});
    this.update(this.mapping ? "Original account restored" : "First cost mapped to revenue");
  }
  outage() {
    if (!this.online) return;
    this.online = false;
    this.target.delete(this.source.at(-1).id);
    this.update("Interface stopped before last row");
  }
  replay() {
    const before = this.target.size;
    for (const row of this.source)
      if (!this.target.has(row.id)) this.target.set(row.id,row);
    if (!this.online || before !== this.target.size) {
      this.online = true;
      this.update("Interface restored. Replayed missing keys only");
    } else this.record("Replay skipped. No missing keys.");
  }
  clearQueue() {
    if (this.scope !== "Subscriptions" || this.cleared) return;
    this.cleared = true;
    this.update("Billing Operations cleared the legacy charge and credit");
  }
  recoverImport() {
    if (this.scope !== "Subscriptions") return;
    if (this.imported) return this.record("S102 replay skipped. No extra invoice.");
    this.imported = true;
    this.update("Recovered S102");
  }
  inspect() {
    const comparison = reconcile(this.source,[...this.target.values()]);
    const issues = [], evidence = [
      this.target.size + " of " + this.source.length + " rows · " +
      format(comparison.targetTotal) + " staged / " + format(comparison.sourceTotal) + " expected",
    ];
    if (!this.online) issues.push("Technology · restore the interface and replay missing rows");
    if (comparison.errors.length)
      issues.push("Local lead · reconcile " + comparison.errors.slice(0,3).join(", ") + (comparison.errors.length > 3 ? " and " + (comparison.errors.length - 3) + " more" : ""));
    if (this.scope === "Projects") {
      evidence.push("Opening rehearsal · " + this.cutover);
      if (this.cutover !== "complete")
        issues.push("Local lead · complete the seven-line opening rehearsal above");
    } else {
      const bill = exercises["first-bill"].review(this.cleared ? 2 : 1,0);
      const incoming = exercises["import-recovery"].review(this.imported ? 1 : 0);
      evidence.push(bill.value + " · " + bill.decision, incoming.value + " · " + incoming.decision);
      if (bill.hold) issues.push("Operations · clear both pending entries and rerun the trial");
      if (incoming.hold) issues.push("Technology · recover missing invoice S102");
    }
    return {evidence,issues};
  }
  sign(role) {
    if (!roles.includes(role) || this.inspect().issues.length || this.signatures.has(role)) return;
    if (role === roles.at(-1) && this.signatures.size !== 3) return;
    this.signatures.add(role);
    this.record(role + " signed");
  }
  decide() {
    const reasons = [...this.inspect().issues];
    for (const role of roles)
      if (!this.signatures.has(role)) reasons.push(role + " approval missing");
    this.released = !reasons.length;
    this.record(this.released ? "Board released this entity only" : "Hold · " + reasons.join(" / "));
  }
  rollback() {
    this.target.clear();
    this.online = false;
    this.mapping = true;
    this.update("Rolled back to empty staging. Source preserved");
  }
  handover() {
    const {evidence,issues} = this.inspect();
    return [this.scope + " v" + this.version + " · " + (this.released ? "Released" : "Hold"),
      ...evidence,...issues,"Approved by " + ([...this.signatures].join(", ") || "nobody"),
      this.released ? "Residual risk · delayed rows. Technology must reconcile the next file before reopening writes." :
      "Group controller · retain the hold until the next cutover window. Resolve all exceptions and obtain four approvals first.",
      ...this.log].join("\n");
  }
}
