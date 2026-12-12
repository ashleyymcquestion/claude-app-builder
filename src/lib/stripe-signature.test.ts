import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { verifyStripeSignature } from "./stripe-signature";

const secret = "whsec_test_only";
const body = '{"type":"checkout.session.completed"}';
const sign = (t: number, b = body, s = secret) => createHmac("sha256", s).update(`${t}.${b}`).digest("hex");

describe("stripe webhook signature", () => {
  const now = 1_800_000_000_000;
  const t = now / 1000;
  it("accepts a correct, fresh signature", () => {
    assert.equal(verifyStripeSignature(body, `t=${t},v1=${sign(t)}`, secret, now), true);
  });
  it("rejects a changed body", () => {
    assert.equal(verifyStripeSignature(body + " ", `t=${t},v1=${sign(t)}`, secret, now), false);
  });
  it("rejects the wrong secret", () => {
    assert.equal(verifyStripeSignature(body, `t=${t},v1=${sign(t, body, "whsec_other")}`, secret, now), false);
  });
  it("rejects old signatures and missing headers", () => {
    assert.equal(verifyStripeSignature(body, `t=${t - 600},v1=${sign(t - 600)}`, secret, now), false);
    assert.equal(verifyStripeSignature(body, null, secret, now), false);
    assert.equal(verifyStripeSignature(body, `t=${t}`, secret, now), false);
  });
});
