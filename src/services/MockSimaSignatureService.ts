// Local interaction only. No identity verification, transmission or digital signature.
export const demoSettings = { timeoutMs: 120000, processingMs: 1700 };
export type DemoState =
  "waiting" | "processing" | "approved" | "cancelled" | "expired" | "submitted";
export class MockSimaSignatureService {
  private state: DemoState = "waiting";
  private approvedAt = 0;
  private readonly expires: number;
  constructor(
    private readonly snapshot: string,
    ttl = demoSettings.timeoutMs,
  ) {
    this.expires = Date.now() + ttl;
  }
  get remaining() {
    return Math.max(0, this.expires - Date.now());
  }
  get status() {
    if (
      !this.remaining &&
      this.state !== "cancelled" &&
      this.state !== "submitted"
    )
      this.state = "expired";
    return this.state;
  }
  cancel() {
    if (this.state !== "submitted") this.state = "cancelled";
  }
  async confirm() {
    if (this.status !== "waiting") return;
    this.state = "processing";
    await new Promise((resolve) =>
      setTimeout(resolve, demoSettings.processingMs),
    );
    if (this.state === "processing" && this.remaining) {
      this.approvedAt = Date.now();
      this.state = "approved";
    }
  }
  consume(snapshot: string) {
    if (this.status !== "approved" || snapshot !== this.snapshot) {
      this.cancel();
      throw Error("Invalid demo confirmation");
    }
    this.state = "submitted";
    return this.approvedAt;
  }
}
