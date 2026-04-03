-- Database Fix Script for Pagga Backend
-- This script fixes the employee_count column type mismatch

-- Step 1: Drop any existing incompatible data
-- Clear employee_count values that cannot be converted to integers
UPDATE partners SET employee_count = NULL WHERE employee_count !~ '^[0-9]+$';

-- Step 2: Ensure column is correct type (varchar for string values like "1-10", "10-50")
-- If you want to keep range values like "1-10"
ALTER TABLE partners ALTER COLUMN employee_count TYPE varchar(50);

-- Alternative Step 2b: If you want integer only (uncomment below and comment above)
-- ALTER TABLE partners ALTER COLUMN employee_count TYPE varchar(50);
-- Then update your Go model to match

-- Step 3: Verify the change
SELECT column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_name = 'partners' AND column_name = 'employee_count';

-- Step 4: Check data
SELECT id, legal_name, employee_count FROM partners LIMIT 5;
