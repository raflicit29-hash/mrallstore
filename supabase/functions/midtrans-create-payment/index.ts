import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const serverKey = Deno.env.get("MIDTRANS_SERVER_KEY");
    const isProduction = Deno.env.get("MIDTRANS_IS_PRODUCTION") === "true";
    if (!serverKey) return json({ error: "MIDTRANS_SERVER_KEY belum dikonfigurasi." }, 500);

    const { order_id, order_number, customer_phone } = await req.json();
    if (
      (typeof order_id !== "string" || !/^[0-9a-f-]{36}$/i.test(order_id)) &&
      (typeof order_number !== "string" || !/^MR-[A-Z0-9]{6,20}$/i.test(order_number))
    ) {
      return json({ error: "Identitas pesanan tidak valid." }, 400);
    }
    if (typeof customer_phone !== "string") return json({ error: "Nomor WhatsApp tidak valid." }, 400);

    const db = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const orderColumns = "id, order_number, customer_name, customer_phone, customer_email, total, payment_status, status";
    let order: any = null;
    let orderError: any = null;

    if (typeof order_id === "string" && /^[0-9a-f-]{36}$/i.test(order_id)) {
      const result = await db.from("orders").select(orderColumns).eq("id", order_id).maybeSingle();
      order = result.data;
      orderError = result.error;
    }
    if (!order && !orderError && typeof order_number === "string" && /^MR-[A-Z0-9]{6,20}$/i.test(order_number)) {
      const result = await db.from("orders").select(orderColumns).eq("order_number", order_number).maybeSingle();
      order = result.data;
      orderError = result.error;
    }
    if (orderError) {
      console.error("ORDER LOOKUP ERROR", {
        code: orderError.code,
        message: orderError.message,
        details: orderError.details,
        hint: orderError.hint,
        order_id: typeof order_id === "string" ? order_id : null,
        order_number: typeof order_number === "string" ? order_number : null,
        project_ref: new URL(supabaseUrl).hostname.split(".")[0],
      });
      return json({
        error: "Gagal membaca pesanan dari database pembayaran. Kode: " + (orderError.code || "unknown") + ". Detail: " + (orderError.message || "tanpa detail") + (orderError.details ? " (" + orderError.details + ")" : ""),
        code: orderError.code,
        details: orderError.message,
      }, 500);
    }
    if (!order) {
      console.error("ORDER NOT FOUND IN PAYMENT DATABASE", {
        order_id: typeof order_id === "string" ? order_id : null,
        order_number: typeof order_number === "string" ? order_number : null,
        project_ref: new URL(supabaseUrl).hostname.split(".")[0],
      });
      return json({
        error: "Pesanan tidak ditemukan di database yang digunakan fungsi pembayaran. Periksa kecocokan project Supabase.",
        order_id: typeof order_id === "string" ? order_id : null,
        order_number: typeof order_number === "string" ? order_number : null,
      }, 404);
    }
    const normalizePhone = (value: string) => {
      let digits = value.replace(/\D/g, "");
      if (digits.startsWith("0062")) digits = "62" + digits.slice(4);
      else if (digits.startsWith("0")) digits = "62" + digits.slice(1);
      else if (digits.startsWith("8")) digits = "62" + digits;
      return digits;
    };
    if (normalizePhone(customer_phone) !== normalizePhone(order.customer_phone)) {
      return json({ error: "Nomor WhatsApp tidak cocok dengan pesanan." }, 403);
    }
    if (order.status === "cancelled") return json({ error: "Pesanan sudah dibatalkan." }, 409);
    if (order.payment_status === "paid") return json({ error: "Pesanan sudah lunas." }, 409);

    const { data: existing } = await db.from("order_payments")
      .select("snap_token, redirect_url, provider_order_id, transaction_status")
      .eq("order_id", order.id).maybeSingle();
    if (existing?.snap_token && ["created", "pending"].includes(existing.transaction_status)) {
      return json({ token: existing.snap_token, redirect_url: existing.redirect_url, order_number: order.order_number });
    }
    if (existing) return json({ error: "Tagihan sebelumnya sudah diproses. Hubungi admin untuk pengecekan." }, 409);

    const { data: items, error: itemsError } = await db.from("order_items")
      .select("product_name, unit_price, quantity")
      .eq("order_id", order.id)
      .order("id", { ascending: true });
    if (itemsError || !items?.length) return json({ error: "Detail item pesanan tidak ditemukan." }, 400);

    const grossAmount = Math.round(Number(order.total));
    if (!Number.isSafeInteger(grossAmount) || grossAmount <= 0) return json({ error: "Total pesanan tidak valid." }, 400);

    // Midtrans Snap order_id must be unique and <= 50 characters.
    const providerOrderId = `${order.order_number}-P1`.slice(0, 50);
    const baseUrl = isProduction ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
    const auth = btoa(serverKey + ":");
    const payload = {
      transaction_details: { order_id: providerOrderId, gross_amount: grossAmount },
      item_details: items.map((item: any, i: number) => ({
        id: String(i + 1),
        price: Math.round(Number(item.unit_price)),
        quantity: Number(item.quantity),
        name: String(item.product_name).slice(0, 50),
      })),
      customer_details: {
        first_name: String(order.customer_name).slice(0, 50),
        email: order.customer_email || undefined,
        phone: order.customer_phone,
      },
      credit_card: { secure: true },
      page_expiry: { duration: 1, unit: "day" },
    };

    const midtransResponse = await fetch(baseUrl + "/snap/v1/transactions", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "Authorization": "Basic " + auth,
      },
      body: JSON.stringify(payload),
    });
    const result = await midtransResponse.json();
    if (!midtransResponse.ok || !result.token || !result.redirect_url) {
      console.error("Midtrans Snap create error", midtransResponse.status, result);
      return json({ error: result.error_messages?.join(", ") || "Gagal membuat transaksi Midtrans." }, 502);
    }

    const { error: insertError } = await db.from("order_payments").insert({
      order_id: order.id,
      provider_order_id: providerOrderId,
      snap_token: result.token,
      redirect_url: result.redirect_url,
      gross_amount: grossAmount,
      transaction_status: "created",
    });
    if (insertError) {
      console.error("Save payment error", insertError);
      return json({ error: "Transaksi dibuat, tetapi pencatatan lokal gagal. Hubungi admin; jangan membuat pembayaran baru." }, 500);
    }

    await db.from("orders").update({ payment_status: "pending" }).eq("id", order.id);
    return json({
      token: result.token,
      redirect_url: result.redirect_url,
      order_number: order.order_number,
    });
  } catch (error) {
    console.error(error);
    return json({ error: "Terjadi kesalahan saat menyiapkan pembayaran." }, 500);
  }
});
