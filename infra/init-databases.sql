-- Create separate databases for each microservice
-- Note: fas_geography is already created via POSTGRES_DB env var
-- PostgreSQL does not support IF NOT EXISTS for CREATE DATABASE
-- This script only runs on first initialization (empty data volume)

SELECT 'CREATE DATABASE fas_auth' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_auth')\gexec
SELECT 'CREATE DATABASE fas_teams' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_teams')\gexec
SELECT 'CREATE DATABASE fas_geography' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_geography')\gexec
SELECT 'CREATE DATABASE fas_membership' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_membership')\gexec
SELECT 'CREATE DATABASE fas_competitions' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_competitions')\gexec
SELECT 'CREATE DATABASE fas_ingestion' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_ingestion')\gexec
SELECT 'CREATE DATABASE fas_news' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_news')\gexec
SELECT 'CREATE DATABASE fas_fascast' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_fascast')\gexec
