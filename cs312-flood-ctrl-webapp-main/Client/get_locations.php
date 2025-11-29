<?php
// get_locations.php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

require_once '../server/security.php'; // for sanitize only

// Import the Database class
require_once '../server/database.php';

try {
    // Create shared DB connection
    $db = new Database();
    $pdo = $db->pdo;

    // Sanitize the filter if provided
    $type = isset($_GET['type']) ? sanitize($_GET['type']) : '';

    // Use stored procedure
    $stmt = $pdo->prepare("CALL sp_GetLocations(:type)");
    $stmt->bindParam(':type', $type, PDO::PARAM_STR);
    $stmt->execute();

    $locations = $stmt->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        'success' => true,
        'data' => $locations
    ]);

} catch(PDOException $e) {
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>