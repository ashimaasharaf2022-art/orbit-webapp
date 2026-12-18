import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCtx } from "@/lib/session";
import { needAdmin } from "@/lib/access";
import { apiErrorResponse } from "@/lib/api-error-response";

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const optionalText = (value: unknown) => text(value) || null;
const isBoxLocation = (value: string) => /^Box\s*(0[1-9]|1[0-9]|20)$/i.test(value.trim());

export async function GET(request: NextRequest) {
  try {
    const ctx = await getCtx();
    const search = text(request.nextUrl.searchParams.get("search"));
    const category = text(request.nextUrl.searchParams.get("category"));
    const activeParam = request.nextUrl.searchParams.get("active");

    const rows = await prisma.stockItem.findMany({
      where: {
        companyId: ctx.companyId,
        ...(activeParam === "all" ? {} : { active: activeParam === "false" ? false : true }),
        ...(category ? { category } : {}),
        ...(search ? {
          OR: [
            { sku: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
            { category: { contains: search, mode: "insensitive" } },
            { location: { contains: search, mode: "insensitive" } },
          ],
        } : {}),
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(rows);
  } catch (error) {
    return apiErrorResponse(error, "[api/stock-items] GET", "Could not load stock items.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await getCtx();
    needAdmin(ctx, "Only an Owner or Admin can create stock items.");
    const body = await request.json();

    const sku = text(body.sku);
    const name = text(body.name);
    // StockPage sends openingQuantity; quantity is accepted for older callers.
    const openingQuantity = Number(body.openingQuantity ?? body.quantity ?? 0);
    const reorderLevel = Number(body.reorderLevel ?? 0);
    const location = optionalText(body.location);
    const storageType = text(body.storageType) || (location && isBoxLocation(location) ? "box" : "other");

    if (!sku || !name) {
      return NextResponse.json({ message: "SKU and item name are required." }, { status: 400 });
    }
    if (
      !Number.isInteger(openingQuantity) || openingQuantity < 0 ||
      !Number.isInteger(reorderLevel) || reorderLevel < 0
    ) {
      return NextResponse.json({ message: "Opening quantity and reorder level must be non-negative whole numbers." }, { status: 400 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.create({
        data: {
          companyId: ctx.companyId,
          sku,
          name,
          category: optionalText(body.category),
          unit: text(body.unit) || "pcs",
          location,
          storageType,
          reorderLevel,
          quantity: openingQuantity,
          active: true,
        },
      });

      if (openingQuantity > 0) {
        await tx.stockMovement.create({
          data: {
            companyId: ctx.companyId,
            stockItemId: item.id,
            type: "OPENING",
            quantity: openingQuantity,
            balanceAfter: openingQuantity,
            note: "Opening stock",
            createdById: ctx.memberId,
          },
        });
      }
      return item;
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Unique constraint")) {
      return NextResponse.json({ message: "An item with this SKU already exists." }, { status: 409 });
    }
    return apiErrorResponse(error, "[api/stock-items] POST", "Could not create stock item.");
  }
}
