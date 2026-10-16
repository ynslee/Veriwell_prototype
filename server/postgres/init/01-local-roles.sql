\getenv app_password VERIWELL_APP_PASSWORD
\getenv test_password VERIWELL_TEST_PASSWORD

SELECT format(
    'CREATE ROLE veriwell_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE '
    'NOINHERIT NOBYPASSRLS PASSWORD %L',
    :'app_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veriwell_app')\gexec

SELECT format(
    'ALTER ROLE veriwell_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE '
    'NOINHERIT NOBYPASSRLS PASSWORD %L',
    :'app_password'
)\gexec

SELECT format(
    'CREATE ROLE veriwell_test LOGIN NOSUPERUSER CREATEDB NOCREATEROLE '
    'NOINHERIT NOBYPASSRLS PASSWORD %L',
    :'test_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veriwell_test')\gexec

SELECT format(
    'ALTER ROLE veriwell_test LOGIN NOSUPERUSER CREATEDB NOCREATEROLE '
    'NOINHERIT NOBYPASSRLS PASSWORD %L',
    :'test_password'
)\gexec

SELECT format('GRANT CONNECT ON DATABASE %I TO veriwell_app', current_database())\gexec
GRANT USAGE ON SCHEMA public TO veriwell_app;
