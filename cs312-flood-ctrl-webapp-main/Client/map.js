// map.js - Display selected route on map

let selectedRoute = null;
let zoomLevel = 1;
const canvas = document.getElementById('pathCanvas');
const ctx = canvas ? canvas.getContext('2d') : null;

document.addEventListener('DOMContentLoaded', () => {
  loadRoute();
  setupButtons();
});

// Load selected route from localStorage
function loadRoute() {
  const routeData = localStorage.getItem('selected_route');

  if (!routeData) {
    showError('No route selected. Redirecting...');
    setTimeout(() => {
      window.location.href = 'home.html';
    }, 2000);
    return;
  }

  try {
    selectedRoute = JSON.parse(routeData);
    console.log('Loaded route:', selectedRoute);
    displayRouteInfo();
    drawRoute();
  } catch (error) {
    console.error('Error parsing route:', error);
    showError('Error loading route data.');
  }
}

// Display route information in the info box
function displayRouteInfo() {
  const infoBox = document.querySelector('.route-info');

  if (!infoBox || !selectedRoute) return;

  // Format distance
  let distanceText;
  if (selectedRoute.distance >= 1000) {
    distanceText = (selectedRoute.distance / 1000).toFixed(2) + ' km';
  } else {
    distanceText = selectedRoute.distance.toFixed(1) + ' m';
  }

  // Format time
  const timeMinutes = Math.ceil(selectedRoute.estimated_time / 60);
  const timeText = timeMinutes + ' min' + (timeMinutes !== 1 ? 's' : '');

  infoBox.innerHTML = `
    <p><strong>${selectedRoute.from_room} → ${selectedRoute.to_room}</strong></p>
    <p><strong>Distance:</strong> ${distanceText}</p>
    <p><strong>Estimated time:</strong> ${timeText}</p>
    <p style="font-size: 0.85em; color: white; margin-top: 8px;">
      ${selectedRoute.route_type === 'direct' ? '🎯 Direct route from your location' : '📍 Via designated path'}
    </p>
  `;
}

// Draw route on canvas
function drawRoute() {
  if (!canvas || !ctx || !selectedRoute) return;

  const mapImage = document.querySelector('.map-image');

  // Wait for image to load
  if (!mapImage.complete) {
    mapImage.onload = () => drawRoute();
    return;
  }

  // Set canvas size to match image
  canvas.width = mapImage.clientWidth;
  canvas.height = mapImage.clientHeight;

  // Parse path coordinates
  let pathCoords;
  try {
    if (typeof selectedRoute.path_coordinates === 'string') {
      pathCoords = JSON.parse(selectedRoute.path_coordinates);
    } else {
      pathCoords = selectedRoute.path_coordinates;
    }
  } catch (error) {
    console.error('Error parsing path coordinates:', error);
    return;
  }

  if (!pathCoords || pathCoords.length < 2) {
    console.warn('Invalid path coordinates');
    return;
  }

  console.log('Path coordinates:', pathCoords);

  // Convert lat/lng to pixel coordinates
  // This is a simplified conversion - you'll need to adjust based on your map's actual coordinates
  const mapBounds = getMapBounds();
  const pixelCoords = pathCoords.map(coord =>
    latLngToPixel(coord.lat, coord.lng, mapBounds, canvas.width, canvas.height)
  );

  // Clear canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw path
  ctx.beginPath();
  ctx.strokeStyle = '#2196F3';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Add shadow for better visibility
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  pixelCoords.forEach((point, index) => {
    if (index === 0) {
      ctx.moveTo(point.x, point.y);
    } else {
      ctx.lineTo(point.x, point.y);
    }
  });

  ctx.stroke();

  // Draw start marker (circle)
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#4CAF50';
  ctx.beginPath();
  ctx.arc(pixelCoords[0].x, pixelCoords[0].y, 8, 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Draw end marker (circle)
  ctx.fillStyle = '#F44336';
  ctx.beginPath();
  ctx.arc(pixelCoords[pixelCoords.length - 1].x, pixelCoords[pixelCoords.length - 1].y, 8, 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Update marker positions in the legend
  updateMarkerLegend();
}

// Get map bounds (you'll need to configure these based on your actual map)
function getMapBounds() {
  // These should match the coordinate range of your locations
  // Adjust based on your actual data
  return {
    north: 15.486000,
    south: 15.485000,
    east: 120.965200,
    west: 120.964200
  };
}

// Convert lat/lng to pixel coordinates on the map
function latLngToPixel(lat, lng, bounds, width, height) {
  const x = ((lng - bounds.west) / (bounds.east - bounds.west)) * width;
  const y = ((bounds.north - lat) / (bounds.north - bounds.south)) * height;
  return { x, y };
}

// Update marker legend colors
function updateMarkerLegend() {
  const youMarker = document.querySelector('.marker.you');
  const destMarker = document.querySelector('.marker.destination');

  if (youMarker && selectedRoute) {
    youMarker.textContent = `Start: ${selectedRoute.from_room}`;
    youMarker.style.background = '#4CAF50';
  }

  if (destMarker && selectedRoute) {
    destMarker.textContent = `End: ${selectedRoute.to_room}`;
    destMarker.style.background = '#F44336';
  }
}

// Setup buttons
function setupButtons() {
  const changeBtn = document.querySelector('.change-btn');
  const zoomBtns = document.querySelectorAll('.zoom-btn');

  if (changeBtn) {
    changeBtn.addEventListener('click', () => {
      window.location.href = 'routes.html';
    });
  }

  zoomBtns.forEach((btn, index) => {
    btn.addEventListener('click', () => {
      if (index === 0) {
        // Zoom out (-)
        zoomLevel = Math.max(0.5, zoomLevel - 0.1);
      } else {
        // Zoom in (+)
        zoomLevel = Math.min(2, zoomLevel + 0.1);
      }
      applyZoom();
    });
  });

  // Redraw on window resize
  window.addEventListener('resize', () => {
    if (selectedRoute) {
      drawRoute();
    }
  });
}

// Apply zoom to map
function applyZoom() {
  const mapStage = document.querySelector('.map-stage');
  if (mapStage) {
    mapStage.style.transform = `scale(${zoomLevel})`;
  }
}

// Show error message
function showError(message) {
  const container = document.querySelector('.map-container');
  if (container) {
    container.innerHTML = `
      <div style="text-align: center; color: white; background: rgba(0,0,0,0.7); padding: 30px; border-radius: 10px;">
        <h2>⚠️ ${message}</h2>
        <p>Redirecting to home page...</p>
      </div>
    `;
  }
}