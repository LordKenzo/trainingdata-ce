# TrainingData

**Self-hosted** management software for personal trainers and coaches. Install it
on your own server, add your clients and follow them.

> Early-stage project: features arrive one piece at a time.

License: **[GNU AGPL v3.0 or later](LICENSE)**.

## Local development

```bash
# MySQL (any MySQL 8 instance will do)
docker run -d --name td-mysql -e MYSQL_ROOT_PASSWORD=secret -p 3306:3306 mysql:8.0

# Backend on :8080
cd backend
composer install
cp .env.example .env          # DB_PASSWORD=secret, JWT_SECRET, ENCRYPTION_KEY
php bin/install.php --admin-email=admin@example.com
php -S localhost:8080 -t public

# Frontend on :5173
cd frontend
npm ci
npm run dev
```

The stack: React 18 + Vite + TypeScript + Tailwind 4 (frontend), PHP 8 + Slim 4 +
Eloquent (backend), MySQL 8. Schema changes go in idempotent migrations:
see `backend/scripts/_template-migration.sql`.

## Contributing

Pull requests are welcome: read [CONTRIBUTING.md](CONTRIBUTING.md). To
contribute you must accept the [CLA](CLA.md). For vulnerabilities see
[SECURITY.md](SECURITY.md).

## Third-party content

- Archivo font: SIL Open Font License
