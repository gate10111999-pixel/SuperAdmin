#!/bin/bash
set -eu
cd "$(dirname "$0")"
root="${1:?Pass the gateflow-api directory}"
routes="$root/routes/web.php"
controller="$root/app/Http/Controllers/Api/GateflowDirectoryController.php"
extra="$root/routes/gateflow-directory.php"
test -f "$root/artisan" && test -f "$root/app/Services/GateflowTenant.php" && grep -q 'gateflow-onboarding.php' "$routes" || { echo 'Check your API path and existing onboarding installation.'; exit 1; }
php -l api/GateflowDirectoryController.php
php -l api/gateflow-directory.php
for dst in "$controller" "$extra"; do
 src="api/$(basename "$dst")"
 if test -e "$dst" && ! cmp -s "$src" "$dst"; then echo "Review existing $dst first"; exit 1; fi
done
cp api/GateflowDirectoryController.php "$controller"
cp api/gateflow-directory.php "$extra"
if ! grep -q 'gateflow-directory.php' "$routes"; then
 if grep -q '?>' "$routes"; then echo 'Add the require line manually inside PHP.'; exit 1; fi
 backup="$root/storage/web-before-directory-$(date +%Y%m%d%H%M%S).bak"
 cp "$routes" "$backup"
 echo "Backup saved to $backup"
 printf "\nrequire __DIR__.'/gateflow-directory.php';\n" >> "$routes"
 php -l "$routes" || { cp "$backup" "$routes"; exit 1; }
fi
cd "$root"
php artisan route:clear
php artisan route:list --path=api/clients
