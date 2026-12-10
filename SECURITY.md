# Security

If you find a vulnerability, **do not open a public issue**. Use the
*Report a vulnerability* feature (GitHub Security Advisories) of this repository.
We reply within 7 days.

Please include the version (shown on the sign-in screen), the steps to reproduce
the problem and its impact.

## Advice for people who install it

- Use HTTPS and strong secrets (`JWT_SECRET`, `ENCRYPTION_KEY`: `openssl rand -base64 32`)
- Keep `ENCRYPTION_KEY` in a safe place: without it, the encrypted health data cannot be recovered
- Keep `APP_DEBUG=false` in production
- Back up both databases and the `backend/storage/photos` folder regularly
