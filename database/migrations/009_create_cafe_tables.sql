CREATE TABLE cafe_table (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cafe_id UUID NOT NULL REFERENCES cafe(id),
  table_number INTEGER NOT NULL CHECK (table_number > 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (cafe_id, table_number)
);