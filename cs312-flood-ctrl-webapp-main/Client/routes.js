/*
  Routes Display Script
  Fetches and displays multiple route options from user's location to selected destination
*/

// Load routes when page finishes loading
document.addEventListener("DOMContentLoaded", function() {
    loadRoutes();
});

// Navigate back to home page
function goBack() {
    window.location.href = "home.html";
}

/*
  Main Route Loading Function
  Retrieves destination info from storage and fetches available routes from server
  Includes user's GPS coordinates if available for personalized routes
*/
async function loadRoutes() {
    // Get stored destination and user location data
    const destinationId = localStorage.getItem("destination_id");
    const destinationName = localStorage.getItem("destination_name");
    const userLat = localStorage.getItem("user_lat");
    const userLng = localStorage.getItem("user_lng");

    // Verify destination was selected
    if (!destinationId) {
        showError("No destination selected. Please go back and select a location.");
        return;
    }

    // Update page header with destination name
    const header = document.querySelector('.content h1');
    if (header && destinationName) {
        header.textContent = `Routes to ${destinationName}`;
    }

    try {
        // Build API request URL with user location if available
        let url = `get_routes.php?destination_id=${destinationId}`;
        if (userLat && userLng) {
            url += `&user_lat=${userLat}&user_lng=${userLng}`;
        }

        // Fetch routes from server
        const response = await fetch(url);
        const result = await response.json();

        // Display routes or show error
        if (result.success) {
            if (result.data.length === 0) {
                showError("No routes available to this destination.");
            } else {
                displayRoutes(result.data, result.user_location);
            }
        } else {
            console.error('Error loading routes:', result.error);
            showError('Failed to load routes: ' + result.error);
        }
    } catch (error) {
        console.error('Fetch error:', error);
        showError('Failed to connect to server');
    }
}

/*
  Display Routes on Page
  Creates route cards for each available path option
  Shows user's current location if GPS is enabled
*/
function displayRoutes(routes, userLocation) {
    const routesContainer = document.querySelector('.routes');
    routesContainer.innerHTML = '';

    // Display user's GPS coordinates if available
    if (userLocation && userLocation.lat && userLocation.lng) {
        const locationInfo = document.createElement('div');
        locationInfo.style.cssText = 'background: rgba(76, 175, 80, 0.1); padding: 15px; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #4CAF50;';
        locationInfo.innerHTML = `
            <p style="margin: 0; color: #FFFFFF;">
                <strong>📍 Your Location:</strong> ${userLocation.lat.toFixed(6)}°N, ${userLocation.lng.toFixed(6)}°E
            </p>
        `;
        routesContainer.appendChild(locationInfo);
    }

    // Create and display a card for each route
    routes.forEach((route, index) => {
        const card = createRouteCard(route, index);
        routesContainer.appendChild(card);
    });
}

/*
  Create Individual Route Card
  Formats and displays route information including:
  - Starting point and destination
  - Total distance (meters or kilometers)
  - Estimated walking time
  - Special badges (Direct, Nearest)
*/
function createRouteCard(route, index) {
    const card = document.createElement('div');
    card.className = 'route-card';

    // Format distance (convert to km if over 1000m)
    let distanceText;
    if (route.distance >= 1000) {
        distanceText = (route.distance / 1000).toFixed(2) + ' km';
    } else {
        distanceText = route.distance.toFixed(1) + ' m';
    }

    // Format time (convert seconds to minutes)
    const timeMinutes = Math.ceil(route.estimated_time / 60);
    const timeText = timeMinutes + ' min' + (timeMinutes !== 1 ? 's' : '');

    // Add badge for special route types
    let badge = '';
    if (route.route_type === 'direct') {
        badge = '<span style="background: #4CAF50; color: white; padding: 4px 8px; border-radius: 4px; font-size: 11px; margin-left: 8px;">🎯 Direct Route</span>';
    } else if (route.distance_from_user !== null && route.distance_from_user < 50) {
        badge = '<span style="background: #2196F3; color: white; padding: 4px 8px; border-radius: 4px; font-size: 11px; margin-left: 8px;">📍 Nearest</span>';
    }

    // Create path description based on route type
    let pathInfo = '';
    if (route.route_type === 'direct') {
        pathInfo = '<p style="color: #ffffff; font-size: 13px; margin: 5px 0;">Direct path from your current location</p>';
    } else if (route.distance_from_user !== null) {
        const distFromUser = route.distance_from_user < 1000
            ? route.distance_from_user.toFixed(0) + ' m'
            : (route.distance_from_user / 1000).toFixed(2) + ' km';
        pathInfo = `<p style="color: #ffffff; font-size: 13px; margin: 5px 0;">Walk ${distFromUser} to ${route.from_room}, then proceed to destination</p>`;
    }

    // Build card HTML with all route information
    card.innerHTML = `
        <div class="route-info">
            <p><strong>Route ${index + 1}: ${route.from_room} → ${route.to_room}</strong>${badge}</p>
            ${pathInfo}
            <p>Total Distance: ${distanceText}</p>
            <p>Estimated Time: ${timeText}</p>
        </div>
        <button class="go-btn" onclick='selectRoute(${JSON.stringify(route)})'>GO</button>
    `;

    return card;
}

/*
  Handle Route Selection
  Saves chosen route to storage and navigates to map view
*/
function selectRoute(route) {
    // Store selected route for map display
    localStorage.setItem("selected_route", JSON.stringify(route));

    // Go to map page to show route path
    window.location.href = "map.html";
}

/*
  Display Error Message
  Shows error with option to return to location selection
*/
function showError(message) {
    const routesContainer = document.querySelector('.routes');
    routesContainer.innerHTML = `
        <div style="background: rgba(244, 67, 54, 0.1); color: #c62828; padding: 20px; border-radius: 8px; text-align: center; margin: 20px; border: 1px solid rgba(244, 67, 54, 0.3);">
            <p style="font-size: 18px; margin-bottom: 15px;">⚠️ ${message}</p>
            <button onclick="goBack()" style="background: #1976d2; color: white; border: none; padding: 12px 24px; border-radius: 6px; cursor: pointer; font-size: 14px;">
                ← Back to Locations
            </button>
        </div>
    `;
}