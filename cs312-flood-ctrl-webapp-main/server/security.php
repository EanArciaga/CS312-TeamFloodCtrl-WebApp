<?php
function sanitize($data) {
    return htmlspecialchars(strip_tags(trim($data)));
}

function checkSession() {
    session_start();
    if (!isset($_SESSION['user_id'])) {
        echo json_encode(["status" => "error", "message" => "Unauthorized access"]);
        exit;
    }
}
?>