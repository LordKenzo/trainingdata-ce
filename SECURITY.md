# Sicurezza

Se trovi una vulnerabilità **non aprire una issue pubblica**. Usa la funzione
*Report a vulnerability* (GitHub Security Advisories) di questo repository.
Rispondiamo entro 7 giorni.

Indica la versione (visibile nella schermata di accesso), i passi per riprodurre
il problema e l'impatto.

## Consigli per chi installa

- Usa HTTPS e segreti robusti (`JWT_SECRET`, `ENCRYPTION_KEY`: `openssl rand -base64 32`)
- Conserva `ENCRYPTION_KEY` in un posto sicuro: senza, i dati sanitari cifrati non si recuperano
- Tieni `APP_DEBUG=false` in produzione
- Fai backup regolari dei due database e della cartella `backend/storage/photos`
