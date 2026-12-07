"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function createCafeTable(
  cafeId: string,
  formData: FormData,
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Please sign in first." };
  }

  const value = formData.get("tableNumber");

  if (
    typeof value !== "string" ||
    !/^[1-9]\d{0,3}$/.test(value.trim())
  ) {
    return { error: "Enter a table number between 1 and 9999." };
  }

  const tableNumber = Number(value.trim());

  try {
    const result = await db.query<{ id: string }>(
      `INSERT INTO cafe_table (cafe_id, table_number)
       SELECT cafe_id, $3
       FROM cafe_member
       WHERE cafe_id::text = $1
         AND user_id = $2
         AND role = 'owner'
       ON CONFLICT (cafe_id, table_number) DO NOTHING
       RETURNING id`,
      [cafeId, session.user.id, tableNumber],
    );

    if (result.rows.length === 0) {
      return {
        error:
          "This table number already exists, or you do not have permission.",
      };
    }

    return { success: true };
  } catch {
    return { error: "Could not create the table. Please try again." };
  }
}

export async function updateTableStatus(
  cafeId: string,
  tableId: string,
  isActive: boolean,
) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return { error: "Please sign in first." };
  }

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (
    typeof cafeId !== "string" ||
    typeof tableId !== "string" ||
    !uuidPattern.test(cafeId) ||
    !uuidPattern.test(tableId) ||
    typeof isActive !== "boolean"
  ) {
    return { error: "Invalid table request." };
  }

  try {
    const result = await db.query<{ id: string }>(
      `UPDATE cafe_table AS tables
       SET is_active = $3
       FROM cafe_member AS member
       WHERE tables.id = $1
         AND tables.cafe_id = $2
         AND member.cafe_id = tables.cafe_id
         AND member.user_id = $4
         AND member.role = 'owner'
       RETURNING tables.id`,
      [tableId, cafeId, isActive, session.user.id],
    );

    if (result.rows.length === 0) {
      return {
        error: "Table not found or you do not have permission.",
      };
    }

    return { success: true };
  } catch {
    return {
      error: "Could not update the table. Please try again.",
    };
  }
}``