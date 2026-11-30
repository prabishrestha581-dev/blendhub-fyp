BEGIN;

ALTER TABLE cafe_table
  ADD CONSTRAINT cafe_table_cafe_id_id_unique
  UNIQUE (cafe_id, id);

ALTER TABLE cafe_order
  ADD COLUMN table_id UUID;

ALTER TABLE cafe_order
  ADD CONSTRAINT cafe_order_table_same_cafe_fk
  FOREIGN KEY (cafe_id, table_id)
  REFERENCES cafe_table (cafe_id, id);

ALTER TABLE cafe_order
  DROP CONSTRAINT cafe_order_source_type_check;

ALTER TABLE cafe_order
  ADD CONSTRAINT cafe_order_source_type_check
  CHECK (
    (
      order_source = 'online'
      AND (
        (order_type = 'pickup' AND table_id IS NULL)
        OR
        (order_type = 'dine_in' AND table_id IS NOT NULL)
      )
    )
    OR
    (
      order_source = 'pos'
      AND order_type IN ('dine_in', 'takeaway')
      AND created_by_user_id IS NOT NULL
      AND (order_type = 'dine_in' OR table_id IS NULL)
    )
  );

COMMIT;