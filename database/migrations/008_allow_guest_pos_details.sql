BEGIN;

ALTER TABLE cafe_order
  ALTER COLUMN customer_name DROP NOT NULL,
  ALTER COLUMN customer_phone DROP NOT NULL;

ALTER TABLE cafe_order
  ADD CONSTRAINT cafe_order_online_customer_check
  CHECK (
    order_source <> 'online'
    OR (
      customer_name IS NOT NULL
      AND customer_phone IS NOT NULL
    )
  );

COMMIT;
