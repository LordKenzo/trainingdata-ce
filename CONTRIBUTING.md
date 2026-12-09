# Contribuire a TrainingData

Grazie per l'interesse! Bug, idee e pull request sono benvenuti.

## Prima di iniziare

- **Bug**: apri una issue con i passi per riprodurlo, cosa ti aspettavi e cosa è successo
- **Nuove funzioni**: apri prima una issue per parlarne, così non lavori su qualcosa che non verrà accettato
- **Vulnerabilità**: non aprire issue pubbliche, segui [SECURITY.md](SECURITY.md)

## Pull request

1. Parti da `main` e tieni la PR piccola e su un solo argomento
2. Il frontend deve passare `npm run build` (typecheck + controllo dei colori legacy)
3. I file PHP devono passare `php -l`
4. Modifiche allo schema: una migration **idempotente** in `backend/scripts/`
   (parti da `_template-migration.sql`) e aggiorna anche `backend/data/schema.sql`
5. Interfaccia: usa i token di colore (`bg-surface`, `text-fg`, …) e i componenti in
   `frontend/src/components/ui`; le pagine devono funzionare in tema chiaro e scuro
6. Testi dell'interfaccia in `frontend/src/i18n/locales/it.json` **ed** `en.json`

## CLA

Per unire una PR serve accettare il [Contributor License Agreement](CLA.md): basta
scrivere nella descrizione della PR

> Ho letto e accetto il CLA di TrainingData.

Il CLA serve perché le app mobili di TrainingData sono distribuite con un'altra
licenza: senza, il codice dei contributi non potrebbe essere usato anche lì. Il
codice resta comunque disponibile con licenza AGPL in questo repository.
