<?php

declare(strict_types=1);

namespace App\Exceptions;

/**
 * Lanciata da QuotaService::assertCanCreate() quando un trainer supera la quota.
 * Il payload viene serializzato come risposta 402 Payment Required.
 */
class QuotaExceededException extends \RuntimeException
{
    public function __construct(
        public readonly string $resource,
        public readonly int    $current,
        public readonly ?int   $limit,        // null = illimitato (non dovrebbe mai arrivare qui)
        public readonly string $tierSlug,
        public readonly string $cycle,
        public readonly ?int   $windowDays = null, // valorizzato solo per risorse rolling
        public readonly ?string $gracePhase = null, // 'block'|'banner'|'archive' se in grace period
        public readonly ?int    $graceDaysElapsed = null,
        public readonly ?int    $graceDaysToArchive = null,
    ) {
        parent::__construct("Quota exceeded for {$resource}: {$current}/{$limit}");
    }

    /**
     * Risposta JSON standardizzata per status 402.
     * - upgrade_required: false se l'utente è già sul tier max (teams) → contattare commerciale
     * - message_it: messaggio localizzato per resource
     */
    public function toPayload(): array
    {
        return [
            'error'            => 'quota_exceeded',
            'resource'         => $this->resource,
            'current'          => $this->current,
            'limit'            => $this->limit,
            'window_days'      => $this->windowDays,
            'tier_slug'        => $this->tierSlug,
            'cycle'            => $this->cycle,
            'upgrade_required' => !in_array($this->tierSlug, ['teams'], true),
            'grace_phase'         => $this->gracePhase,
            'grace_days_elapsed'  => $this->graceDaysElapsed,
            'grace_days_to_archive' => $this->graceDaysToArchive,
            'message_it'       => $this->buildMessage(),
        ];
    }

    /**
     * Messaggio localizzato in italiano per la UI.
     */
    private function buildMessage(): string
    {
        $tierName = match ($this->tierSlug) {
            'free'    => 'Free',
            'pro'     => 'Pro',
            'teams'   => 'Teams',
            'friends' => 'Friends',
            default   => ucfirst($this->tierSlug),
        };

        $resourceLabel = match ($this->resource) {
            'clients'           => 'clienti',
            'exercises'         => 'esercizi',
            'ai_requests'       => 'richieste IA',
            default             => $this->resource,
        };

        if ($this->windowDays !== null) {
            return sprintf(
                'Hai raggiunto il limite di %d %s negli ultimi %d giorni del piano %s.',
                $this->limit ?? 0,
                $resourceLabel,
                $this->windowDays,
                $tierName
            );
        }

        return sprintf(
            'Hai raggiunto il limite di %d %s del piano %s.',
            $this->limit ?? 0,
            $resourceLabel,
            $tierName
        );
    }
}
