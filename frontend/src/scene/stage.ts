// Which stop of the 3D journey matches a shipment (same order as the statuses in the admin portal).
const STAGES = ["picked up", "in transit", "arrived at hub", "customs clearance", "out for delivery", "delivered"];
type Tracked = { status: string; events: { status: string }[] };

export function trackStage({ status, events }: Tracked): number {
  const find = (s: string) => STAGES.indexOf(s.trim().toLowerCase());
  const now = find(status);
  // "On hold" and "Exception" stay at the last stage the shipment reached
  return now >= 0 ? now : Math.max(0, ...events.map((e) => find(e.status)));
}
