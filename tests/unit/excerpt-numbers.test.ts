import { expect, it } from "vitest";
import { redactPersonal } from "@/lib/pipeline/excerpt";

it("hides order, phone and account numbers, and keeps prices, dates and short tags", () => {
  expect(redactPersonal("Order #1317862826 is stuck, call +234 803 123 4567 or 0123456789")).toBe("Order [number removed] is stuck, call [number removed] or [number removed]");
  for (const text of ["I paid ₦264,600 on 16 October 2026", "#1 shop, #2027 goals", "https://x.com/i/status/2139058573187432525"]) expect(redactPersonal(text)).toBe(text);
});
