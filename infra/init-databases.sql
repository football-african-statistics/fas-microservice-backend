-- Create separate databases for each microservice
CREATE DATABASE fas_auth;

-- fas_geography is created by default (POSTGRES_DB env var)
-- Each service connects to its own database:
--   geography-service → fas_geography
--   auth-service      → fas_auth
