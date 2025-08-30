<?php
// Devuelve la lista de imágenes dentro de frontend/assets/img/
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");

$imgDir = __DIR__ . '/../../frontend/assets/img/';
$relativePrefix = 'assets/img/';

$result = [];
if (is_dir($imgDir)) {
    $files = scandir($imgDir);
    foreach ($files as $f) {
        if ($f === '.' || $f === '..') continue;
        $path = $imgDir . $f;
        if (is_file($path)) {
            // Solo devolver imágenes comunes por extensión
            $ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
            if (in_array($ext, ['jpg','jpeg','png','webp','gif','svg'])) {
                $result[] = $relativePrefix . $f;
            }
        }
    }
}

echo json_encode(["imagenes" => $result]);
