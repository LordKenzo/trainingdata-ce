# Contributing to TrainingData

Thanks for your interest! Bugs, ideas and pull requests are welcome.

## Before you start

- **Bugs**: open an issue with the steps to reproduce, what you expected and what happened
- **New features**: open an issue first to discuss it, so you don't work on something that won't be accepted
- **Vulnerabilities**: do not open public issues, follow [SECURITY.md](SECURITY.md)

## Pull requests

1. Start from `main` and keep the PR small and focused on a single topic
2. The frontend must pass `npm run build` (typecheck + legacy colors check)
3. PHP files must pass `php -l`
4. Schema changes: an **idempotent** migration in `backend/scripts/`
   (start from `_template-migration.sql`) and update `backend/data/schema.sql` as well
5. UI: use the color tokens (`bg-surface`, `text-fg`, …) and the components in
   `frontend/src/components/ui`; pages must work in both light and dark themes
6. UI texts go in `frontend/src/i18n/locales/it.json` **and** `en.json`

## CLA

To merge a PR you must accept the [Contributor License Agreement](CLA.md): just
write in the PR description

> I have read and accept the TrainingData CLA.

The CLA is needed because the TrainingData mobile apps are distributed under a
different license: without it, the contributed code could not be used there as
well. The code remains available under the AGPL license in this repository.
