-- Bootstrap a fresh local volume as the container superuser.
CREATE ROLE clearance_migrator LOGIN PASSWORD 'local-migrate';
CREATE ROLE clearance_app LOGIN PASSWORD 'local-app' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
ALTER DATABASE clearance OWNER TO clearance_migrator;
REVOKE ALL ON DATABASE clearance FROM PUBLIC;
GRANT CONNECT ON DATABASE clearance TO clearance_app;
CREATE EXTENSION vector;
CREATE ROLE clearance_indexer LOGIN PASSWORD 'local-indexer' NOSUPERUSER NOCREATEROLE NOCREATEDB NOBYPASSRLS;
GRANT CONNECT ON DATABASE clearance TO clearance_indexer;
