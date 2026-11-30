BEGIN;

ALTER TABLE cafe_order
  ADD COLUMN order_source TEXT NOT NULL DEFAULT 'online'
    CHECK (order_source IN ('online', 'pos')),
  ADD COLUMN order_type TEXT NOT NULL DEFAULT 'pickup'
    CHECK (order_type IN ('pickup', 'dine_in', 'takeaway')),
  ADD COLUMN created_by_user_id TEXT REFERENCES "user"(id);

ALTER TABLE cafe_order
  ADD CONSTRAINT cafe_order_source_type_check
  CHECK (
    (
      order_source = 'online'
      AND order_type = 'pickup'
    )
    OR
    (
      order_source = 'pos'
      AND order_type IN ('dine_in', 'takeaway')
      AND created_by_user_id IS NOT NULL
    )
  );

COMMIT;