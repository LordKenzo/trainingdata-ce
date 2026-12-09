<?php

declare(strict_types=1);

use App\Middleware\RequireAdminMiddleware;
use Illuminate\Database\Capsule\Manager as Capsule;
use App\Models\User;
use App\Models\Client;
use App\Support\Helpers;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\Routing\RouteCollectorProxy;
use Ramsey\Uuid\Uuid;

return function (RouteCollectorProxy $group) {

    // Admin-only routes
    $group->group('/admin', function (RouteCollectorProxy $admin) {
        // ============================================================================
        // DASHBOARD STATS
        // ============================================================================

        $admin->get('/stats', function (Request $request, Response $response) {
            $db = \Illuminate\Database\Capsule\Manager::connection();

            $totalTrainers = User::where('role', 'trainer')->count();

            $newThisMonth = User::where('role', 'trainer')
                ->whereRaw('MONTH(created_at) = MONTH(NOW()) AND YEAR(created_at) = YEAR(NOW())')
                ->count();

            $totalClients = Client::count();

            $response->getBody()->write(json_encode(['data' => [
                'total_trainers'       => $totalTrainers,
                'new_this_month'       => $newThisMonth,
                'total_clients'        => $totalClients,
            ]]));
            return $response->withHeader('Content-Type', 'application/json');
        });

        // ============================================================================
        // TRAINERS MANAGEMENT
        // ============================================================================
        
        // POST /api/admin/trainers - Crea un account trainer (niente registrazione pubblica)
        $admin->post('/trainers', function (Request $request, Response $response) {
            $body     = (array) $request->getParsedBody();
            $name     = trim((string) ($body['name'] ?? ''));
            $email    = mb_strtolower(trim((string) ($body['email'] ?? '')));
            $password = (string) ($body['password'] ?? '');
            $role     = ($body['role'] ?? 'trainer') === 'admin' ? 'admin' : 'trainer';

            $error = null;
            if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) $error = 'Nome ed email validi sono obbligatori';
            elseif (mb_strlen($password) < 8) $error = 'La password deve avere almeno 8 caratteri';
            elseif (User::where('email', $email)->exists()) $error = 'Email già registrata';
            if ($error) {
                $response->getBody()->write(json_encode(['error' => $error]));
                return $response->withStatus(422)->withHeader('Content-Type', 'application/json');
            }

            $user = User::create([
                'id'             => 'u-' . bin2hex(random_bytes(8)),
                'email'          => $email,
                'password_hash'  => password_hash($password, PASSWORD_BCRYPT),
                'name'           => $name,
                'role'           => $role,
                'is_first_login' => true,
            ]);

            $response->getBody()->write(json_encode(['data' => $user]));
            return $response->withStatus(201)->withHeader('Content-Type', 'application/json');
        });

        // GET /api/admin/trainers - List all trainers
        $admin->get('/trainers', function (Request $request, Response $response) {
            $trainers = User::whereIn('role', ['trainer', 'admin'])
                                ->orderBy('created_at', 'DESC')
                ->get();
            
            $response->getBody()->write(json_encode(['data' => $trainers]));
            return $response->withHeader('Content-Type', 'application/json');
        });
        
        // GET /api/admin/trainers/{id} - Get single trainer
        $admin->get('/trainers/{id}', function (Request $request, Response $response, array $args) {
            $trainer = User::whereIn('role', ['trainer', 'admin'])
                                ->find($args['id']);
            
            if (!$trainer) {
                $response->getBody()->write(json_encode(['error' => 'Trainer not found']));
                return $response->withStatus(404)->withHeader('Content-Type', 'application/json');
            }
            
            $response->getBody()->write(json_encode(['data' => $trainer]));
            return $response->withHeader('Content-Type', 'application/json');
        });
        
        // DELETE /api/admin/trainers/{id} - Hard delete trainer + all owned data (cascade)
        $admin->delete('/trainers/{id}', function (Request $request, Response $response, array $args) {
            $trainer = User::where('role', 'trainer')->find($args['id']);
            if (!$trainer) {
                $response->getBody()->write(json_encode(['error' => 'Trainer not found']));
                return $response->withStatus(404)->withHeader('Content-Type', 'application/json');
            }
            $trainer->delete();
            return $response->withStatus(204);
        });

    })->add(new RequireAdminMiddleware());
};
