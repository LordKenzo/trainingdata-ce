<?php

declare(strict_types=1);

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\App;
use Slim\Routing\RouteCollectorProxy;
use Illuminate\Database\Capsule\Manager as Capsule;
use Firebase\JWT\JWT;
use App\Middleware\JwtAuthMiddleware;
use App\Models\Client;
use App\Models\Session;
use App\Models\Exercise;
use App\Models\User;
use App\Models\MuscleGroup;
use App\Models\GlobalListItem;
use App\Models\SessionGroup;
use App\Models\SessionGroupExercise;
use App\Support\Helpers;
use App\Services\EncryptionService;
use App\Services\QuotaService;

/**
 * Helper to emit JSON responses.
 */
function json(Response $response, mixed $data, int $status = 200): Response
{
    $response->getBody()->write(json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return $response->withHeader('Content-Type', 'application/json')->withStatus($status);
}

return function (App $app): void {
    $jwtSecret = $_ENV['JWT_SECRET'] ?? 'change-me';
    $jwtTtl = (int) ($_ENV['JWT_TTL'] ?? 86400);

    // Fase 34.2: la numerazione cronologica delle sedute è persistita on-write
    // ($resequenceClientSessions in writes.php, esclude le cancellate) — i GET
    // si fidano di session_number, nessun ricalcolo per-request.

    // =====================================================================
    // Public routes (no auth)
    // =====================================================================

    $app->get('/api/health', function (Request $req, Response $res) {
        $dbStatus = 'disconnected';
        try {
            Capsule::connection()->getPdo();
            $dbStatus = 'connected';
        } catch (\Throwable $e) {
            $dbStatus = 'error: ' . $e->getMessage();
        }

        // Fase 40.6 — visibilità ops: OPcache attivo? (solo boolean, nessun dettaglio)
        $opcache = false;
        if (function_exists('opcache_get_status')) {
            try {
                $st      = @opcache_get_status(false);
                $opcache = (bool) ($st['opcache_enabled'] ?? false);
            } catch (\Throwable $e) {
                // restrict_api o simili: resta false
            }
        }

        return json($res, [
            'status'  => 'ok',
            'db'      => $dbStatus,
            'opcache' => $opcache,
            'time'    => date('c'),
        ]);
    });

    // Trainer login → JWT
    $app->post('/api/auth/login', function (Request $req, Response $res) use ($jwtSecret, $jwtTtl) {
        $body = (array) $req->getParsedBody();
        $email = trim((string) ($body['email'] ?? ''));
        $password = (string) ($body['password'] ?? '');

        if ($email === '' || $password === '') {
            return json($res, ['error' => 'Email e password obbligatorie'], 400);
        }

        $user = User::query()->where('email', $email)->first();
        // La tastiera di Android aggiunge uno spazio dopo i suggerimenti: si riprova senza
        // spazi ai bordi, così chi ha una password con spazi veri entra comunque al primo tentativo
        $trimmed = trim($password);
        $valid = $user && (
            password_verify($password, $user->password_hash)
            || ($trimmed !== $password && $trimmed !== '' && password_verify($trimmed, $user->password_hash))
        );
        if (!$valid) {
            return json($res, ['error' => 'Credenziali non valide'], 401);
        }

        $now = time();
        $payload = [
            'iss' => 'personaltrainer-kb',
            'sub' => $user->id,
            'email' => $user->email,
            'role' => $user->role,
            'iat' => $now,
            'exp' => $now + $jwtTtl,
        ];
        $token = JWT::encode($payload, $jwtSecret, 'HS256');

        return json($res, [
            'token' => $token,
            'expires_at' => $now + $jwtTtl,
            'user' => [
                'id'             => $user->id,
                'name'           => $user->name,
                'email'          => $user->email,
                'role'           => $user->role,
                'is_first_login' => (bool) $user->is_first_login,
            ],
        ]);
    });

    // Root landing
    $app->get('/', function (Request $req, Response $res) {
        return json($res, [
            'name'    => 'PersonalTrainer KB API',
            'version' => '0.1.0',
            'auth'    => 'POST /api/auth/login',
        ]);
    });

    // =====================================================================
    // Protected routes (JWT required)
    // =====================================================================
    $app->group('/api', function (RouteCollectorProxy $g) use ($jwtSecret, $jwtTtl) {

        // Current user (trainer or admin)
        $g->get('/auth/me', function (Request $req, Response $res) {
            $id = $req->getAttribute('trainerId');
            $user = User::find($id);
            if (!$user) return json($res, ['error' => 'User not found'], 404);
            return json($res, ['data' => [
                'id'             => $user->id,
                'name'           => $user->name,
                'email'          => $user->email,
                'role'           => $user->role,
                'is_first_login' => (bool) $user->is_first_login,
            ]]);
        });

        // Change password (obbligatorio al primo login per admin)
        $g->post('/auth/change-password', function (Request $req, Response $res) use ($jwtSecret, $jwtTtl) {
            $id = $req->getAttribute('trainerId');
            $body = (array) $req->getParsedBody();
            $currentPassword = (string) ($body['current_password'] ?? '');
            $newPassword = (string) ($body['new_password'] ?? '');
            $newEmail = trim((string) ($body['new_email'] ?? ''));

            if (!$currentPassword || !$newPassword) {
                return json($res, ['error' => 'Password corrente e nuova password obbligatorie'], 400);
            }
            if (strlen($newPassword) < 8) {
                return json($res, ['error' => 'La nuova password deve essere di almeno 8 caratteri'], 400);
            }

            $user = User::find($id);
            if (!$user) return json($res, ['error' => 'Utente non trovato'], 404);

            if (!password_verify($currentPassword, $user->password_hash)) {
                return json($res, ['error' => 'Password corrente non corretta'], 401);
            }

            $user->password_hash = password_hash($newPassword, PASSWORD_BCRYPT);
            $user->is_first_login = false;

            if ($newEmail !== '' && $newEmail !== $user->email) {
                if (!filter_var($newEmail, FILTER_VALIDATE_EMAIL)) {
                    return json($res, ['error' => 'Indirizzo email non valido'], 400);
                }
                if (User::query()->where('email', $newEmail)->where('id', '!=', $id)->exists()) {
                    return json($res, ['error' => 'Email già in uso'], 409);
                }
                $user->email = $newEmail;
            }

            $user->updated_at = date('Y-m-d H:i:s');
            $user->save();

            // Emetti un nuovo JWT con i dati aggiornati
            $now = time();
            $payload = [
                'iss' => 'personaltrainer-kb',
                'sub' => $user->id,
                'email' => $user->email,
                'role' => $user->role,
                'iat' => $now,
                'exp' => $now + $jwtTtl,
            ];
            $token = JWT::encode($payload, $jwtSecret, 'HS256');

            return json($res, [
                'token' => $token,
                'expires_at' => $now + $jwtTtl,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'is_first_login' => false,
                ],
            ]);
        });

        // ---------- Quota usage (tier limits + current usage, schema unificato Fase 19.B) ----------
        // Risposta:
        //   data: {
        //     tier:   { id, slug, name, is_free },
        //     cycle:  'free' | 'monthly' | 'yearly',
        //     limits: { clients: {max}, exercises: {max},
        //               note_max_lengths: {session, client_medical, default} },
        //     usage:  { clients: {current}, exercises: {current} },
        //     over_quota_since: ISO8601 | null
        //   }
        $g->get('/me/quota', function (Request $req, Response $res) {
            $trainerId = $req->getAttribute('trainerId');
            $quota = new \App\Services\QuotaService();
            $tier  = $quota->getTierFor($trainerId);
            $usage = $quota->getUsage($trainerId);

            return json($res, ['data' => [
                'tier' => [
                    'id'      => $tier['tier_id'],
                    'slug'    => $tier['tier_slug'],
                    'name'    => $tier['tier_name'],
                    'is_free' => $tier['is_free'],
                ],
                'cycle'            => $tier['cycle'],
                'limits'           => $tier['limits'],
                'usage'            => $usage,
                'over_quota_since' => $tier['over_quota_since'],
                'grace'            => ['phase' => 'none', 'since' => null, 'days_elapsed' => 0, 'days_to_banner' => null, 'days_to_archive' => null, 'over_resources' => []],
            ]]);
        });

        // ---------- Clients (scoped by trainer) ----------
        $g->get('/clients', function (Request $req, Response $res) {
            $trainerId = $req->getAttribute('trainerId');

            $query = Client::query()->where('trainer_id', $trainerId);

            $clients = $query->get(['id', 'slug', 'name', 'birthdate', 'age', 'gender',
                'frequency', 'level', 'start_date', 'status']);
            return json($res, ['data' => $clients])
                ->withHeader('Cache-Control', 'private, max-age=30, stale-while-revalidate=300');
        });

        $g->get('/clients/{slug}', function (Request $req, Response $res, array $args) {
            $trainerId = $req->getAttribute('trainerId');
            $client = Client::query()
                ->where('trainer_id', $trainerId)
                ->where('slug', $args['slug'])
                ->with([
                    // Fase 35.1 — payload slim: niente groups/esercizi/muscoli.
                    // Il dettaglio seduta è in /sessions/{id}.
                    'sessions' => fn($q) => $q->where('status', '!=', 'cancellata')->orderBy('date', 'desc'),
                ])
                ->first();
            if (!$client) return json($res, ['error' => 'Client not found'], 404);

            // Conteggi esercizi/warning per seduta (badge lista) in una query
            $sessionIds = $client->sessions->pluck('id')->all();
            $counts = empty($sessionIds) ? collect() : Capsule::table('session_group_exercises as sge')
                ->join('session_groups as sg', 'sg.id', '=', 'sge.group_id')
                ->whereIn('sg.session_id', $sessionIds)
                ->selectRaw("sg.session_id, COUNT(*) AS cnt, SUM(sge.status = 'warning') AS warn")
                ->groupBy('sg.session_id')
                ->get()->keyBy('session_id');
            foreach ($client->sessions as $s) {
                $row = $counts[$s->id] ?? null;
                $s->setAttribute('exercises_count', (int) ($row->cnt ?? 0));
                $s->setAttribute('warnings_count', (int) ($row->warn ?? 0));
            }

            return json($res, ['data' => $client]);
        });

        $g->get('/clients/{slug}/sessions', function (Request $req, Response $res, array $args) {
            $trainerId = $req->getAttribute('trainerId');
            $client = Client::query()
                ->where('trainer_id', $trainerId)
                ->where('slug', $args['slug'])
                ->first();
            if (!$client) return json($res, ['error' => 'Client not found'], 404);
            $sessions = $client->sessions()->where('status', '!=', 'cancellata')
                ->orderBy('date', 'desc')->get();
            return json($res, ['data' => $sessions]);
        });

        $g->get('/clients/{slug}/sessions/{sessionSlug}', function (Request $req, Response $res, array $args) {
            $trainerId = $req->getAttribute('trainerId');
            $client = Client::query()
                ->where('trainer_id', $trainerId)
                ->where('slug', $args['slug'])
                ->first();
            if (!$client) return json($res, ['error' => 'Client not found'], 404);
            $session = Session::query()
                ->where('client_id', $client->id)
                ->where('slug', $args['sessionSlug'])
                ->with([
                    'client',
                    'groups.exercises.exercise.muscles',
                    'groups.pairings.exercises.exercise.muscles',
                ])
                ->first();
            if (!$session) return json($res, ['error' => 'Session not found'], 404);
            return json($res, ['data' => $session]);
        });

        // Standalone session lookup (by id or slug) — also scoped via client.trainer_id
        $g->get('/sessions/{id}', function (Request $req, Response $res, array $args) {
            $trainerId = $req->getAttribute('trainerId');
            $eager = [
                'client',
                'groups.exercises.exercise.muscles',
                'groups.pairings.exercises.exercise.muscles',
            ];
            $session = Session::query()
                ->whereHas('client', fn($q) => $q->where('trainer_id', $trainerId))
                ->where(fn($q) => $q->where('id', $args['id'])->orWhere('slug', $args['id']))
                ->with($eager)
                ->first();
            if (!$session) return json($res, ['error' => 'Session not found'], 404);

            // Fase 30.4: find previous session data for each exercise
            $previousMap = [];
            $prevSession = Session::query()
                ->where('client_id', $session->client_id)
                ->where('date', '<', $session->date)
                ->orderByDesc('date')
                ->orderByDesc('session_number')
                ->first();
            if ($prevSession) {
                $prevExercises = SessionGroupExercise::query()
                    ->whereHas('group', fn($q) => $q->where('session_id', $prevSession->id))
                    ->get();
                foreach ($prevExercises as $pe) {
                    $previousMap[$pe->exercise_id] = [
                        'sets' => $pe->sets,
                        'reps' => $pe->reps,
                        'weight_kg' => $pe->weight_kg,
                        'load_percent' => $pe->load_percent,
                        'rpe_target' => $pe->rpe_target,
                        'rpe_actual' => $pe->rpe_actual,
                        'load_type' => $pe->load_type,
                        'duration_sec' => $pe->duration_sec,
                        'session_date' => $prevSession->date,
                    ];
                }
            }

            $data = $session->toArray();
            $data['previous_exercises'] = $previousMap;
            return json($res, ['data' => $data]);
        });

        $g->get('/exercises', function (Request $req, Response $res) {
            $trainerId = $req->getAttribute('trainerId');
            $params = $req->getQueryParams();
            $discipline = $params['discipline'] ?? null;
            $category   = $params['category'] ?? null;
            $pattern    = $params['pattern'] ?? null;

            $q = Exercise::query()
                ->where('trainer_id', $trainerId)
                ->with(['muscles', 'equipments'])
                ->orderBy('name');

            if ($discipline) $q->where('discipline', $discipline);
            if ($category)   $q->where('exercise_category', $category);
            if ($pattern)    $q->where('movement_pattern', $pattern);

            return json($res, ['data' => $q->get()])
                ->withHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=600');
        });

        $g->get('/muscle-groups', function (Request $req, Response $res) {
            return json($res, ['data' => MuscleGroup::query()->orderBy('name')->get()])
                ->withHeader('Cache-Control', 'public, max-age=86400');
        });

        $g->get('/exercises/{id}', function (Request $req, Response $res, array $args) {
            $trainerId = $req->getAttribute('trainerId');
            $exercise = Exercise::query()
                ->where('trainer_id', $trainerId)
                ->where(fn($q) => $q->where('id', $args['id'])->orWhere('slug', $args['id']))
                ->with(['muscles', 'equipments'])
                ->first();
            if (!$exercise) return json($res, ['error' => 'Exercise not found'], 404);
            return json($res, ['data' => $exercise]);
        });

        $g->get('/lookups/muscle-work-types', function (Request $req, Response $res) {
            $items = GlobalListItem::query()
                ->where('list_key', 'muscle_work_types')
                ->where('is_active', 1)
                ->orderBy('sort_order')
                ->orderBy('label')
                ->get(['id', 'label', 'label_en', 'sort_order']);

            return json($res, ['data' => $items])
                ->withHeader('Cache-Control', 'public, max-age=3600');
        });

        $g->get('/lookups/equipments', function (Request $req, Response $res) {
            $items = GlobalListItem::query()
                ->where('list_key', 'equipments')
                ->where('is_active', 1)
                ->orderBy('sort_order')
                ->orderBy('label')
                ->get(['id', 'label', 'label_en', 'sort_order']);

            return json($res, ['data' => $items])
                ->withHeader('Cache-Control', 'public, max-age=3600');
        });

        $g->get('/lookups/exercise-categories', function (Request $req, Response $res) {
            $items = GlobalListItem::query()
                ->where('list_key', 'exercise_categories')
                ->where('is_active', 1)
                ->orderBy('sort_order')
                ->orderBy('label')
                ->get(['id', 'label', 'label_en', 'sort_order']);

            return json($res, ['data' => $items])
                ->withHeader('Cache-Control', 'public, max-age=3600');
        });

        $g->get('/lookups/muscle-roles', function (Request $req, Response $res) {
            $roles = [
                ['slug'=>'prime_mover',          'label'=>'Motore primario',           'label_en'=>'Prime mover',           'color'=>'bg-red-100 text-red-800',      'description'=>'Genera la forza principale per produrre il movimento.',                                      'description_en'=>'Generates the primary force to produce movement.',                                  'example'=>'Bicipite brachiale nel curl',                              'example_en'=>'Biceps brachii in the curl'],
                ['slug'=>'antagonist',            'label'=>'Antagonista',               'label_en'=>'Antagonist',            'color'=>'bg-orange-100 text-orange-800','description'=>'Si oppone all\'agonista, cedendo in modo controllato.',                                     'description_en'=>'Opposes the agonist, yielding in a controlled manner.',                             'example'=>'Tricipite durante il curl',                                'example_en'=>'Triceps during the curl'],
                ['slug'=>'synergist',             'label'=>'Sinergico',                 'label_en'=>'Synergist',             'color'=>'bg-amber-100 text-amber-800',  'description'=>'Assiste il motore primario nello stesso movimento.',                                        'description_en'=>'Assists the prime mover in the same movement.',                                     'example'=>'Brachioradiale nel curl',                                  'example_en'=>'Brachioradialis in the curl'],
                ['slug'=>'stabilizer_proximal',   'label'=>'Stabilizzatore prossimale', 'label_en'=>'Proximal stabilizer',   'color'=>'bg-blue-100 text-blue-800',   'description'=>'Fissa un segmento vicino al corpo.',                                                        'description_en'=>'Fixes a segment close to the body.',                                                'example'=>'Cuffia dei rotatori nella bench press',                    'example_en'=>'Rotator cuff in the bench press'],
                ['slug'=>'stabilizer_distal',     'label'=>'Stabilizzatore distale',    'label_en'=>'Distal stabilizer',     'color'=>'bg-blue-100 text-blue-800',   'description'=>'Fissa un segmento periferico.',                                                             'description_en'=>'Fixes a peripheral segment.',                                                       'example'=>'Flessori avambraccio nell\'impugnatura',                   'example_en'=>'Forearm flexors in the grip'],
                ['slug'=>'neutralizer',           'label'=>'Neutralizzatore',           'label_en'=>'Neutralizer',           'color'=>'bg-cyan-100 text-cyan-800',   'description'=>'Cancella un\'azione indesiderata del motore primario.',                                     'description_en'=>'Cancels an unwanted action of the prime mover.',                                    'example'=>'Abduttori nella flessione dell\'anca col retto femorale',  'example_en'=>'Abductors in hip flexion with the rectus femoris'],
                ['slug'=>'fixator',               'label'=>'Fissatore',                 'label_en'=>'Fixator',               'color'=>'bg-indigo-100 text-indigo-800','description'=>'Mantiene posture contro gravità in isometrica.',                                           'description_en'=>'Maintains posture against gravity in isometric contraction.',                       'example'=>'Erettori spinali nello stacco',                            'example_en'=>'Spinal erectors in the deadlift'],
                ['slug'=>'decelerator',           'label'=>'Deceleratore',              'label_en'=>'Decelerator',           'color'=>'bg-purple-100 text-purple-800','description'=>'Controlla il rallentamento in eccentrica.',                                                'description_en'=>'Controls deceleration eccentrically.',                                              'example'=>'Ischiocrurali nell\'atterraggio dopo il salto',            'example_en'=>'Hamstrings on landing after a jump'],
                ['slug'=>'tonic',                 'label'=>'Posturale (tonico)',         'label_en'=>'Postural (tonic)',      'color'=>'bg-pink-100 text-pink-800',   'description'=>'Fibre lente, mantiene postura. Tende all\'ipertono.',                                      'description_en'=>'Slow-twitch fibers, maintains posture. Prone to hypertonicity.',                    'example'=>'Soleo, ileo-psoas, trapezio superiore',                    'example_en'=>'Soleus, iliopsoas, upper trapezius'],
                ['slug'=>'phasic',                'label'=>'Fasico',                    'label_en'=>'Phasic',                'color'=>'bg-green-100 text-green-800', 'description'=>'Fibre rapide, movimenti dinamici. Tende all\'ipotonia.',                                   'description_en'=>'Fast-twitch fibers, dynamic movements. Prone to hypotonicity.',                     'example'=>'Gluteo medio, addominali profondi',                        'example_en'=>'Gluteus medius, deep abdominals'],
                ['slug'=>'co_contractor',         'label'=>'Co-contrattore',            'label_en'=>'Co-contractor',         'color'=>'bg-teal-100 text-teal-800',   'description'=>'Agonista e antagonista si contraggono simultaneamente per rigidità articolare.',            'description_en'=>'Agonist and antagonist contract simultaneously for joint stiffness.',                'example'=>'Quadricipiti/ischiocrurali in ricezione',                  'example_en'=>'Quadriceps/hamstrings on landing'],
                ['slug'=>'auxiliary',             'label'=>'Accessorio',                'label_en'=>'Auxiliary',             'color'=>'bg-gray-100 text-gray-700',   'description'=>'Partecipa solo ad alto carico o ROM estremo.',                                             'description_en'=>'Participates only at high load or extreme ROM.',                                    'example'=>'Coracobrachiale nell\'abduzione della spalla a carichi alti','example_en'=>'Coracobrachialis in shoulder abduction at high loads'],
                ['slug'=>'respiratory_accessory', 'label'=>'Respiratorio accessorio',   'label_en'=>'Respiratory accessory', 'color'=>'bg-slate-100 text-slate-700', 'description'=>'In alta intensità diventa attivamente respiratorio.',                                      'description_en'=>'Becomes actively respiratory at high intensity.',                                   'example'=>'Scaleni, SCOM nell\'HIIT',                                 'example_en'=>'Scalenes, SCM in HIIT'],
            ];
            return json($res, ['data' => $roles])
                ->withHeader('Cache-Control', 'public, max-age=86400');
        });

        // Write endpoints (POST/PATCH/PUT/DELETE) for clients/sessions/programs
        $writes = require __DIR__ . '/writes.php';
        $writes($g);

        // =====================================================================
        // Fase 9.3 — Cancellazione account (Right to be forgotten, Art. 17)
        // =====================================================================

        // DELETE /api/trainer/account — richiede password, elimina in cascata
        $g->delete('/trainer/account', function (Request $req, Response $res) {
            $trainerId = $req->getAttribute('trainerId');
            $body = (array) $req->getParsedBody();
            $password = (string) ($body['password'] ?? '');
            $confirm = (string) ($body['confirm'] ?? '');

            if ($confirm !== 'ELIMINA IL MIO ACCOUNT') {
                return json($res, ['error' => 'Conferma non valida'], 400);
            }

            $user = User::find($trainerId);
            if (!$user) return json($res, ['error' => 'Utente non trovato'], 404);
            if ($user->role === 'admin') {
                return json($res, ['error' => 'Gli account admin non possono essere eliminati da qui'], 403);
            }
            if (!password_verify($password, $user->password_hash)) {
                return json($res, ['error' => 'Password errata'], 403);
            }

            $user->delete(); // FK cascade elimina tutto
            return json($res, ['message' => 'Account eliminato']);
        });

        // =====================================================================
        // Dashboard
        // =====================================================================

        // GET /api/dashboard/summary — aggregazioni on-the-fly per la home trainer
        $g->get('/dashboard/summary', function (Request $req, Response $res) {
            $trainerId = $req->getAttribute('trainerId');
            $now = new \DateTimeImmutable('now');
            $today = $now->format('Y-m-d');
            $last30 = $now->modify('-30 days')->format('Y-m-d');

            // Clienti attivi
            $activeClients = Client::where('trainer_id', $trainerId)
                ->where('status', 'Attivo')
                ->count();

            // Sedute completate ultimi 30gg
            $sessionsLast30 = Session::whereHas('client', fn($q) => $q->where('trainer_id', $trainerId))
                ->where('status', 'effettuata')
                ->where('date', '>=', $last30)
                ->count();

            // Cliente più attivo (30gg)
            $topClientRow = Capsule::table('sessions')
                ->join('clients', 'sessions.client_id', '=', 'clients.id')
                ->where('clients.trainer_id', $trainerId)
                ->where('sessions.status', 'effettuata')
                ->where('sessions.date', '>=', $last30)
                ->select('clients.name', Capsule::raw('COUNT(*) as sessions_count'))
                ->groupBy('clients.id', 'clients.name')
                ->orderByDesc('sessions_count')
                ->first();

            // Top esercizi (30gg) — da session_group_exercises
            $topExercises = Capsule::table('session_group_exercises as sge')
                ->join('session_groups as sg', 'sge.group_id', '=', 'sg.id')
                ->join('sessions as s', 'sg.session_id', '=', 's.id')
                ->join('clients as c', 's.client_id', '=', 'c.id')
                ->join('exercises as e', 'sge.exercise_id', '=', 'e.id')
                ->where('c.trainer_id', $trainerId)
                ->where('s.status', 'effettuata')
                ->where('s.date', '>=', $last30)
                ->select('e.name', Capsule::raw('COUNT(*) as count'))
                ->groupBy('e.id', 'e.name')
                ->orderByDesc('count')
                ->limit(5)
                ->get();

            // Distribuzione clienti (30gg) — top 5 + "Altri"
            $clientDistRows = Capsule::table('sessions')
                ->join('clients', 'sessions.client_id', '=', 'clients.id')
                ->where('clients.trainer_id', $trainerId)
                ->where('sessions.status', 'effettuata')
                ->where('sessions.date', '>=', $last30)
                ->select('clients.name', Capsule::raw('COUNT(*) as count'))
                ->groupBy('clients.id', 'clients.name')
                ->orderByDesc('count')
                ->get();
            $top5 = $clientDistRows->slice(0, 5)->values();
            $rest = $clientDistRows->slice(5)->sum('count');
            $clientDistribution = $top5->map(fn($r) => ['name' => $r->name, 'value' => (int)$r->count])->toArray();
            if ($rest > 0) {
                $clientDistribution[] = ['name' => 'Altri', 'value' => (int)$rest];
            }

            // Weekly trend (8 settimane)
            $weekStart = $now->modify('monday this week')->modify('-7 weeks');
            $sessionsForWeeks = Session::whereHas('client', fn($q) => $q->where('trainer_id', $trainerId))
                ->where('date', '>=', $weekStart->format('Y-m-d'))
                ->get(['date', 'status']);
            $weekly = [];
            for ($i = 0; $i < 8; $i++) {
                $ws = $weekStart->modify("+{$i} weeks");
                $we = $ws->modify('+7 days');
                $done = 0; $scheduled = 0;
                foreach ($sessionsForWeeks as $sw) {
                    $d = $sw->date->format('Y-m-d');
                    if ($d >= $ws->format('Y-m-d') && $d < $we->format('Y-m-d')) {
                        if ($sw->status === 'effettuata') $done++;
                        elseif ($sw->status === 'da_effettuare') $scheduled++;
                    }
                }
                $weekly[] = [
                    'label' => $ws->format('j/n'),
                    'done' => $done,
                    'scheduled' => $scheduled,
                ];
            }

            return json($res, ['data' => [
                'kpi' => [
                    'activeClients' => $activeClients,
                    'sessionsLast30' => $sessionsLast30,
                    'topClient' => $topClientRow
                        ? ['name' => $topClientRow->name, 'sessions' => (int)$topClientRow->sessions_count]
                        : null,
                    'topExercises' => $topExercises->map(fn($r) => ['name' => $r->name, 'count' => (int)$r->count])->toArray(),
                ],
                'weekly' => $weekly,
                'clientDistribution' => $clientDistribution,
                'today' => $today,
            ]]);
        });

    })->add(new JwtAuthMiddleware($jwtSecret));

    // =====================================================================
    // Admin routes (protected by JWT + RequireAdmin)
    // =====================================================================
    $app->group('/api', function (RouteCollectorProxy $g) {
        $adminRoutes = require __DIR__ . '/admin.php';
        $adminRoutes($g);
    })->add(new JwtAuthMiddleware($jwtSecret));
};
