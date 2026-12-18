import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveClientToken } from "@/lib/client-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/events";

/** Umur signed URL file asli: 60 detik (AGENTS.md invarian 2). */
const ORIGINAL_URL_TTL_SECONDS = 60;

/**
 * GET /api/client/[token]/deliverables/[id]/download — file ASLI untuk klien (PRD F7).
 *
 * a. identitas   → token
 * b. kepemilikan → karya dicari dengan project_id dari token
 * c. status      → proyek `paid` atau `completed`; sebelum itu 403.
 *
 * Inilah satu-satunya tempat path bucket `originals` dipakai untuk klien,
 * dan hanya SETELAH lunas (invarian 4). Yang bisa diunduh hanya versi yang
 * disetujui klien, karena itu yang dibayar.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/client/[token]/deliverables/[id]/download">) {
  const { token, id } = await ctx.params;
  const project = await resolveClientToken(token);
  if (!project || !z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Karya tidak ditemukan." }, { status: 404 });
  }
  if (project.status !== "paid" && project.status !== "completed") {
    return NextResponse.json({ error: "File asli terbuka setelah pembayaran lunas." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data: deliverable } = await admin
    .from("deliverables")
    .select("version, original_path, original_filename")
    .eq("id", id)
    .eq("project_id", project.id)
    .eq("status", "ready")
    .eq("client_decision", "approved")
    .maybeSingle();
  if (!deliverable) return NextResponse.json({ error: "Karya tidak ditemukan." }, { status: 404 });

  const { data, error } = await admin.storage
    .from("originals")
    .createSignedUrl(deliverable.original_path, ORIGINAL_URL_TTL_SECONDS, {
      download: deliverable.original_filename,
    });
  if (error || !data) {
    console.error("[klien] gagal membuat signed URL original", error?.message);
    return NextResponse.json({ error: "File belum bisa diunduh. Coba lagi." }, { status: 500 });
  }

  await logEvent(project.id, "client", "original_downloaded", { version: deliverable.version });

  const response = NextResponse.redirect(data.signedUrl, 302);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
