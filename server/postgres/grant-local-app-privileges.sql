REVOKE ALL PRIVILEGES ON TABLE
    auth_user,
    accounts_accountprofile,
    django_session,
    django_admin_log,
    django_content_type,
    token_blacklist_blacklistedtoken,
    token_blacklist_outstandingtoken,
    glucose_entries,
    tags,
    glucose_entry_tags
FROM veriwell_app;

GRANT SELECT, INSERT, UPDATE ON TABLE auth_user TO veriwell_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE accounts_accountprofile TO veriwell_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE django_session TO veriwell_app;
GRANT SELECT, INSERT ON TABLE django_admin_log TO veriwell_app;
GRANT SELECT ON TABLE django_content_type TO veriwell_app;
GRANT SELECT, INSERT ON TABLE token_blacklist_blacklistedtoken TO veriwell_app;
GRANT SELECT, INSERT ON TABLE token_blacklist_outstandingtoken TO veriwell_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE glucose_entries TO veriwell_app;
GRANT SELECT, INSERT, UPDATE ON TABLE tags TO veriwell_app;
GRANT SELECT, INSERT, DELETE ON TABLE glucose_entry_tags TO veriwell_app;

REVOKE ALL PRIVILEGES ON SEQUENCE
    auth_user_id_seq,
    accounts_accountprofile_id_seq,
    token_blacklist_blacklistedtoken_id_seq,
    token_blacklist_outstandingtoken_id_seq,
    glucose_entry_tags_id_seq
FROM veriwell_app;

GRANT USAGE ON SEQUENCE
    auth_user_id_seq,
    accounts_accountprofile_id_seq,
    token_blacklist_blacklistedtoken_id_seq,
    token_blacklist_outstandingtoken_id_seq,
    glucose_entry_tags_id_seq
TO veriwell_app;

-- Translation release metadata is public app content, isolated from health data.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    i18n_keys, i18n_releases, i18n_release_keys
TO veriwell_app;
GRANT USAGE ON SEQUENCE i18n_release_keys_id_seq TO veriwell_app;
