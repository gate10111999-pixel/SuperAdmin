# Gateflow · Client Management

This is a Phase 1 upgrade for the existing Gateflow-Onboarding installation. Keep the old folders as a backup. The separate Client Admin app stays unchanged. No migration, database grants or new passwords are needed.

## 1. Add the two GET routes

Extract this folder into /Users/saneforce/Mani. Run in macOS Terminal.

```bash
cd /Users/saneforce/Mani/Gateflow-Directory
bash install.sh /Users/saneforce/Mani/gateflow-api
```

The installer checks PHP syntax, copies the two new PHP files, backs up routes/web.php before appending a require line, clears the Laravel route cache and lists routes. Look for GET api/clients and GET api/clients/{id}. The old POST routes stay in place. If your API server is already running on port 8000, leave it running. Otherwise open another terminal.

```bash
cd /Users/saneforce/Mani/gateflow-api
php artisan serve
```

Manual alternative if you have customized routes: copy api/GateflowDirectoryController.php to app/Http/Controllers/Api/ and api/gateflow-directory.php to routes/. Add `require __DIR__.'/gateflow-directory.php';` once inside routes/web.php, outside other groups. Run php artisan route:clear.

## 2. Start the Super Admin project

Stop the previous Super Admin Vite server with Control+C in its terminal to free 5173. Keep Laravel running.

```bash
cd /Users/saneforce/Mani/Gateflow-Directory/Gateflow-Super-Admin
npm ci
npm run dev
```

Open http://127.0.0.1:5173/#clients and sign in with your Super Admin account. Use the same hostname throughout.

If your old React project has local edits, merge only src/Directory.tsx, src/directory.css, the Directory import and clients render branch from src/Dashboard.tsx, plus the View all clients link from src/CreateClient.tsx. The package versions match the original onboarding project.

## 3. Verify with local data

- While signed in, compare All clients against SELECT COUNT(*) FROM gateflow_db.gateflow_clients in Workbench.
- Search by name, email, database or GF-0001. Click a card to filter. Counts are global. Setup incomplete can also be Enabled because access and setup are separate.
- Open one client and compare the admin activation and last login with the client account. Missing admin data is shown as unavailable. No password, activation code or mobile is returned by these GET endpoints.
- After creating a client, copy the one-time activation code privately before using View all clients. The latest entry appears first.
- With no session, GET /api/clients using Accept application/json should return 401. An authenticated non-super-admin web user should receive 403.
- A 404 usually means the routes were not loaded. Recheck php artisan route:list --path=api/clients. For an API outage, confirm Laravel is running at 127.0.0.1:8000.
- Client list queries use the central registry. Only the details route reads the specific client's users table using the existing GateflowTenant service. Creation, reissue and authentication use the existing backend. Editing, suspending, billing and activation-wide reporting are outside Phase 1.

## Undo this upgrade

Stop the new Vite server and restart the previous Super Admin project. Remove only the gateflow-directory.php require line from routes/web.php and run php artisan route:clear. This leaves your records unchanged.
