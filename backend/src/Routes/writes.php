<?php

declare(strict_types=1);

/**
 * Write endpoints for clients, sessions, exercises.
 * Must be called from within the /api protected group in api.php.
 */

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\Routing\RouteCollectorProxy;
use Illuminate\Database\Capsule\Manager as Capsule;
use App\Models\Client;
use App\Models\Session;
use App\Models\Exercise;
use App\Models\GlobalListItem;
use App\Models\User;
use App\Models\SessionGroup;
use App\Models\SessionGroupExercise;
use App\Models\SessionPairing;
use App\Services\EncryptionService;
use App\Support\Helpers;
use App\Services\QuotaService;
use App\Exceptions\QuotaExceededException;

/**
 * Applica i campi Flow/Timer + luogo a una Session dal body della richiesta.
 * Campi opzionali: rounds (int>=1 = round globale seduta),
 * rest_between_rounds_sec (int|null), location (string|null), location_custom (string|null).
 */
if (!function_exists('applySessionFlowFields')) {
    function applySessionFlowFields(Session $s, array $body): void
    {
        if (array_key_exists('rounds', $body)) {
            $s->rounds = max(1, (int) ($body['rounds'] ?? 1));
        }
        if (array_key_exists('rest_between_rounds_sec', $body)) {
            $v = $body['rest_between_rounds_sec'];
            $s->rest_between_rounds_sec = ($v !== null && (int) $v >= 0) ? (int) $v : null;
        }
        if (array_key_exists('location', $body)) {
            $v = trim((string) ($body['location'] ?? ''));
            $s->location = $v !== '' ? $v : null;
        }
        if (array_key_exists('location_custom', $body)) {
            $v = trim((string) ($body['location_custom'] ?? ''));
            $s->location_custom = $v !== '' ? $v : null;
        }
    }
}

