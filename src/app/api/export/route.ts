import JSZip from "jszip";
import { NextResponse } from "next/server";
import { buildCsv } from "@/lib/csv";
import { getTodayISTDateString } from "@/lib/date";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 500 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [
    profileRes,
    clientsRes,
    contentRes,
    tasksRes,
    invoicesRes,
    invoiceItemsRes,
    paymentsRes,
  ] = await Promise.all([
    supabase
      .from("business_profile")
      .select("*")
      .eq("user_id", user.id),
    supabase
      .from("clients")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("content_items")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("invoices")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("invoice_items")
      .select("*")
      .eq("user_id", user.id),
    supabase
      .from("payments")
      .select("*")
      .eq("user_id", user.id)
      .order("paid_on", { ascending: true }),
  ]);

  const queryError =
    profileRes.error ??
    clientsRes.error ??
    contentRes.error ??
    tasksRes.error ??
    invoicesRes.error ??
    invoiceItemsRes.error ??
    paymentsRes.error;

  if (queryError) {
    return NextResponse.json({ error: queryError.message }, { status: 500 });
  }

  const zip = new JSZip();

  zip.file(
    "clients.csv",
    buildCsv(clientsRes.data ?? [], [
      "id",
      "name",
      "color",
      "instagram_handle",
      "phone",
      "drive_link",
      "canva_link",
      "retainer_amount",
      "billing_day",
      "deliverables",
      "notes",
      "archived",
      "created_at",
    ])
  );

  zip.file(
    "content_items.csv",
    buildCsv(contentRes.data ?? [], [
      "id",
      "client_id",
      "title",
      "type",
      "status",
      "due_date",
      "post_date",
      "caption",
      "asset_link",
      "approval_sent_at",
      "created_at",
    ])
  );

  zip.file(
    "tasks.csv",
    buildCsv(tasksRes.data ?? [], [
      "id",
      "client_id",
      "title",
      "due_date",
      "done",
      "created_at",
    ])
  );

  zip.file(
    "invoices.csv",
    buildCsv(invoicesRes.data ?? [], [
      "id",
      "client_id",
      "number",
      "issue_date",
      "due_date",
      "period_label",
      "status",
      "discount",
      "notes",
      "created_at",
    ])
  );

  zip.file(
    "invoice_items.csv",
    buildCsv(invoiceItemsRes.data ?? [], [
      "id",
      "invoice_id",
      "description",
      "quantity",
      "rate",
    ])
  );

  zip.file(
    "payments.csv",
    buildCsv(paymentsRes.data ?? [], [
      "id",
      "invoice_id",
      "amount",
      "paid_on",
      "method",
      "note",
    ])
  );

  zip.file(
    "business_profile.csv",
    buildCsv(profileRes.data ?? [], [
      "business_name",
      "owner_name",
      "phone",
      "email",
      "address",
      "upi_id",
      "bank_details",
      "invoice_prefix",
      "next_invoice_number",
      "default_due_days",
      "created_at",
    ])
  );

  const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });
  const dateStamp = getTodayISTDateString(0);

  return new NextResponse(new Uint8Array(zipBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="riucrm-backup-${dateStamp}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
