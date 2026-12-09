# TrainingData

Gestionale **self-hosted** per personal trainer e preparatori. Lo installi sul
tuo server, ci carichi i tuoi clienti e li segui.

> Progetto agli inizi: le funzioni arrivano un pezzo alla volta.

Licenza: **[GNU AGPL v3.0 o successiva](LICENSE)**.

## Sviluppo in locale

```bash
# MySQL (qualsiasi istanza MySQL 8 va bene)
docker run -d --name td-mysql -e MYSQL_ROOT_PASSWORD=secret -p 3306:3306 mysql:8.0

# Backend su :8080
cd backend
composer install
cp .env.example .env          # DB_PASSWORD=secret, JWT_SECRET, ENCRYPTION_KEY
php bin/install.php --admin-email=admin@example.com
php -S localhost:8080 -t public

# Frontend su :5173
cd frontend
npm ci
npm run dev
```

Lo stack: React 18 + Vite + TypeScript + Tailwind 4 (frontend), PHP 8 + Slim 4 +
Eloquent (backend), MySQL 8. Le modifiche allo schema vanno in migration
idempotenti: vedi `backend/scripts/_template-migration.sql`.

## Contribuire

Le pull request sono benvenute: leggi [CONTRIBUTING.md](CONTRIBUTING.md). Per
contribuire serve accettare il [CLA](CLA.md). Per le vulnerabilità vedi
[SECURITY.md](SECURITY.md).

## Contenuti di terzi

- Font Archivo: SIL Open Font License
