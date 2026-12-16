-- Copied from:
-- /home/fabian/Documents/Football African Statistics/Repositories/Backend/
--   fas-microservice-backend/infra/init-databases.sql
-- Creates the 8 databases that the pipeline expects in PostgreSQL.
-- Note: fas_geography usually already exists because POSTGRES_DB creates it on startup.

SELECT 'CREATE DATABASE fas_auth' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_auth')\gexec
SELECT 'CREATE DATABASE fas_teams' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_teams')\gexec
SELECT 'CREATE DATABASE fas_geography' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_geography')\gexec
SELECT 'CREATE DATABASE fas_membership' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_membership')\gexec
SELECT 'CREATE DATABASE fas_competitions' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_competitions')\gexec
SELECT 'CREATE DATABASE fas_ingestion' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_ingestion')\gexec
SELECT 'CREATE DATABASE fas_news' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_news')\gexec
SELECT 'CREATE DATABASE fas_fascast' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_fascast')\gexec
