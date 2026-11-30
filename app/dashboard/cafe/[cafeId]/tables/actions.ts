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