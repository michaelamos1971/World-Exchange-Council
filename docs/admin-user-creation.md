# Add users from the Admin Console

1. In the **World Exchange Counsel** Supabase project, open **SQL Editor**, paste the full contents of `supabase/migrations/0020_admin_create_user.sql`, and run it once.
2. Commit and push the changes from this checkout to the World Exchange Council GitHub repository.
3. After the app redeploys, sign in as an active admin and open **Admin Console → User maintenance → Add user**. Enter a name, email, and password. Member is the default role.

The new user can sign in with the password you set. Share it privately. No email is sent. The database checks the caller's role and status and creates the login and app records in one transaction. No Edge Function or browser service key is needed.

This SQL targets the current Supabase Auth email/password tables and sets the account email as confirmed. It does not invoke the Auth API's signup hooks or password policy. After deploying, verify that a new member can sign in and cannot access User maintenance.
