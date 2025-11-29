let allLocations = [];
let allFloors = [];
let floorImageMap = {};
let defaultFloorImage = '';
let zoomLevel = 1;
let currentX = 0;
let currentY = 0;

document.addEventListener("DOMContentLoaded", function() {
  initializeClientSession();
  loadFloors();
  loadFloorImageMap();
  loadLocations();

  const searchInput = document.getElementById("searchInput");
  searchInput.addEventListener("input", filterLocations);

  const filterSelect = document.getElementById("filter");
  filterSelect.addEventListener("change", filterLocations);

  const floorFilter = document.getElementById("floorFilter");
  floorFilter.addEventListener("change", filterLocations);

  setupMapInteractions();
});

function changeMapImage(floorName) {
  const mapImage = document.getElementById("mapImage");
  if (!mapImage) return;

  const imagePath = floorImageMap[floorName] || defaultFloorImage;
  mapImage.src = imagePath;
  resetMapView();
}

function resetMapView() {
  const mapImage = document.getElementById("mapImage");
  if (!mapImage) return;

  mapImage.style.transform = 'translate(0px, 0px) scale(1)';
  zoomLevel = 1;
  currentX = 0;
  currentY = 0;
}

async function initializeClientSession() {
  try {
    const response = await fetch("http://floodctrl.local:3000/api/client/auth/auto-login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" }
    });

    const data = await response.json();
    if (!data.success) {
      console.warn("Session initialization failed");
    }
  } catch (error) {
    console.warn("Session initialization error:", error);
  }
}

async function loadLocations() {
  const filterSelect = document.getElementById("filter");
  const selectedType = filterSelect.value;

  try {
    let url = 'http://floodctrl.local:3000/api/admin/locations';
    if (selectedType) url += `?type=${selectedType}`;

    const response = await fetch(url);
    const result = await response.json();

    if (result.success) {
      allLocations = result.data;
      filterLocations();
    } else {
      showError('Failed to load locations');
    }
  } catch (error) {
    showError('Failed to connect to server');
  }
}

async function loadFloors() {
  try {
    const response = await fetch('http://floodctrl.local:3000/api/client/floors');
    const result = await response.json();

    if (result.success) {
      allFloors = result.data;
      updateFloorFilter();
    }
  } catch (error) {
    console.error('Fetch floors error:', error);
  }
}

async function loadFloorImageMap() {
  try {
    const response = await fetch('http://floodctrl.local:3000/api/client/floors/image-map');
    const result = await response.json();

    if (result.success) {
      floorImageMap = result.data.imageMap;
      defaultFloorImage = result.data.defaultImage;
    }
  } catch (error) {
    console.error('Fetch floor image map error:', error);
  }
}

function updateFloorFilter() {
  const floorFilter = document.getElementById("floorFilter");
  if (!floorFilter) return;

  floorFilter.innerHTML = '<option value="">All</option>';

  if (!allFloors || allFloors.length === 0) return;

  allFloors.forEach(floor => {
    const option = document.createElement("option");
    option.value = floor.name;
    option.textContent = floor.name;
    floorFilter.appendChild(option);
  });
}

function displayLocations(locations) {
  const locationList = document.getElementById("locationList");
  locationList.innerHTML = '';

  if (locations.length === 0) {
    locationList.innerHTML = '<div style="color: white; text-align: center; padding: 20px;">No locations found</div>';
    return;
  }

  locations.forEach(location => {
    const card = createLocationCard(location);
    locationList.appendChild(card);
  });
}

function createLocationCard(location) {
  const card = document.createElement('div');
  card.className = 'loc-card';
  const typeName = location.type.charAt(0).toUpperCase() + location.type.slice(1);

  const floorInfo = location.floor_name ? `<div class="loc-floor">Floor: ${location.floor_name}</div>` : '';

  card.innerHTML = `
    <div class="loc-text">
      <div class="loc-title">${location.room_number}</div>
      <div class="loc-meta">${location.latitude}° N, ${location.longitude}° E</div>
      <div class="loc-type">${typeName}</div>
      ${floorInfo}
    </div>
    <div class="loc-actions">
      <button class="directions" onclick="handleGetDirections(${location.id}, '${location.room_number}')">
        Get Directions →
      </button>
    </div>
  `;
  return card;
}

