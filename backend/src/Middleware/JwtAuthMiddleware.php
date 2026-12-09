<?php

declare(strict_types=1);

namespace App\Middleware;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface as Handler;
use Slim\Psr7\Response as SlimResponse;

/**
 * Validates a Bearer JWT and injects 'trainerId' + 'trainerEmail' + 'userRole' attributes
 * into the request. Returns 401 JSON on invalid/missing tokens.
 */
final class JwtAuthMiddleware implements MiddlewareInterface
{
    public function __construct(private string $secret) {}

    public function process(Request $request, Handler $handler): Response
    {
        $header = $request->getHeaderLine('Authorization');
        if (!preg_match('/^Bearer\s+(.+)$/i', $header, $m)) {
            return $this->unauthorized('Missing or malformed Authorization header');
        }
        $token = $m[1];

        try {
            $decoded = JWT::decode($token, new Key($this->secret, 'HS256'));
        } catch (\Throwable $e) {
            return $this->unauthorized('Invalid or expired token: ' . $e->getMessage());
        }

        $request = $request
            ->withAttribute('trainerId', $decoded->sub ?? null)
            ->withAttribute('trainerEmail', $decoded->email ?? null)
            ->withAttribute('userRole', $decoded->role ?? 'trainer');

        return $handler->handle($request);
    }

    private function unauthorized(string $message): Response
    {
        $res = new SlimResponse(401);
        $res->getBody()->write(json_encode(['error' => $message]));
        return $res->withHeader('Content-Type', 'application/json');
    }
}
