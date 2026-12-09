<?php

declare(strict_types=1);


use DI\Container;
use Slim\Factory\AppFactory;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use App\Exceptions\QuotaExceededException;

require_once __DIR__ . '/../src/bootstrap.php';

// Suppress deprecation warnings from vendored libs on PHP 8.4+ (they leak into JSON output)
error_reporting(E_ALL & ~E_DEPRECATED & ~E_USER_DEPRECATED);
ini_set('display_errors', '0');

$container = new Container();
AppFactory::setContainer($container);
$app = AppFactory::create();

// JSON body parser
$app->addBodyParsingMiddleware();
$app->addRoutingMiddleware();

// CORS — supporta più origini separate da virgola (es: http://localhost:5173,http://localhost:5174)
$allowedOrigins = array_map('trim', explode(',', $_ENV['CORS_ORIGIN'] ?? '*'));
$app->add(function (Request $request, $handler) use ($allowedOrigins) {
    $response = $handler->handle($request);
    $origin = $request->getHeaderLine('Origin');
    $allow = '*';
    if ($allowedOrigins !== ['*']) {
        // echo back the exact origin if allowed, else the first configured one
        $allow = in_array($origin, $allowedOrigins, true) ? $origin : $allowedOrigins[0];
    }
    return $response
        ->withHeader('Access-Control-Allow-Origin', $allow)
        ->withHeader('Vary', 'Origin')
        ->withHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        ->withHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
});
$app->options('/{routes:.+}', fn(Request $req, Response $res) => $res);

// Error middleware
$debug = ($_ENV['APP_DEBUG'] ?? 'false') === 'true';
$errorMiddleware = $app->addErrorMiddleware($debug, true, true);

// Handler globale 402 per QuotaExceededException
$errorMiddleware->setErrorHandler(
    QuotaExceededException::class,
    function (Request $request, QuotaExceededException $exception) use ($app): Response {
        $response = $app->getResponseFactory()->createResponse(402);
        $response->getBody()->write(json_encode($exception->toPayload(), JSON_UNESCAPED_UNICODE));
        return $response->withHeader('Content-Type', 'application/json');
    },
    true // handleSubclasses
);

// Routes
(require __DIR__ . '/../src/Routes/api.php')($app);

$app->run();
