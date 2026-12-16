-- Copiado de:
-- /home/fabian/Documents/Football African Statistics/Repositories/Backend/
--   fas-microservice-backend/infra/init-databases.sql
-- Crea las 7 bases que el pipeline (buildspec.yml:128-137) espera en PostgreSQL.
-- Nota: fas_geography suele existir ya porque POSTGRES_DB la crea al arrancar.

SELECT 'CREATE DATABASE fas_auth' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_auth')\gexec
SELECT 'CREATE DATABASE fas_teams' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_teams')\gexec
SELECT 'CREATE DATABASE fas_geography' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_geography')\gexec
SELECT 'CREATE DATABASE fas_membership' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_membership')\gexec
SELECT 'CREATE DATABASE fas_competitions' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_competitions')\gexec
SELECT 'CREATE DATABASE fas_ingestion' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_ingestion')\gexec
SELECT 'CREATE DATABASE fas_news' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fas_news')\gexec
