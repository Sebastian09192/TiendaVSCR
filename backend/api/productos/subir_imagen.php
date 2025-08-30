<?php
// Endpoint simple para subir imagenes desde admin
// Guarda archivos en ../frontend/assets/img/

// Cabeceras
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

// Sólo aceptar POST con un archivo
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["mensaje" => "Método no permitido"]);
    exit();
}

// Verificar que exista archivo
if (!isset($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(["mensaje" => "No se recibió archivo válido"]);
    exit();
}

// Validar tipo MIME (permitir jpeg/png/webp/gif)
$finfo = finfo_open(FILEINFO_MIME_TYPE);
$mime = finfo_file($finfo, $_FILES['image']['tmp_name']);
$allowed = ['image/jpeg','image/png','image/webp','image/gif'];
if (!in_array($mime, $allowed)) {
    http_response_code(400);
    echo json_encode(["mensaje" => "Tipo de archivo no permitido"]);
    exit();
}

// Preparar carpeta de destino (frontend/assets/img)
$targetDir = __DIR__ . '/../../frontend/assets/img/';
if (!is_dir($targetDir)) mkdir($targetDir, 0755, true);

// Generar nombre único
$ext = pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION);
$basename = bin2hex(random_bytes(8));
$filename = $basename . '.' . $ext;
$targetPath = $targetDir . $filename;

// LOG: preparar carpeta de logs
$logDir = __DIR__ . '/../../logs/';
if (!is_dir($logDir)) mkdir($logDir, 0755, true);
$logFile = $logDir . 'upload_debug.log';

$log = [];
$log[] = "---- upload attempt " . date('c') . " ----";
$log[] = "FILES: " . print_r($_FILES, true);
$log[] = "temp name exists: " . (file_exists($_FILES['image']['tmp_name']) ? 'yes' : 'no');
$log[] = "is_uploaded_file: " . (is_uploaded_file($_FILES['image']['tmp_name']) ? 'yes' : 'no');
$log[] = "upload_tmp_dir: " . ini_get('upload_tmp_dir');
$log[] = "targetDir: " . $targetDir;
$log[] = "targetDir exists: " . (is_dir($targetDir) ? 'yes' : 'no');
$log[] = "targetDir writable: " . (is_writable($targetDir) ? 'yes' : 'no');

if (move_uploaded_file($_FILES['image']['tmp_name'], $targetPath)) {
    // Devolver la ruta relativa que usará el frontend
    $relative = 'assets/img/' . $filename;
    $log[] = "moved to: " . $targetPath;
    file_put_contents($logFile, implode("\n", $log) . "\n", FILE_APPEND);
    echo json_encode(["imagen_url" => $relative, "mensaje" => "Archivo subido"]);
    exit();
} else {
    $last = error_get_last();
    $log[] = "move_uploaded_file failed";
    $log[] = "error_get_last: " . print_r($last, true);
    file_put_contents($logFile, implode("\n", $log) . "\n", FILE_APPEND);
    http_response_code(500);
    echo json_encode(["mensaje" => "No se pudo mover el archivo"]);
    exit();
}
