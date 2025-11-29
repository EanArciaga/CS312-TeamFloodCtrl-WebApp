let allLocations = [];
let allFloors = [];
let editingId = null;

document.addEventListener("DOMContentLoaded", async function() {
  const loggedInUser = localStorage.getItem("loggedInUser");
  const userId = localStorage.getItem("userId");

  if (!loggedInUser || !userId) {
    window.location.href = "adminSignin.html";
    return;
  }

  console.log("User logged in (localStorage):", loggedInUser);

  await loadFloors();
  await loadLocations();

  const searchInput = document.getElementById("searchInput");
  searchInput.addEventListener("input", applyFilters);

  const filterSelect = document.getElementById("filter");
  filterSelect.addEventListener("change", applyFilters);

  const floorFilter = document.getElementById("floorFilter");
  floorFilter.addEventListener("change", applyFilters);

  setupFormControls();
  setupMapInteractions();

  const backBtn = document.getElementById("backBtn");
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      window.location.href = 'adminHome.html';
    });
  }

  setTimeout(async () => {
    try {
      const checkResponse = await fetch("http://floodctrl.local:3000/api/admin/auth/check", {
        method: "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" }
      });

      if (!checkResponse.ok) {
        console.warn("Session check failed - status:", checkResponse.status);
        return;
      }

      const checkData = await checkResponse.json();

      if (checkData.success && checkData.user) {
        console.log("✅ Session verified:", checkData.user.username);
      } else {
        console.warn("Session invalid - no user data");
      }

    } catch (error) {
      console.error("Session check error:", error);
    }
  }, 1000);
});

// LOAD FLOORS
async function loadFloors() {
  try {
    const url = 'http://floodctrl.local:3000/api/admin/floors';

    const response = await fetch(url, {
      credentials: 'include'
    });

    if (!response.ok) {
      if (response.status === 401) {
        window.location.href = "adminSignin.html";
        throw new Error("Unauthorized");
      }
      throw new Error(`HTTP error ${response.status}`);
    }

    const result = await response.json();

    if (result.success) {
      allFloors = result.data;
      updateFloorSelect();
    } else {
      showError('Failed to load floors');
    }
  } catch (error) {
    console.error('Fetch floors error:', error);
    showError('Failed to connect to server');
  }
}

// UPDATE FLOOR SELECT DROPDOWN
function updateFloorSelect() {
  const floorSelect = document.getElementById("roomFloor");
  const floorFilter = document.getElementById("floorFilter");

  if (!floorSelect) return;
 
  // Save current value
  const currentValue = floorSelect.value;

  // Clear existing options except the first one
  floorSelect.innerHTML = '<option value="">Select floor</option>';
 
  // Add floor options
  allFloors.forEach(floor => {
    const option = document.createElement("option");
    option.value = floor.name;
    option.textContent = floor.name;
    floorSelect.appendChild(option);
  });

  // Restore current value if it still exists
  if (currentValue && allFloors.some(floor => floor.name === currentValue)) {
    floorSelect.value = currentValue;
  }

  // Populate filter dropdown (All / floor list)
  if (floorFilter) {
    floorFilter.innerHTML = '<option value="">All</option>';

    allFloors.forEach(floor => {
      const opt = document.createElement("option");
      opt.value = floor.name.toLowerCase();
      opt.textContent = floor.name;
      floorFilter.appendChild(opt);
    });
  }
}

// LOAD LOCATIONS (loads all locations from database)
async function loadLocations() {
  try {
    const url = 'http://floodctrl.local:3000/api/admin/locations';

    const response = await fetch(url, {
      credentials: 'include'
    });

    if (!response.ok) {
      if (response.status === 401) {
        window.location.href = "adminSignin.html";
        throw new Error("Unauthorized");
      }
      throw new Error(`HTTP error ${response.status}`);
    }

    const result = await response.json();

    if (result.success) {
      allLocations = result.data;
      applyFilters();
    } else {
      showError('Failed to load locations');
    }
  } catch (error) {
    console.error('Fetch error:', error);
    showError('Failed to connect to server');
  }
}

