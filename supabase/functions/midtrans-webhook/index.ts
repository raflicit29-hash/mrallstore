import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

async function sha512(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-512", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const serverKey = Deno.env.get("MIDTRANS_SERVER_KEY");
    if (!serverKey) return json({ error: "Server key not configured" }, 500);

    const body = await req.json();
    const required = ["order_id", "status_code", "gross_amount", "signature_key"];
    if (required.some((key) => body[key] === undefined || body[key] === null)) {
      return json({ error: "Invalid notification payload" }, 400);
    }

    // Midtrans HTTP notification signature: SHA512(order_id + status_code + gross_amount + ServerKey).
    const expected = await sha512(String(body.order_id) + String(body.status_code) + String(body.gross_amount) + serverKey);
    if (expected.toLowerCase() !== String(body.signature_key).toLowerCase()) {
      return json({ error: "Invalid signature" }, 401);
    }

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: payment, error: lookupError } = await db.from("order_payments")
      .select("id, order_id, gross_amount, transaction_id")
      .eq("provider_order_id", String(body.order_id))
      .single();
    if (lookupError || !payment) return json({ error: "Payment reference not found" }, 404);

    const notifiedAmount = Number(body.gross_amount);
    if (!Number.isFinite(notifiedAmount) || Math.round(notifiedAmount) !== Number(payment.gross_amount)) {
      return json({ error: "Payment amount mismatch" }, 409);
    }

    const status = String(body.transaction_status || "").toLowerCase();
    const fraud = String(body.fraud_status || "").toLowerCase();
    let paymentStatus: string | null = null;
    if (status === "settlement" || (status === "capture" && (!fraud || fraud === "accept"))) {
      paymentStatus = "paid";
    } else if (status === "pending") {
      paymentStatus = "pending";
    } else if (["expire", "deny", "cancel"].includes(status)) {
      paymentStatus = "unpaid";
    } else if (["refund", "partial_refund"].includes(status)) {
      paymentStatus = "refunded";
    }

    const updatePayment: Record<string, unknown> = {
      transaction_status: status || "unknown",
      payment_type: body.payment_type || null,
      transaction_id: body.transaction_id || null,
      last_notification: body,
      updated_at: new Date().toISOString(),
    };
    if (paymentStatus === "paid") updatePayment.paid_at = new Date().toISOString();

    const { error: updateError } = await db.from("order_payments")
      .update(updatePayment).eq("id", payment.id);
    if (updateError) throw updateError;

    if (paymentStatus) {
      const { error: orderUpdateError } = await db.from("orders")
        .update({ payment_status: paymentStatus })
        .eq("id", payment.order_id);
      if (orderUpdateError) throw orderUpdateError;
    }

    return json({ received: true });
  } catch (error) {
    console.error(error);
    return json({ error: "Notification processing failed" }, 500);
  }
});
