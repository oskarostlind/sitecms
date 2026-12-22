import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { db } from "@/lib/db";
import { media } from "@/lib/db/schema";
import { getT } from "@/lib/ui-lang-server";
import { requireUser, type AuthUser } from "@/lib/guard";
import { checkUploadPermission } from "@/lib/permissions/guard";
import {
  MAX_UPLOAD_BYTES,
  formatMaxUploadSize,
  isAllowedImageType,
} from "@/lib/actions/upload";

export const runtime = "nodejs";

/**
 * POST /api/upload
 * multipart/form-data: { file: File, siteId: string }
 *
 * Kräver inloggning + åtkomst till siteId med behörighet att ladda upp
 * (checkUploadPermission, fas 4) och att sajten inte är låst
 * (docs/BILLING.md). Sparar
 * filen i Vercel Blob med slumpad suffix, registrerar den i media-tabellen
 * och returnerar { url }.
 */
export async function POST(req: NextRequest) {
  const t = await getT();
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      {
        error:
          t("Bilduppladdning är inte konfigurerad ännu. Hör av dig till oss så ordnar vi det.", "Image upload is not configured yet. Get in touch and we'll sort it out."),
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: t("Ogiltig förfrågan.", "Invalid request.") },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const siteId = formData.get("siteId");

  if (!(file instanceof File) || typeof siteId !== "string" || !siteId) {
    return NextResponse.json(
      { error: t("Fil eller sajt saknas i förfrågan.", "The file or site is missing from the request.") },
      { status: 400 }
    );
  }

  let user: AuthUser | null = null;
  try {
    user = await requireUser();
  } catch {
    user = null;
  }

  // Åtkomst + behörighet (fas 4: media.manage eller någon innehållsbehörighet,
  // eftersom bildfälten i redigeringsvyerna laddar upp här) + låst sajt
  // (docs/BILLING.md: inga nya uppladdningar) i en kontroll.
  const check = await checkUploadPermission(user, siteId);
  if (!check.ok) {
    if (check.code === "locked") {
      return NextResponse.json({ error: check.error, code: "locked" }, { status: 403 });
    }
    if (check.code === "forbidden") {
      return NextResponse.json({ error: check.error, code: "forbidden" }, { status: 403 });
    }
    return NextResponse.json(
      { error: t("Du har inte åtkomst till den här sajten.", "You don't have access to this site.") },
      { status: 403 }
    );
  }

  if (!isAllowedImageType(file.type)) {
    return NextResponse.json(
      { error: t("Filtypen stöds inte. Använd JPG, PNG, WEBP, GIF eller SVG.", "This file type is not supported. Use JPG, PNG, WEBP, GIF or SVG.") },
      { status: 400 }
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: t(`Bilden är för stor. Max ${formatMaxUploadSize()}.`, `The image is too large. Max ${formatMaxUploadSize()}.`) },
      { status: 400 }
    );
  }

  try {
    const blob = await put(`sites/${siteId}/${file.name}`, file, {
      access: "public",
      addRandomSuffix: true,
    });

    await db.insert(media).values({
      siteId,
      url: blob.url,
      filename: file.name,
      contentType: file.type,
      size: file.size,
    });

    return NextResponse.json({ url: blob.url });
  } catch (err) {
    console.error("POST /api/upload: uppladdning misslyckades", err);
    return NextResponse.json(
      { error: t("Uppladdningen misslyckades. Försök igen.", "The upload failed. Please try again.") },
      { status: 500 }
    );
  }
}