function displayLocations(locations) {
  const tbody = document.getElementById("locationList");
  tbody.innerHTML = "";

  if (locations.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="6" style="padding:12px; text-align:center; color:#222;">
        No rooms yet
      </td></tr>
    `;
    return;
  }

  locations.forEach(loc => {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${escapeHtml(loc.room_number)}</td>
      <td>${loc.latitude ?? ""}</td>
      <td>${loc.longitude ?? ""}</td>
      <td>${escapeHtml(loc.type)}</td>
      <td>${escapeHtml(loc.floor_name || loc.floor || "")}</td>
      <td>
        <button class="action-btn btn-edit" data-id="${loc.id}">Edit</button>
        <button class="action-btn btn-del" data-id="${loc.id}">Delete</button>
      </td>
    `;

    tr.querySelector(".btn-edit").addEventListener("click", () => handleEdit(loc.id));
    tr.querySelector(".btn-del").addEventListener("click", () => handleDelete(loc.id));

    tbody.appendChild(tr);
  });
}

// APPLY FILTERS (handles both dropdown type filter and search input)
function applyFilters() {
  const searchTerm = document.getElementById("searchInput").value.toLowerCase();
  const filterSelect = document.getElementById("filter");
  const floorFilter = document.getElementById("floorFilter");
  const selectedFloor = floorFilter ? floorFilter.value.toLowerCase() : "";

  const selectedType = filterSelect ? filterSelect.value : "";

  let filtered = allLocations;

  // Apply type filter from dropdown
  if (selectedType) {
    filtered = filtered.filter(location =>
      location.type && location.type.toLowerCase() === selectedType.toLowerCase()
    );
  }

    // Filter by floor
  if (selectedFloor) {
    filtered = filtered.filter(loc =>
      (loc.floor_name || loc.floor || "").toLowerCase() === selectedFloor
    );
  }

  // Apply search filter
  if (searchTerm) {
    filtered = filtered.filter(location =>
      location.room_number.toLowerCase().includes(searchTerm) ||
      (location.type && location.type.toLowerCase().includes(searchTerm)) ||
      (location.floor_name && location.floor_name.toLowerCase().includes(searchTerm))
    );
  }

  displayLocations(filtered);
}

// EDIT
function handleEdit(locationId) {
  const location = allLocations.find(loc => loc.id == locationId);
  if (location) {
    openForm(location);
  }
}

// DELETE
async function handleDelete(locationId) {
  openDeletePopup(locationId);
}

// FORM + UPDATE
function setupFormControls() {
  const openFormBtn = document.getElementById('openForm');
  const overlay = document.getElementById('overlay');
  const closeFormBtn = document.getElementById('closeForm');
  const roomForm = document.getElementById('roomForm');

  openFormBtn.addEventListener('click', () => openForm(null));
  closeFormBtn.addEventListener('click', closeForm);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeForm();
  });

  roomForm.addEventListener('submit', handleFormSubmit);

  document.getElementById("confirmDeleteBtn").addEventListener("click", async () => {
    if (!pendingDeleteId) return;

    try {
      const response = await fetch('http://floodctrl.local:3000/api/admin/locations/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: pendingDeleteId })
      });

      if (!response.ok) {
        if (response.status === 401) {
          window.location.href = "adminSignin.html";
          return;
        }
        throw new Error("HTTP error: " + response.status);
      }

      const result = await response.json();

      if (result.success) {
        showSuccess("Room deleted successfully");
        closeDeletePopup();
        loadLocations();
      } else {
        showError("Failed to delete room: " + result.error);
      }

    } catch (err) {
      console.error(err);
      showError("Failed to delete room");
    }
  });

}

