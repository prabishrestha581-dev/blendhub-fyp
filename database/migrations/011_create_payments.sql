-- Migration 011: Cash and Khalti payment integration
-- Requires migrations 001–010.

BEGIN;

-- Update the order status constraint.
ALTER TABLE cafe_order
DROP CONSTRAINT cafe_order_status_check;

ALTER TABLE cafe_order
ADD CONSTRAINT cafe_order_status_check
CHECK (
    status IN (
        'awaiting_payment',
        'pending',
        'accepted',
        'preparing',
        'ready',
        'completed',
        'cancelled'
    )
);

-- Create payment table.
CREATE TABLE payment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES cafe_order(id) ON DELETE RESTRICT,

    payment_method TEXT NOT NULL
        CHECK (payment_method IN ('cash', 'khalti')),

    payment_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
            payment_status IN (
                'pending',
                'paid',
                'failed',
                'cancelled',
                'expired',
                'refunded'
            )
        ),

    amount NUMERIC(12, 2) NOT NULL
        CHECK (amount > 0),

    pidx TEXT UNIQUE,

    transaction_id TEXT UNIQUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    paid_at TIMESTAMPTZ,

    payment_url TEXT,

    initiation_started_at TIMESTAMPTZ,

    callback_token UUID UNIQUE
);

-- Improve payment lookup by order.
CREATE INDEX idx_payment_order_id
ON payment(order_id);

-- Allow only one successful payment per order.
CREATE UNIQUE INDEX idx_payment_successful_order
ON payment(order_id)
WHERE payment_status = 'paid';

-- Prevent duplicate pending Khalti sessions.
CREATE UNIQUE INDEX idx_payment_active_khalti
ON payment(order_id)
WHERE payment_method = 'khalti'
    AND payment_status = 'pending';

-- Prevent duplicate cash payment records.
CREATE UNIQUE INDEX idx_payment_cash_order
ON payment(order_id)
WHERE payment_method = 'cash';

COMMIT;