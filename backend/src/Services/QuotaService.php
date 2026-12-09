<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Client;
use App\Models\Exercise;

/**
 * Edizione self-hosted: nessun piano, nessun limite.
 *
 * Mantiene la stessa interfaccia della versione SaaS (getTierFor, getUsage,
 * assertCanCreate, getNoteMaxLength) così il resto del codice non cambia:
 * ogni trainer ha tutto illimitato e i modelli AI arrivano dal .env.
 *
 *   AI_MODEL_DEFAULT       es. groq:openai/gpt-oss-20b
 *   AI_REVIEW_MODEL        facoltativo, per il parere AI sui piani
 *   AI_REVIEW_MAX_TOKENS   facoltativo (default 1500)
 */
class QuotaService
{
    private const RESOURCES = [
        'clients' => [
            'scope'   => 'all_time',
            'counter' => 'countClients',
        ],
        'exercises' => [
            'scope'   => 'all_time',
            'counter' => 'countExercises',
        ],
    ];

    private static array $usageCache = [];

    public static function flushCache(?string $trainerId = null): void
    {
        if ($trainerId === null) {
            self::$usageCache = [];
        } else {
            unset(self::$usageCache[$trainerId]);
        }
    }

    /** @return array{tier_id:string,tier_slug:string,tier_name:string,cycle:string,limits:array,over_quota_since:null,is_free:bool,is_unlimited:bool} */
    public function getTierFor(string $trainerId): array
    {
        $limits = [
            'clients'            => ['max' => null],
            'exercises'          => ['max' => null],
            'note_max_lengths'   => ['session' => null, 'client_medical' => null, 'default' => null],
        ];

        return [
            'tier_id'          => 'self-hosted',
            'tier_slug'        => 'self-hosted',
            'tier_name'        => 'Self-hosted',
            'cycle'            => 'free',
            'limits'           => $limits,
            'over_quota_since' => null,
            'is_free'          => false,
            'is_unlimited'     => true,
        ];
    }

    /** Utilizzo corrente (solo informativo: nessun limite da rispettare). */
    public function getUsage(string $trainerId): array
    {
        if (isset(self::$usageCache[$trainerId])) return self::$usageCache[$trainerId];
        $out = [];
        foreach (self::RESOURCES as $name => $meta) {
            $entry = ['current' => $this->{$meta['counter']}($trainerId, 30)];
            if ($meta['scope'] === 'rolling') $entry['window_days'] = 30;
            $out[$name] = $entry;
        }
        return self::$usageCache[$trainerId] = $out;
    }

    /** Nessun limite: non blocca mai. */
    public function assertCanCreate(string $trainerId, string $resource): void
    {
        if (!isset(self::RESOURCES[$resource])) {
            throw new \InvalidArgumentException("Resource sconosciuta: {$resource}");
        }
    }

    /** Nessun limite sulla lunghezza delle note. */
    public function getNoteMaxLength(string $trainerId, string $field): ?int
    {
        return null;
    }

    // ── Counters ──────────────────────────────────────────────────────────

    private function countClients(string $trainerId, int $_windowDays): int
    {
        return Client::where('trainer_id', $trainerId)->count();
    }

    private function countExercises(string $trainerId, int $_windowDays): int
    {
        return Exercise::where('trainer_id', $trainerId)->count();
    }
}