// Open form for add or edit
function openForm(location) {
  const overlay = document.getElementById('overlay');
  const roomNumber = document.getElementById('roomNumber');
  const roomFunction = document.getElementById('roomFunction');
  const roomCoords = document.getElementById('roomCoords');
  const roomFloor = document.getElementById('roomFloor');

  overlay.classList.add('active');
  overlay.setAttribute('aria-hidden', 'false');

  if (location) {
    editingId = location.id;
    roomNumber.value = location.room_number || '';
    roomFunction.value = location.type || '';
    roomCoords.value = (location.latitude && location.longitude)
      ? `${location.latitude}, ${location.longitude}`
      : '';
    roomFloor.value = location.floor_name || location.floor || "";
  } else {
    editingId = null;
    document.getElementById('roomForm').reset();
  }
}

function closeForm() {
  const overlay = document.getElementById('overlay');
  overlay.classList.remove('active');
  overlay.setAttribute('aria-hidden', 'true');
  editingId = null;
  document.getElementById('roomForm').reset();
}

let pendingDeleteId = null;

function openDeletePopup(id) {
  pendingDeleteId = id;
  const overlay = document.getElementById("deleteOverlay");
  overlay.classList.add("active");
  overlay.setAttribute("aria-hidden", "false");
}

function closeDeletePopup() {
  pendingDeleteId = null;
  const overlay = document.getElementById("deleteOverlay");
  overlay.classList.remove("active");
  overlay.setAttribute("aria-hidden", "true");
}

// Handle form submission
async function handleFormSubmit(e) {
  e.preventDefault();

  const roomNumber = document.getElementById('roomNumber').value.trim();
  const roomFunction = document.getElementById('roomFunction').value;
  const roomCoords = document.getElementById('roomCoords').value.trim();
  const roomFloor = document.getElementById('roomFloor').value.trim();

  if (!roomNumber) {
    alert('Room number is required.');
    return;
  }
  if (!roomFunction) {
    alert('Function is required.');
    return;
  }
  if (!roomFloor) {
    alert('Floor is required.');
    return;
  }

  const coords = parseCoords(roomCoords);

  const data = {
    room_number: roomNumber,
    type: roomFunction,
    latitude: coords ? coords.lat : null,
    longitude: coords ? coords.lng : null,
    floor: roomFloor
  };

  if (editingId) {
    data.id = editingId;
  }

  try {
    const url = editingId
      ? 'http://floodctrl.local:3000/api/admin/locations/update'
      : 'http://floodctrl.local:3000/api/admin/locations/add';

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      if (response.status === 401) {
        window.location.href = "adminSignin.html";
        throw new Error("Unauthorized");
      }
      throw new Error(`HTTP error ${response.status}`);
    }

    const result = await response.json();

    if (result.success) {
      showSuccess(editingId ? 'Room updated successfully' : 'Room added successfully');
      closeForm();
      await loadFloors();
      await loadLocations();
    } else {
      showError('Failed to save room: ' + (result.error || result.message));
    }
  } catch (error) {
    console.error('Save error:', error);
    showError('Failed to save room');
  }
}

// HELPERS
function parseCoords(text) {
  if (!text) return null;
  const parts = text.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length !== 2) return null;
  const lat = Number(parts[0]), lng = Number(parts[1]);
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  return null;
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function showError(message) {
  const locationList = document.getElementById("locationList");
  const errorDiv = document.createElement('div');
  errorDiv.style = 'background: rgba(255,0,0,0.2); color: #fff; padding: 15px; border-radius: 8px; text-align: center; margin: 10px;';
  errorDiv.textContent = '⚠️ ' + message;
  locationList.prepend(errorDiv);
  setTimeout(() => errorDiv.remove(), 3000);
}

function showSuccess(message) {
  const locationList = document.getElementById("locationList");
  const successDiv = document.createElement('div');
  successDiv.style = 'background: rgba(0,255,0,0.2); color: #fff; padding: 15px; border-radius: 8px; text-align: center; margin: 10px;';
  successDiv.textContent = '✓ ' + message;
  locationList.prepend(successDiv);
  setTimeout(() => successDiv.remove(), 3000);
}

// MAP INTERACTION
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

document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeletePopup);
document.getElementById("deleteOverlay").addEventListener("click", (e) => {
  if (e.target.id === "deleteOverlay") closeDeletePopup();
});