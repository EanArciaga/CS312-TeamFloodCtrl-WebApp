<?php
/*
  Route Calculator
  Finds the shortest paths from user's location to a destination room
*/

// Set JSON response and allow cross-origin access
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

// Import security and database functions
require_once '../server/security.php';
require_once '../server/database.php';

try {
    // Connect to database
    $db = new Database();
    $pdo = $db->pdo;

    /*
      Get and sanitize user input:
      - destination_id: target room
      - user_lat/lng: user's GPS coordinates
    */
    $destinationId = isset($_GET['destination_id'])
        ? intval(sanitize($_GET['destination_id']))
        : 0;

    $userLat = isset($_GET['user_lat'])
        ? floatval(sanitize($_GET['user_lat']))
        : null;

    $userLng = isset($_GET['user_lng'])
        ? floatval(sanitize($_GET['user_lng']))
        : null;

    // Validate destination ID
    if ($destinationId <= 0) {
        echo json_encode(['success' => false, 'error' => 'Invalid destination ID']);
        exit;
    }

    // Fetch destination details from database
    $stmt = $pdo->prepare("CALL sp_GetDestination(?)");
    $stmt->execute([$destinationId]);
    $destination = $stmt->fetch(PDO::FETCH_ASSOC);

    // Check if destination exists
    if (!$destination) {
        echo json_encode(['success' => false, 'error' => 'Destination not found']);
        exit;
    }

    /*
      Calculate distance between two GPS points
      Uses Haversine formula for accurate Earth surface distances
      Returns distance in meters
    */
    function calculateDistance($lat1, $lon1, $lat2, $lon2) {
        $earthRadius = 6371000; // meters
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);
        $a = sin($dLat/2) * sin($dLat/2) +
             cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
             sin($dLon/2) * sin($dLon/2);
        $c = 2 * atan2(sqrt($a), sqrt(1-$a));
        return $earthRadius * $c;
    }

    // Get all locations except the destination
    $stmt = $pdo->prepare("CALL sp_GetAllLocationsExcept(?)");
    $stmt->execute([$destinationId]);
    $allLocations = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $routes = [];

    /*
      If user location is provided:
      1. Find 5 nearest starting points
      2. Create direct route from user to destination
    */
    if ($userLat && $userLng) {

        // Calculate distance from user to each location
        foreach ($allLocations as &$loc) {
            $loc['distance_from_user'] = calculateDistance(
                $userLat, $userLng,
                $loc['latitude'], $loc['longitude']
            );
        }

        // Sort locations by closest to user
        usort($allLocations, function($a, $b) {
            return $a['distance_from_user'] <=> $b['distance_from_user'];
        });

        // Select 5 nearest locations
        $startingPoints = array_slice($allLocations, 0, 5);

        // Create direct route from user's exact position
        $directDistance = calculateDistance(
            $userLat, $userLng,
            $destination['latitude'], $destination['longitude']
        );

        $routes[] = [
            'route_type' => 'direct',
            'from_room' => 'Your Location',
            'from_lat' => $userLat,
            'from_lng' => $userLng,
            'to_room' => $destination['room_number'],
            'to_lat' => floatval($destination['latitude']),
            'to_lng' => floatval($destination['longitude']),
            'distance' => $directDistance,
            'estimated_time' => $directDistance / 1.4, // Average walking speed
            'path_coordinates' => json_encode([
                ['lat' => $userLat, 'lng' => $userLng],
                ['lat' => floatval($destination['latitude']), 'lng' => floatval($destination['longitude'])]
            ]),
            'distance_from_user' => 0
        ];

    } else {
        // No user location: use first 5 locations
        $startingPoints = array_slice($allLocations, 0, 5);
    }

    /*
      Generate routes from each starting point
      Calculates distance and estimated walking time
    */
    foreach ($startingPoints as $start) {
        $distance = calculateDistance(
            $start['latitude'], $start['longitude'],
            $destination['latitude'], $destination['longitude']
        );

        $routes[] = [
            'route_type' => 'from_location',
            'from_room' => $start['room_number'],
            'from_lat' => floatval($start['latitude']),
            'from_lng' => floatval($start['longitude']),
            'to_room' => $destination['room_number'],
            'to_lat' => floatval($destination['latitude']),
            'to_lng' => floatval($destination['longitude']),
            'distance' => $distance,
            'estimated_time' => $distance / 1.4, // Average walking speed
            'path_coordinates' => json_encode([
                ['lat' => floatval($start['latitude']), 'lng' => floatval($start['longitude'])],
                ['lat' => floatval($destination['latitude']), 'lng' => floatval($destination['longitude'])]
            ]),
            'distance_from_user' => $start['distance_from_user'] ?? null
        ];
    }

    // Sort routes by shortest distance first
    usort($routes, function($a, $b) {
        return $a['distance'] <=> $b['distance'];
    });

    // Return successful response with all routes
    echo json_encode([
        'success' => true,
        'data' => $routes,
        'destination' => $destination,
        'user_location' => [
            'lat' => $userLat,
            'lng' => $userLng
        ]
    ]);

} catch(PDOException $e) {
    // Return error if database operation fails
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>