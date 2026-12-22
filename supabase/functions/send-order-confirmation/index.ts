import { createClient } from "jsr:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function esc(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function ntd(amount: unknown) {
  const value = Number(amount);
  const safe = Number.isFinite(value) ? value : 0;
  return `NT$${safe.toLocaleString("en-US")}`;
}

function when(value: unknown) {
  const date = new Date(String(value || ""));
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

type Item = { name?: unknown; qty?: unknown; price?: unknown };

function itemsOf(value: unknown): Item[] {
  return Array.isArray(value) ? value : [];
}

function unitPrice(item: Item) {
  const qty = Number(item.qty);
  const line = Number(item.price);
  if (Number.isFinite(qty) && qty > 0 && Number.isFinite(line) && line % qty === 0) return line / qty;
  return Number.isFinite(line) ? line : 0;
}

function row(label: string, value: string) {
  return `<tr>
    <td style="padding:8px 0;border-bottom:1px solid #e6e6e6;font-family:Georgia,'Times New Roman',serif;font-size:13px;letter-spacing:0.04em;color:#555555;">${esc(label)}</td>
    <td style="padding:8px 0;border-bottom:1px solid #e6e6e6;font-family:Georgia,'Times New Roman',serif;font-size:15px;color:#111111;text-align:right;">${esc(value)}</td>
  </tr>`;
}

function letter(order: Record<string, unknown>) {
  const items = itemsOf(order.items);
  const goods = items.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  const shipping = Number(order.shipping) || 0;
  const total = Number(order.total) || 0;
  const discount = goods + shipping - total;
  const name = String(order.name || "").trim() || "customer";
  const lines = [
    row("Order ID", String(order.id || "")),
    row("Order Date", when(order.created_at)),
    row("Customer Name", String(order.name || "")),
  ];
  items.forEach((item) => {
    lines.push(row("Product Name", String(item.name || "")));
    lines.push(row("Product Quantity", String(Number(item.qty) || 0)));
    lines.push(row("Product Price", ntd(unitPrice(item))));
  });
  lines.push(row("Subtotal", ntd(goods)));
  if (discount > 0) lines.push(row("Member discount", ntd(discount)));
  lines.push(row("Shipping Fee", shipping ? ntd(shipping) : "NT$0"));
  lines.push(row("Total Amount", ntd(total)));
  lines.push(row("7-Eleven Pickup Store", String(order.store || "")));
  lines.push(row("Order Status", "Approved"));
  const text = [
    `Dear ${name},`,
    "",
    "Thank you for shopping with BiJulia!",
    "",
    "Your payment has been confirmed, and your order has been approved.",
    "",
    "Order Details:",
    `Order ID: ${order.id || ""}`,
    `Order Date: ${when(order.created_at)}`,
    `Customer Name: ${order.name || ""}`,
    ...items.flatMap((item) => [
      `Product Name: ${item.name || ""}`,
      `Product Quantity: ${Number(item.qty) || 0}`,
      `Product Price: ${ntd(unitPrice(item))}`,
    ]),
    `Subtotal: ${ntd(goods)}`,
    ...(discount > 0 ? [`Member discount: ${ntd(discount)}`] : []),
    `Shipping Fee: ${shipping ? ntd(shipping) : "NT$0"}`,
    `Total Amount: ${ntd(total)}`,
    `7-Eleven Pickup Store: ${order.store || ""}`,
    "Order Status: Approved",
    "",
    "Your order will be prepared for shipment.",
    "",
    "Thank you for supporting BiJulia.",
    "",
    "BiJulia Studio",
  ].join("\n");
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2f2f2;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e6e6e6;">
        <tr><td style="padding:36px 28px 0;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1;letter-spacing:0.04em;color:#111111;">BiJulia</td></tr>
        <tr><td style="padding:22px 28px 8px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.7;color:#111111;">
          Dear ${esc(name)},<br><br>
          Thank you for shopping with BiJulia!<br><br>
          Your payment has been confirmed, and your order has been approved.
        </td></tr>
        <tr><td style="padding:22px 28px 6px;font-family:Georgia,'Times New Roman',serif;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#111111;">Order Details</td></tr>
        <tr><td style="padding:0 28px 8px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${lines.join("")}</table>
        </td></tr>
        <tr><td style="padding:22px 28px 36px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.7;color:#111111;">
          Your order will be prepared for shipment.<br><br>
          Thank you for supporting BiJulia.<br><br>
          BiJulia Studio
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { html, text };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, code: "method" }, 405);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const key = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const resendKey = Deno.env.get("RESEND_API_KEY") || "";
  const from = Deno.env.get("RESEND_FROM") || "";
  if (!url || !key) return json({ ok: false, code: "unconfigured" });
  if (!resendKey) return json({ ok: false, code: "unconfigured" });
  if (!from) return json({ ok: false, code: "from" });

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader) return json({ ok: false, code: "forbidden" }, 401);
  const supabase = createClient(url, key, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return json({ ok: false, code: "forbidden" }, 401);
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError || (profile?.role !== "super_admin" && profile?.role !== "administrator")) {
    return json({ ok: false, code: "forbidden" }, 403);
  }

  let orderId = "";
  try {
    const body = await req.json();
    orderId = String(body?.orderId || "");
  } catch {
    orderId = "";
  }
  if (!orderId) return json({ ok: false, code: "missing" });

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("id, created_at, name, gmail, store, items, shipping, total, status")
    .eq("id", orderId)
    .maybeSingle();
  if (orderError || !order) return json({ ok: false, code: "missing" });
  if (order.status !== "approved") return json({ ok: false, code: "not-approved" });
  const gmail = String(order.gmail || "").trim();
  if (!/@/.test(gmail)) return json({ ok: false, code: "no-address" });

  const message = letter(order);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [gmail],
      subject: "BiJulia — Your Order Has Been Confirmed!",
      html: message.html,
      text: message.text,
    }),
  });
  if (!response.ok) return json({ ok: false, code: "resend" });
  return json({ ok: true });
});
