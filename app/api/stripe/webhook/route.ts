import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/billing/stripe";
import { claimOnce, handleStripeEvent, releaseClaim } from "@/lib/billing/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store" };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: HEADERS });
}

/**
 * POST /api/stripe/webhook (docs/BILLING.md "Stripe").
 *
 * Rå body (request.text(), aldrig parsad före verifieringen) + headern
 * Stripe-Signature verifieras mot STRIPE_WEBHOOK_SECRET med Stripes SDK
 * (standardtolerans 5 min). Idempotent: event-id:t tas atomiskt i
 * stripe_events före behandlingen och släpps igen vid fel (500, Stripe
 * försöker igen). Hanteringen hämtar alltid prenumerationen från Stripe och
 * speglar den, så en dubblett eller ett event i fel ordning gör ingen skada.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !process.env.STRIPE_SECRET_KEY?.trim()) {
    return json({ error: "Betalning är inte konfigurerad." }, 503);
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return json({ error: "Stripe-Signature saknas." }, 400);
  }

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    // Skriv aldrig ut body eller signatur i loggen.
    console.warn("stripe webhook: ogiltig signatur");
    return json({ error: "Ogiltig signatur." }, 400);
  }

  // Atomisk idempotens: bara den leverans som skapar raden i stripe_events
  // behandlar eventet. Misslyckas behandlingen tas raden bort igen så att
  // Stripes nästa försök får göra om det.
  let claimed = false;
  try {
    claimed = await claimOnce(event.id, event.type);
  } catch (err) {
    console.error(`stripe webhook: kunde inte registrera ${event.id}:`, err instanceof Error ? err.message : String(err));
    return json({ error: "Kunde inte behandla eventet." }, 500);
  }
  if (!claimed) {
    return json({ received: true, duplicate: true });
  }

  try {
    await handleStripeEvent(event);
  } catch (err) {
    console.error(
      `stripe webhook: ${event.type} (${event.id}) misslyckades:`,
      err instanceof Error ? err.message : String(err),
    );
    await releaseClaim(event.id).catch(() => undefined);
    return json({ error: "Kunde inte behandla eventet." }, 500);
  }

  return json({ received: true });
}
