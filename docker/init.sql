-- Bootstrap a fresh local volume as the container superuser.
CREATE ROLE clearance_migrator LOGIN PASSWORD 'local-migrate';
CREATE ROLE clearance_app LOGIN PASSWORD 'local-app' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
ALTER DATABASE clearance OWNER TO clearance_migrator;
REVOKE ALL ON DATABASE clearance FROM PUBLIC;
GRANT CONNECT ON DATABASE clearance TO clearance_app;
CREATE EXTENSION vector;
CREATE ROLE clearance_indexer LOGIN PASSWORD 'local-indexer' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
GRANT CONNECT ON DATABASE clearance TO clearance_indexer;

-- The isolated public demo uses its own database and three distinct roles.
-- The customer roles above have no CONNECT privilege on this database, and the
-- demo roles below have no CONNECT privilege on the customer database.
CREATE ROLE clearance_demo_migrator LOGIN PASSWORD 'local-demo-migrate';
CREATE ROLE clearance_demo_app LOGIN PASSWORD 'local-demo-app' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
CREATE ROLE clearance_demo_indexer LOGIN PASSWORD 'local-demo-indexer' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
CREATE DATABASE clearance_demo OWNER clearance_demo_migrator;
REVOKE ALL ON DATABASE clearance_demo FROM PUBLIC;
GRANT CONNECT ON DATABASE clearance_demo TO clearance_demo_app, clearance_demo_indexer;
\connect clearance_demo
CREATE EXTENSION vector;