function filterLocations() {
  const searchTerm = document.getElementById("searchInput").value.toLowerCase();
  const filterSelect = document.getElementById("filter");
  const floorFilter = document.getElementById("floorFilter");

  const selectedType = filterSelect ? filterSelect.value : "";
  const selectedFloor = floorFilter ? floorFilter.value : "";

  if (selectedFloor && Object.keys(floorImageMap).length > 0) {
    changeMapImage(selectedFloor);
  } else if (Object.keys(floorImageMap).length > 0 && floorFilter && floorFilter.value === "") {
    changeMapImage('3rd Floor');
  }

  let filtered = allLocations;

  if (selectedType) {
    filtered = filtered.filter(location =>
      location.type && location.type.toLowerCase() === selectedType.toLowerCase()
    );
  }

  if (selectedFloor) {
    filtered = filtered.filter(location =>
      (location.floor_name || "") === selectedFloor
    );
  }

  if (searchTerm) {
    filtered = filtered.filter(location =>
      location.room_number.toLowerCase().includes(searchTerm) ||
      location.type.toLowerCase().includes(searchTerm) ||
      (location.floor_name && location.floor_name.toLowerCase().includes(searchTerm))
    );
  }

  displayLocations(filtered);
}

function showError(message) {
  const locationList = document.getElementById("locationList");
  locationList.innerHTML = `
    <div style="background: rgba(255,0,0,0.2); color: white; padding: 15px; border-radius: 8px; text-align: center;">
      ⚠️ ${message}
    </div>
  `;
}

function handleGetDirections(locationId, roomNumber) {
  localStorage.setItem("destination_id", locationId);
  localStorage.setItem("destination_name", roomNumber);
  showLocationPermissionPopup();
}

function showLocationPermissionPopup() {
  const overlay = document.createElement("div");
  overlay.style = `
    position: fixed; top:0; left:0; width:100%; height:100%;
    background: rgba(0,0,0,0.55); display:flex; justify-content:center; align-items:center; z-index:1000;
    backdrop-filter: blur(4px);
  `;
  const popup = document.createElement("div");
  popup.style = `
    background: rgba(255, 255, 255, 0.95); padding:24px 32px; border-radius:12px;
    box-shadow:0 8px 24px rgba(0,0,0,0.3);
    text-align:center; width:380px; color:#000;
  `;
  popup.innerHTML = `
    <div style="font-size:18px; margin-bottom:16px; font-weight:600;">📍 Use Your Location?</div>
    <div style="font-size:14px; color:#666; margin-bottom:20px;">
      This will help find the best route to your destination.<br>
      <span style="font-size:12px; color:#999;">Or skip to see all available routes.</span>
    </div>
    <div style="display:flex; justify-content:center; gap:12px; flex-direction:column;">
      <button id="allowBtn" style="background:#4CAF50;color:#fff;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;font-weight:600;font-size:14px;">
        Use My Location
      </button>
      <button id="skipBtn" style="background:rgba(0,0,0,0.25);color:#fff;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;font-weight:600;font-size:14px;">
        Skip (Show All Routes)
      </button>
      <button id="denyBtn" style="background:transparent;color:#666;border:none;padding:6px;cursor:pointer;font-size:13px;text-decoration:underline;">
        Cancel
      </button>
    </div>
  `;
  overlay.appendChild(popup);
  document.body.appendChild(overlay);

  popup.querySelector("#allowBtn").addEventListener("click", () => {
    document.body.removeChild(overlay);
    requestLocation();
  });

  popup.querySelector("#skipBtn").addEventListener("click", () => {
    document.body.removeChild(overlay);
    localStorage.removeItem("user_lat");
    localStorage.removeItem("user_lng");
    window.location.href = "routes.html";
  });

  popup.querySelector("#denyBtn").addEventListener("click", () => {
    document.body.removeChild(overlay);
  });
}

