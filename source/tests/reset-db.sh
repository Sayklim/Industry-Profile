#!/bin/sh
# Empties the test database (tables stay) so the API test starts from a fresh install with the 3 seed profiles.
set -e
sudo mariadb idx -e "SET FOREIGN_KEY_CHECKS=0; TRUNCATE users; TRUNCATE profiles; TRUNCATE site; TRUNCATE news; TRUNCATE revisions; TRUNCATE uploads; TRUNCATE audit_log; TRUNCATE kv_store;"
redis-cli --scan --pattern 'idx:*' | xargs -r redis-cli del > /dev/null