return function (RouteCollectorProxy $g): void {

    /**
     * Rinumera le sedute del cliente on-write con una sola query (Fase 34.2).
     * Esclude le cancellate (la numerazione visibile le salta; mantengono
     * l'ultimo numero assegnato, mai mostrato perché le liste le filtrano).
     * I GET si fidano del session_number persistito — niente più ricalcolo PHP.
     */
    $resequenceClientSessions = function (string $clientId): void {
        Capsule::connection()->update(
            'UPDATE sessions s
             JOIN (
                 SELECT id, ROW_NUMBER() OVER (ORDER BY date ASC, created_at ASC, id ASC) AS rn
                 FROM sessions
                 WHERE client_id = ? AND status != ?
             ) x ON x.id = s.id
             SET s.session_number = x.rn
             WHERE s.session_number != x.rn',
            [$clientId, 'cancellata']
        );
    };

    /**
     * Salva i gruppi (e relativi esercizi) di una seduta.
     * Usato sia in POST che in PUT sessions.
     */
    /** Salva un singolo esercizio in session_group_exercises. */
    $saveExercise = function (string $groupId, ?string $pairingId, int $orderIndex, array $ex) use (&$saveExercise): void {
        $ge = new SessionGroupExercise();
        $ge->id = Helpers::uuid();
        $ge->group_id = $groupId;
        $ge->pairing_id = $pairingId;
        $ge->order_index = $orderIndex;
        $ge->exercise_id = (string) $ex['exercise_id'];
        $ge->load_type = (string) ($ex['load_type'] ?? 'load');
        $ge->status = (string) ($ex['status'] ?? 'ok');
        $ge->is_new = !empty($ex['is_new']);
        foreach (['duration_sec','work_sec','rest_sec','sets','reps','laps','intensity_pct'] as $k) {
            if (isset($ex[$k])) $ge->{$k} = (int) $ex[$k];
        }
        // Corsa/sprint: metri per ripetizione e passo obiettivo (s/km)
        foreach (['distance_m', 'pace_sec_km'] as $k) {
            if (isset($ex[$k]) && is_numeric($ex[$k]) && (int) $ex[$k] > 0) $ge->{$k} = min(500000, (int) $ex[$k]);
        }
        if (isset($ex['weight_kg']))    $ge->weight_kg    = (float) $ex['weight_kg'];
        if (isset($ex['load_text']))    $ge->load_text    = (string) $ex['load_text'];
        if (isset($ex['load_percent'])) $ge->load_percent = min(120, max(0, (float) $ex['load_percent']));
        if (isset($ex['feedback_text'])) $ge->feedback_text = (string) $ex['feedback_text'];
        if (isset($ex['rpe_target']))   $ge->rpe_target   = max(1, min(10, (int) $ex['rpe_target']));
        if (isset($ex['rpe_actual']))   $ge->rpe_actual   = max(1, min(10, (int) $ex['rpe_actual']));
        $ge->save();
    };

    /**
     * Salva i gruppi (sezioni) di una seduta, con esercizi standalone e pairings.
     * Formato payload:
     *   groups: [{
     *     label?, rounds?, rest_between_rounds_sec?, notes?,
     *     exercises: [...],          // esercizi standalone
     *     pairings: [{               // superset/triset/complex
     *       pairing_type, order_index?, rounds?, rest_sec?,
     *       exercises: [...]
     *     }]
     *   }]
     */
    $saveGroups = function (string $sessionId, array $groups) use ($saveExercise): void {
        foreach ($groups as $gi => $grp) {
            $group = new SessionGroup();
            $group->id = Helpers::uuid();
            $group->session_id = $sessionId;
            $group->order_index = $grp['order_index'] ?? $gi;
            $group->label = isset($grp['label']) ? (string) $grp['label'] : null;
            $group->rounds = isset($grp['rounds']) ? max(1, (int) $grp['rounds']) : 1;
            $group->rest_between_rounds_sec = isset($grp['rest_between_rounds_sec'])
                ? (int) $grp['rest_between_rounds_sec'] : 60;
            $group->notes = $grp['notes'] ?? null;
            // Formato del blocco (EMOM, AMRAP…): parametri in secondi, i round restano in rounds
            $format = (string) ($grp['format'] ?? 'standard');
            if (!in_array($format, SessionGroup::FORMATS, true)) $format = 'standard';
            $group->format = $format;
            foreach (['interval_sec', 'duration_sec', 'work_sec', 'rest_sec'] as $k) {
                $v = $grp[$k] ?? null;
                $group->{$k} = $format !== 'standard' && is_numeric($v) && (int) $v > 0 ? min(14400, (int) $v) : null;
            }
            $group->save();

            // Esercizi standalone
            foreach ((array) ($grp['exercises'] ?? []) as $ei => $ex) {
                $saveExercise($group->id, null, $ex['order_index'] ?? $ei, $ex);
            }

            // Pairings (superset / triset / complex)
            foreach ((array) ($grp['pairings'] ?? []) as $pi => $pair) {
                $pairing = new SessionPairing();
                $pairing->id = Helpers::uuid();
                $pairing->group_id = $group->id;
                $pairing->pairing_type = $pair['pairing_type'] ?? 'superset';
                $pairing->order_index = $pair['order_index'] ?? $pi;
                $pairing->rounds = isset($pair['rounds']) ? max(1, (int) $pair['rounds']) : 1;
                $pairing->rest_sec = isset($pair['rest_sec']) ? (int) $pair['rest_sec'] : 60;
                $pairing->save();

                foreach ((array) ($pair['exercises'] ?? []) as $ei => $ex) {
                    $saveExercise($group->id, $pairing->id, $ex['order_index'] ?? $ei, $ex);
                }
            }
        }
    };

    // =====================================================================
    // CLIENTS
    // =====================================================================

    /**
     * POST /api/clients
     * Body: { name, slug?, birthdate?, age?, gender?, height?, initial_weight?,
     *         frequency?, level?, start_date, status?, sport_history?, injuries?,
     *         medical_notes?, goals?: string[], critical_points?: string[] }
     */
    $g->post('/clients', function (Request $req, Response $res) {
        $trainerId = $req->getAttribute('trainerId');
        $role = $req->getAttribute('userRole');

        // Check quota (skip admin)
        if ($role !== 'admin') {
            (new QuotaService())->assertCanCreate($trainerId, 'clients');
        }

        $body = (array) $req->getParsedBody();

        $name = trim((string) ($body['name'] ?? ''));
        $startDate = trim((string) ($body['start_date'] ?? ''));
        if ($name === '' || $startDate === '') {
            return json($res, ['error' => 'name e start_date sono obbligatori'], 400);
        }

        // Validazione lunghezza note cliente
        if ($role !== 'admin') {
            $clientNoteMax = (new QuotaService())->getNoteMaxLength($trainerId, 'client_medical');
            foreach (['medical_notes', 'sport_history', 'injuries'] as $noteField) {
                if (isset($body[$noteField]) && $clientNoteMax !== null && mb_strlen((string) $body[$noteField]) > $clientNoteMax) {
                    return json($res, [
                        'error' => "Il campo {$noteField} supera il limite di {$clientNoteMax} caratteri del tuo piano.",
                        'field' => $noteField,
                        'max_length' => $clientNoteMax,
                    ], 422);
                }
            }
        }

        // Slug = UUID (garantisce unicità senza conflitti)
        $slug = Helpers::uuid();

        $c = new Client();
        $c->id = Helpers::uuid();
        $c->trainer_id = $trainerId;
        $c->slug = $slug;
        $c->name = $name;
        $c->start_date = $startDate;
        $c->status = (string) ($body['status'] ?? 'Attivo');

        foreach (['birthdate', 'gender', 'frequency', 'level', 'sport_history',
                  'injuries', 'medical_notes', 'notes'] as $k) {
            if (isset($body[$k])) $c->{$k} = $body[$k];
        }
        foreach (['age'] as $k) {
            if (isset($body[$k])) $c->{$k} = (int) $body[$k];
        }
        foreach (['height', 'initial_weight'] as $k) {
            if (isset($body[$k])) $c->{$k} = (float) $body[$k];
        }
        if (isset($body['goals']) && is_array($body['goals'])) $c->goals = $body['goals'];
        if (isset($body['critical_points']) && is_array($body['critical_points'])) {
            $c->critical_points = $body['critical_points'];
        }
        $c->save();
        return json($res, ['data' => $c->fresh()], 201);
    });

    /**
     * PATCH /api/clients/{slug}
     * Partial update. Body can include any field from POST.
     * If slug is changed, must remain unique.
     */
    $g->patch('/clients/{slug}', function (Request $req, Response $res, array $args) {
        $trainerId = $req->getAttribute('trainerId');
        $c = Client::where('trainer_id', $trainerId)->where('slug', $args['slug'])->first();
        if (!$c) return json($res, ['error' => 'Client not found'], 404);

        $body = (array) $req->getParsedBody();

        // Validazione lunghezza note cliente
        $role = $req->getAttribute('userRole');
        if ($role !== 'admin') {
            $clientNoteMax = (new QuotaService())->getNoteMaxLength($trainerId, 'client_medical');
            foreach (['medical_notes', 'sport_history', 'injuries'] as $noteField) {
                if (isset($body[$noteField]) && $clientNoteMax !== null && mb_strlen((string) $body[$noteField]) > $clientNoteMax) {
                    return json($res, [
                        'error' => "Il campo {$noteField} supera il limite di {$clientNoteMax} caratteri del tuo piano.",
                        'field' => $noteField,
                        'max_length' => $clientNoteMax,
                    ], 422);
                }
            }
        }

        // slug change?
        if (isset($body['slug']) && $body['slug'] !== $c->slug) {
            $newSlug = Helpers::slugify((string) $body['slug']);
            if ($newSlug === '') {
                return json($res, ['error' => 'Slug non valido'], 400);
            }
            if (Client::where('slug', $newSlug)->where('id', '!=', $c->id)->exists()) {
                return json($res, ['error' => 'Slug già in uso', 'field' => 'slug'], 409);
            }
            $c->slug = $newSlug;
        }

        foreach (['name', 'birthdate', 'gender', 'frequency', 'level', 'status',
                  'start_date', 'sport_history', 'injuries', 'medical_notes', 'notes'] as $k) {
            if (array_key_exists($k, $body)) $c->{$k} = $body[$k];
        }
        if (array_key_exists('age', $body)) {
            $c->age = $body['age'] !== null ? (int) $body['age'] : null;
        }
        foreach (['height', 'initial_weight'] as $k) {
            if (array_key_exists($k, $body)) {
                $c->{$k} = $body[$k] !== null ? (float) $body[$k] : null;
            }
        }
        if (array_key_exists('goals', $body) && is_array($body['goals'])) {
            $c->goals = $body['goals'];
        }
        if (array_key_exists('critical_points', $body) && is_array($body['critical_points'])) {
            $c->critical_points = $body['critical_points'];
        }

        $c->save();
        return json($res, ['data' => $c->fresh()]);
    });

    /**
     * DELETE /api/clients/{slug}
     * Cascade deletes sessions and programs via FK.
     */
    $g->delete('/clients/{slug}', function (Request $req, Response $res, array $args) {
        $trainerId = $req->getAttribute('trainerId');
        $c = Client::where('trainer_id', $trainerId)->where('slug', $args['slug'])->first();
        if (!$c) return json($res, ['error' => 'Client not found'], 404);
        $c->delete();
        return json($res, ['data' => ['deleted' => true]]);
    });

    // =====================================================================
    // SESSIONS
    // =====================================================================

    /**
     * POST /api/sessions
     * Body: {
     *   client_id | client_slug (one required),
     *   program_id?, date, session_number, type?, status?,
     *   duration_min?, variant?, warmup_notes?, general_notes?,
     *   next_session_focus?, next_session_date?,
     *   groups?: [{
     *     order_index?, rounds?, rest_between_rounds_sec?, notes?,
     *     exercises: [{
     *       exercise_id, order_index?, load_type,
     *       duration_sec?, work_sec?, rest_sec?, sets?, reps?, laps?,
     *       weight_kg?, load_text?, is_new?, status?, feedback_text?
     *     }]
     *   }],
     * }
     */
    $g->post('/sessions', function (Request $req, Response $res) use ($saveGroups, $resequenceClientSessions) {
        $trainerId = $req->getAttribute('trainerId');
        $body = (array) $req->getParsedBody();

        // Resolve client
        $client = null;
        if (!empty($body['client_id'])) {
            $client = Client::where('trainer_id', $trainerId)->where('id', $body['client_id'])->first();
        } elseif (!empty($body['client_slug'])) {
            $client = Client::where('trainer_id', $trainerId)->where('slug', $body['client_slug'])->first();
        }
        if (!$client) return json($res, ['error' => 'Client non trovato o non autorizzato'], 404);

        $date = trim((string) ($body['date'] ?? ''));
        $sessionNumber = isset($body['session_number']) ? (int) $body['session_number'] : null;
        if ($date === '' || $sessionNumber === null) {
            return json($res, ['error' => 'date e session_number obbligatori'], 400);
        }

        // Validazione lunghezza note (rispetta quota tier)
        $quota = new QuotaService();
        $noteMax = $quota->getNoteMaxLength($trainerId, 'session');
        foreach (['warmup_notes', 'general_notes', 'next_session_focus'] as $noteField) {
            if (isset($body[$noteField]) && $noteMax !== null && mb_strlen((string) $body[$noteField]) > $noteMax) {
                return json($res, [
                    'error' => "Il campo {$noteField} supera il limite di {$noteMax} caratteri del tuo piano.",
                    'field' => $noteField,
                    'max_length' => $noteMax,
                ], 422);
            }
        }

        $slug = sprintf('s%02d-%s', $sessionNumber, $client->slug);
        $base = $slug; $i = 1;
        while (Session::where('client_id', $client->id)->where('slug', $slug)->exists()) {
            $slug = $base . '-' . $i++;
        }

        try {
            $session = Capsule::connection()->transaction(function () use ($body, $client, $date, $sessionNumber, $slug, $trainerId, $saveGroups, $resequenceClientSessions) {
                $s = new Session();
                $s->id = Helpers::uuid();
                $s->client_id = $client->id;
                $s->slug = $slug;
                $s->date = $date;
                $s->session_number = $sessionNumber;
                $s->type = (string) ($body['type'] ?? 'allenamento');
                $s->status = (string) ($body['status'] ?? 'effettuata');
                $s->variant = !empty($body['variant']);
                foreach (['program_id', 'warmup_notes', 'general_notes',
                          'next_session_focus', 'next_session_date'] as $k) {
                    if (array_key_exists($k, $body)) $s->{$k} = $body[$k];
                }
                if (isset($body['duration_min'])) $s->duration_min = (int) $body['duration_min'];
                applySessionFlowFields($s, $body);
                $s->save();

                $saveGroups($s->id, (array) ($body['groups'] ?? []));

                $resequenceClientSessions($client->id);

                return $s;
            });
        } catch (\Throwable $e) {
            return json($res, ['error' => 'Errore salvataggio seduta: ' . $e->getMessage()], 500);
        }

        $session->refresh();
        $session->load(['client', 'groups.exercises.exercise.muscles']);
        return json($res, ['data' => $session], 201);
    });

    /**
     * PUT /api/sessions/{id}
     * Full replace of scalar fields + groups.
     */
    $g->put('/sessions/{id}', function (Request $req, Response $res, array $args) use ($saveGroups, $resequenceClientSessions) {
        $trainerId = $req->getAttribute('trainerId');
        $session = Session::query()
            ->whereHas('client', fn($q) => $q->where('trainer_id', $trainerId))
            ->where(fn($q) => $q->where('id', $args['id'])->orWhere('slug', $args['id']))
            ->first();
        if (!$session) return json($res, ['error' => 'Session not found'], 404);

        $body = (array) $req->getParsedBody();

        // Validazione lunghezza note
        $quota = new QuotaService();
        $noteMax = $quota->getNoteMaxLength($trainerId, 'session');
        foreach (['warmup_notes', 'general_notes', 'next_session_focus'] as $noteField) {
            if (isset($body[$noteField]) && $noteMax !== null && mb_strlen((string) $body[$noteField]) > $noteMax) {
                return json($res, [
                    'error' => "Il campo {$noteField} supera il limite di {$noteMax} caratteri del tuo piano.",
                    'field' => $noteField,
                    'max_length' => $noteMax,
                ], 422);
            }
        }

        try {
            Capsule::connection()->transaction(function () use ($session, $body, $trainerId, $saveGroups, $resequenceClientSessions) {
                foreach (['date', 'type', 'status', 'program_id', 'warmup_notes', 'general_notes',
                          'next_session_focus', 'next_session_date'] as $k) {
                    if (array_key_exists($k, $body)) $session->{$k} = $body[$k] ?: null;
                }
                if (array_key_exists('session_number', $body)) {
                    $session->session_number = (int) $body['session_number'];
                }
                if (array_key_exists('duration_min', $body)) {
                    $session->duration_min = $body['duration_min'] !== null ? (int) $body['duration_min'] : null;
                }
                if (array_key_exists('variant', $body)) $session->variant = !empty($body['variant']);
                applySessionFlowFields($session, $body);
                $session->save();

                if (array_key_exists('groups', $body)) {
                    // cascade deletes session_group_exercises via FK
                    SessionGroup::where('session_id', $session->id)->delete();
                    $saveGroups($session->id, (array) $body['groups']);
                }

                $resequenceClientSessions($session->client_id);
            });
        } catch (\Throwable $e) {
            return json($res, ['error' => 'Errore update seduta: ' . $e->getMessage()], 500);
        }

        $session->refresh();
        $session->load(['client', 'groups.exercises.exercise.muscles']);
        return json($res, ['data' => $session]);
    });

    /**
     * DELETE /api/sessions/{id}
     * Query params: force=1 (necessario se seduta non in bozza)
     */
    $g->delete('/sessions/{id}', function (Request $req, Response $res, array $args) use ($resequenceClientSessions) {
        $trainerId = $req->getAttribute('trainerId');
        $params = $req->getQueryParams();
        $force  = ($params['force'] ?? '0') === '1';

        $session = Session::query()
            ->whereHas('client', fn($q) => $q->where('trainer_id', $trainerId))
            ->where(fn($q) => $q->where('id', $args['id'])->orWhere('slug', $args['id']))
            ->first();
        if (!$session) return json($res, ['error' => 'Session not found'], 404);

        // Richiede conferma se seduta non in bozza
        if (!$force && $session->status !== 'bozza') {
            $confirmType = $session->status === 'effettuata' ? 'session_done' : 'session_pending';
            return json($res, [
                'needsConfirm' => $confirmType,
                'session'      => [
                    'id'     => $session->id,
                    'status' => $session->status,
                ],
            ], 409);
        }

        if ($session->status === 'effettuata') {
            $session->status = 'cancellata';
            $session->cancelled_at = date('Y-m-d H:i:s');
            $session->save();
        } else {
            SessionGroup::where('session_id', $session->id)->each(function ($g) {
                SessionGroupExercise::where('group_id', $g->id)->delete();
                $g->delete();
            });
            $session->delete();
        }

        $resequenceClientSessions($session->client_id);

        return json($res, ['data' => ['deleted' => true]]);
    });

    /**
     * DELETE /api/sessions/{id}/exercise-notes
     * Cancella tutti i feedback_text degli esercizi di una seduta (usato da "Annulla" su mobile).
     */
    $g->delete('/sessions/{id}/exercise-notes', function (Request $req, Response $res, array $args) {
        $trainerId = $req->getAttribute('trainerId');
        $session = Session::query()
            ->whereHas('client', fn($q) => $q->where('trainer_id', $trainerId))
            ->where(fn($q) => $q->where('id', $args['id'])->orWhere('slug', $args['id']))
            ->first();
        if (!$session) return json($res, ['error' => 'Not found'], 404);

        SessionGroupExercise::whereHas(
            'group', fn($q) => $q->where('session_id', $session->id)
        )->update(['feedback_text' => null]);

        return json($res, ['data' => ['ok' => true]]);
    });

    // =====================================================================
    // EXERCISES (shared catalog)
    // =====================================================================

    /**
     * POST /api/exercises
     * Body: { name, discipline, slug?, default_mode?, cue_tecnici?,
     *         primary_muscles?: string[] (ids), secondary_muscles?: string[] (ids) }
     */
    $g->post('/exercises', function (Request $req, Response $res) {
        $trainerId = $req->getAttribute('trainerId');
        $role = $req->getAttribute('userRole');
        if ($role !== 'admin') {
            (new QuotaService())->assertCanCreate($trainerId, 'exercises');
        }
        $body = (array) $req->getParsedBody();
        $name = trim((string) ($body['name'] ?? ''));
        $discipline = trim((string) ($body['discipline'] ?? ''));
        if ($name === '' || $discipline === '') {
            return json($res, ['error' => 'name e discipline obbligatori'], 400);
        }
        $slug = trim((string) ($body['slug'] ?? ''));
        if ($slug === '') $slug = Helpers::slugify($name);
        $baseSlug = $slug;
        $counter = 1;
        while (Exercise::where('trainer_id', $trainerId)->where('slug', $slug)->exists()) {
            $slug = $baseSlug . '-' . $counter++;
        }

        $equipmentIds = array_values(array_unique(array_filter(
            array_map('strval', (array) ($body['equipment_ids'] ?? []))
        )));
        if (count($equipmentIds) > 3) {
            return json($res, ['error' => 'Un esercizio può avere al massimo 3 attrezzi'], 422);
        }
        if ($equipmentIds !== []) {
            $validCount = GlobalListItem::query()
                ->where('list_key', 'equipments')
                ->whereIn('id', $equipmentIds)
                ->count();
            if ($validCount !== count($equipmentIds)) {
                return json($res, ['error' => 'Uno o più attrezzi non sono validi'], 422);
            }
        }

        try {
            $exercise = Capsule::connection()->transaction(function () use ($body, $name, $discipline, $slug, $trainerId, $equipmentIds) {
                $e = new Exercise();
                $e->id = Helpers::uuid();
                $e->trainer_id = $trainerId;
                $e->name = $name;
                $e->discipline = $discipline;
                $e->slug = $slug;
                $e->default_mode = (string) ($body['default_mode'] ?? 'time');
                if (isset($body['cue_tecnici'])) $e->cue_tecnici = $body['cue_tecnici'];
                if (array_key_exists('exercise_category', $body)) $e->exercise_category = $body['exercise_category'] ?: null;
                if (array_key_exists('strength_line', $body)) $e->strength_line = $body['strength_line'] ?: null;
                if (array_key_exists('movement_pattern', $body)) $e->movement_pattern = Exercise::normalizePattern($body['movement_pattern']);
                $e->save();

                $validRoles = ['prime_mover','antagonist','synergist','stabilizer_proximal','stabilizer_distal','neutralizer','fixator','decelerator','tonic','phasic','co_contractor','auxiliary','respiratory_accessory'];
                $pivot = [];
                if (isset($body['muscles']) && is_array($body['muscles'])) {
                    foreach ($body['muscles'] as $entry) {
                        $mid  = $entry['id'] ?? '';
                        $role = in_array($entry['role'] ?? '', $validRoles, true) ? $entry['role'] : 'prime_mover';
                        if ($mid) $pivot[$mid] = ['role' => $role];
                    }
                } else {
                    foreach ((array) ($body['primary_muscles'] ?? []) as $mid) {
                        if ($mid) $pivot[$mid] = ['role' => 'primary'];
                    }
                    foreach ((array) ($body['secondary_muscles'] ?? []) as $mid) {
                        if ($mid && !isset($pivot[$mid])) $pivot[$mid] = ['role' => 'secondary'];
                    }
                }
                if ($pivot) $e->muscles()->sync($pivot);
                $e->equipments()->sync($equipmentIds);
                return $e;
            });
        } catch (\Throwable $t) {
            return json($res, ['error' => 'Errore creazione esercizio: ' . $t->getMessage()], 500);
        }

        $exercise->load(['muscles', 'equipments']);
        return json($res, ['data' => $exercise], 201);
    });

    /**
     * PUT /api/exercises/{id}
     */
    $g->put('/exercises/{id}', function (Request $req, Response $res, array $args) {
        $trainerId = $req->getAttribute('trainerId');
        $e = Exercise::where('trainer_id', $trainerId)
            ->where(fn($q) => $q->where('id', $args['id'])->orWhere('slug', $args['id']))
            ->first();
        if (!$e) return json($res, ['error' => 'Exercise not found'], 404);

        $body = (array) $req->getParsedBody();
        if (isset($body['slug']) && $body['slug'] !== $e->slug) {
            $newSlug = Helpers::slugify((string) $body['slug']);
            if ($newSlug === '') return json($res, ['error' => 'Slug non valido'], 400);
            if (Exercise::where('trainer_id', $trainerId)->where('slug', $newSlug)->where('id', '!=', $e->id)->exists()) {
                return json($res, ['error' => 'Slug già in uso', 'field' => 'slug'], 409);
            }
            $e->slug = $newSlug;
        }

        if (array_key_exists('equipment_ids', $body)) {
            $equipmentIds = array_values(array_unique(array_filter(
                array_map('strval', (array) $body['equipment_ids'])
            )));
            if (count($equipmentIds) > 3) {
                return json($res, ['error' => 'Un esercizio può avere al massimo 3 attrezzi'], 422);
            }
            if ($equipmentIds !== []) {
                $validCount = GlobalListItem::query()
                    ->where('list_key', 'equipments')
                    ->whereIn('id', $equipmentIds)
                    ->count();
                if ($validCount !== count($equipmentIds)) {
                    return json($res, ['error' => 'Uno o più attrezzi non sono validi'], 422);
                }
            }
        }

        try {
            Capsule::connection()->transaction(function () use ($body, $e) {
                foreach (['name', 'discipline', 'default_mode', 'cue_tecnici'] as $k) {
                    if (array_key_exists($k, $body)) $e->{$k} = $body[$k];
                }
                foreach (['exercise_category', 'strength_line'] as $k) {
                    if (array_key_exists($k, $body)) $e->{$k} = $body[$k] ?: null;
                }
                if (array_key_exists('movement_pattern', $body)) $e->movement_pattern = Exercise::normalizePattern($body['movement_pattern']);
                $e->save();

                if (array_key_exists('muscles', $body) || array_key_exists('primary_muscles', $body) || array_key_exists('secondary_muscles', $body)) {
                    $validRoles = ['prime_mover','antagonist','synergist','stabilizer_proximal','stabilizer_distal','neutralizer','fixator','decelerator','tonic','phasic','co_contractor','auxiliary','respiratory_accessory'];
                    $pivot = [];
                    if (array_key_exists('muscles', $body) && is_array($body['muscles'])) {
                        foreach ($body['muscles'] as $entry) {
                            $mid  = $entry['id'] ?? '';
                            $role = in_array($entry['role'] ?? '', $validRoles, true) ? $entry['role'] : 'prime_mover';
                            if ($mid) $pivot[$mid] = ['role' => $role];
                        }
                    } else {
                        foreach ((array) ($body['primary_muscles'] ?? []) as $mid) {
                            if ($mid) $pivot[$mid] = ['role' => 'primary'];
                        }
                        foreach ((array) ($body['secondary_muscles'] ?? []) as $mid) {
                            if ($mid && !isset($pivot[$mid])) $pivot[$mid] = ['role' => 'secondary'];
                        }
                    }
                    $e->muscles()->sync($pivot);
                }
                if (array_key_exists('equipment_ids', $body)) {
                    $equipmentIds = array_values(array_unique(array_filter(
                        array_map('strval', (array) $body['equipment_ids'])
                    )));
                    $e->equipments()->sync($equipmentIds);
                }
            });
        } catch (\Throwable $t) {
            return json($res, ['error' => 'Errore update esercizio: ' . $t->getMessage()], 500);
        }

        $e->load(['muscles', 'equipments']);
        return json($res, ['data' => $e]);
    });

    /**
     * DELETE /api/exercises/{id}
     */
    $g->delete('/exercises/{id}', function (Request $req, Response $res, array $args) {
        $trainerId = $req->getAttribute('trainerId');
        $e = Exercise::where('trainer_id', $trainerId)
            ->where(fn($q) => $q->where('id', $args['id'])->orWhere('slug', $args['id']))
            ->first();
        if (!$e) return json($res, ['error' => 'Exercise not found'], 404);
        $e->delete();
        return json($res, ['data' => ['deleted' => true]]);
    });

    // =====================================================================
    // PROFILO UTENTE CORRENTE
    // =====================================================================

    /**
     * PATCH /api/me
     * Aggiorna nome, telefono e firma del trainer loggato.
     * Body: { name?, phone?, signature? }
     */
    $g->patch('/me', function (Request $req, Response $res) {
        $trainerId = $req->getAttribute('trainerId');
        $user = User::find($trainerId);
        if (!$user) return json($res, ['error' => 'Utente non trovato'], 404);

        $body = (array) $req->getParsedBody();
        if (isset($body['name']) && trim((string) $body['name']) !== '') {
            $user->name = trim((string) $body['name']);
        }
        if (array_key_exists('phone', $body)) {
            $user->phone = trim((string) $body['phone']) ?: null;
        }
        if (array_key_exists('avatar_url', $body)) {
            $url = trim((string) $body['avatar_url']);
            $user->avatar_url = $url ?: null;
        }
        $user->save();

        return json($res, ['data' => [
            'id'         => $user->id,
            'name'       => $user->name,
            'email'      => $user->email,
            'phone'      => $user->phone,
            'avatar_url' => $user->avatar_url,
        ]]);
    });

    /**
     * PATCH /api/me/password
     * Cambia la password del trainer loggato.
     * Body: { current_password, new_password }
     */
    $g->patch('/me/password', function (Request $req, Response $res) {
        $trainerId = $req->getAttribute('trainerId');
        $user = User::find($trainerId);
        if (!$user) return json($res, ['error' => 'Utente non trovato'], 404);

        $body = (array) $req->getParsedBody();
        $currentPassword = (string) ($body['current_password'] ?? '');
        $newPassword     = (string) ($body['new_password'] ?? '');

        if ($currentPassword === '' || $newPassword === '') {
            return json($res, ['error' => 'current_password e new_password sono obbligatori'], 400);
        }
        if (strlen($newPassword) < 8) {
            return json($res, ['error' => 'La nuova password deve essere di almeno 8 caratteri'], 400);
        }
        if (!password_verify($currentPassword, $user->password_hash)) {
            return json($res, ['error' => 'Password attuale non corretta'], 401);
        }

        $user->password_hash = password_hash($newPassword, PASSWORD_BCRYPT);
        $user->save();

        return json($res, ['data' => ['updated' => true]]);
    });

};
