-- Optional manual migration. The API also performs this migration on startup.
ALTER TABLE customers
ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'customer';

UPDATE customers
SET role = 'customer'
WHERE role IS NULL;
