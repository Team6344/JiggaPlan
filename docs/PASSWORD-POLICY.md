# Local account password policy — JiggaPlan 1.0.0

The Hub remains private and local. New Coach and Student accounts and their Admin-issued password resets accept 8–128 characters; Admin accounts retain 12–128 characters. No required uppercase, lowercase, digit, or symbol classes are imposed. Unique passwords per account are still recommended. Use the existing Generate unique password option when convenient.

Existing passwords, account IDs, records and sessions are not changed simply by upgrading. The legacy bootstrap alias "coach" is still an Admin account and therefore keeps the Admin policy; fresh Hub bootstrap and offline Admin credential recovery retain their 12–128-character requirements.

Only an Admin can create accounts or reset active non-admin credentials. A non-admin account cannot be promoted to Admin on the strength of an old password digest (which cannot prove length). Changing its role to Admin requires entering a **new** 12–128-character password in the same account editor action; the Hub updates the credential and role atomically, revokes the promoted account's current sessions, and audits the change without recording the password. Ordinary account edits, including non-admin role/scope changes, do not modify existing passwords.

The salted scrypt format and password verification remain unchanged. Credentials are never included in portable planning exports or audit responses. Admin accounts cannot be reset through the ordinary non-admin reset endpoint. The offline host recovery procedure remains available.

Upgrade Hub first for the relaxed minima and safe Admin promotion. Older Hub versions retain their original 12-character requirement; the new client blocks Admin promotion on an older Hub. Upgrading does not force a password reset or change any existing account's role or scope.
