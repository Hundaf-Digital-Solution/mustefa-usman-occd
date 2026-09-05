-- Mustefa Usman OCCD Database Initialization
-- Creates foundational extensions and performance configurations

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Log completion
DO $$
BEGIN
  RAISE NOTICE 'OCCD Database initialization script finished.';
END $$;