function showLocationDeniedPopup() {
  const overlay = document.createElement("div");
  overlay.style = `
    position: fixed; top:0; left:0; width:100%; height:100%;
    background: rgba(0, 0, 0, 0.55); display:flex; justify-content:center; align-items:center; z-index:1000;
    backdrop-filter: blur(4px);
  `;
  const popup = document.createElement("div");
  popup.style = `
    background: rgba(255, 255, 255, 0.95); padding:24px 32px; border-radius:12px;
    box-shadow:0 8px 24px rgba(0,0,0,0.3);
    text-align:center; width:360px; color:#000;
  `;
  popup.innerHTML = `
    <div style="font-size:48px; margin-bottom:12px;">⚠️</div>
    <div style="font-size:18px; font-weight:600; margin-bottom:12px; color:#333;">Location Access Blocked</div>
    <div style="font-size:14px; color:#666; margin-bottom:20px;">
      Location services are disabled or unavailable.<br>
      <span style="font-size:12px; color:#999;">You can still view all available routes.</span>
    </div>
    <div style="display:flex; justify-content:center; gap:12px; flex-direction:column;">
      <button id="continueBtn" style="background:#2196F3;color:#fff;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;font-weight:600;font-size:14px;">
        Continue Without Location
      </button>
      <button id="closeBtn" style="background:transparent;color:#666;border:none;padding:6px;cursor:pointer;font-size:13px;text-decoration:underline;">
        Go Back
      </button>
    </div>
  `;
  overlay.appendChild(popup);
  document.body.appendChild(overlay);

  popup.querySelector("#continueBtn").addEventListener("click", () => {
    document.body.removeChild(overlay);
    localStorage.removeItem("user_lat");
    localStorage.removeItem("user_lng");
    window.location.href = "routes.html";
  });

  popup.querySelector("#closeBtn").addEventListener("click", () => {
    document.body.removeChild(overlay);
  });
}

function requestLocation() {
  if (!navigator.geolocation) return showLocationDeniedPopup();

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      localStorage.setItem("user_lat", pos.coords.latitude);
      localStorage.setItem("user_lng", pos.coords.longitude);
      window.location.href = "routes.html";
    },
    (err) => {
      console.warn("Location error:", err.message);
      showLocationDeniedPopup();
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }
  );
}

function setupMapInteractions() {
  const mapImage = document.getElementById("mapImage");
  const zoomInBtn = document.getElementById("zoomIn");
  const zoomOutBtn = document.getElementById("zoomOut");

  if (!mapImage) return;

  let zoomLevel = 1;
  const zoomStep = 0.1;
  const maxZoom = 2;
  const minZoom = 0.5;

  if (zoomInBtn && zoomOutBtn) {
    zoomInBtn.addEventListener("click", () => {
      if (zoomLevel < maxZoom) zoomLevel += zoomStep;
      updateTransform();
    });
    zoomOutBtn.addEventListener("click", () => {
      if (zoomLevel > minZoom) zoomLevel -= zoomStep;
      updateTransform();
    });
  }

  let isPanning = false;
  let startX = 0, startY = 0;
  let currentX = 0, currentY = 0;

  mapImage.addEventListener("mousedown", (e) => {
    isPanning = true;
    startX = e.clientX - currentX;
    startY = e.clientY - currentY;
    mapImage.style.cursor = "grabbing";
  });

  window.addEventListener("mousemove", (e) => {
    if (!isPanning) return;
    currentX = e.clientX - startX;
    currentY = e.clientY - startY;
    updateTransform();
  });

  window.addEventListener("mouseup", () => {
    isPanning = false;
    mapImage.style.cursor = "grab";
  });

  function updateTransform() {
    mapImage.style.transform = `translate(${currentX}px, ${currentY}px) scale(${zoomLevel})`;
    mapImage.style.transition = "transform 0.15s ease-out";
  }

  mapImage.style.cursor = "grab";
}