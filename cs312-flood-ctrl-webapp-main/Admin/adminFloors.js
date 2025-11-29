let allFloors = [];
let editingId = null;
let selectedFloorId = null;
let currentZoomLevel = 1;

document.addEventListener("DOMContentLoaded", async function() {
  const loggedInUser = localStorage.getItem("loggedInUser");
  const userId = localStorage.getItem("userId");

  if (!loggedInUser || !userId) {
    window.location.href = "adminSignin.html";
    return;
  }

  console.log("User logged in (localStorage):", loggedInUser);

  await loadFloors();

  const searchInput = document.getElementById("searchInput");
  searchInput.addEventListener("input", applyFilters);

  setupFormControls();
  setupImageInteractions();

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
      displayFloors(allFloors);

      if (allFloors.length > 0 && !selectedFloorId) {
        selectFloor(allFloors[0].id);
      }
    } else {
      showError('Failed to load floors');
    }
  } catch (error) {
    console.error('Fetch floors error:', error);
    showError('Failed to connect to server: ' + error.message);
  }
}

function displayFloors(floors) {
  const tbody = document.getElementById("floorsList");
  tbody.innerHTML = "";

  if (floors.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="3" style="padding:12px; text-align:center; color:#fff;">
        No floors yet
      </td></tr>
    `;
    return;
  }

  floors.forEach(floor => {
    const tr = document.createElement("tr");
    if (floor.id === selectedFloorId) {
      tr.classList.add('selected');
    }

    tr.innerHTML = `
      <td>${floor.id}</td>
      <td>${escapeHtml(floor.name)}</td>
      <td class="center">
        <button class="action-btn btn-edit" data-id="${floor.id}">Edit</button>
        <button class="action-btn btn-del" data-id="${floor.id}">Delete</button>
      </td>
    `;

    tr.addEventListener('click', (e) => {
      if (!e.target.classList.contains('action-btn')) {
        selectFloor(floor.id);
      }
    });

    tr.querySelector(".btn-edit").addEventListener("click", (e) => {
      e.stopPropagation();
      handleEdit(floor.id);
    });

    tr.querySelector(".btn-del").addEventListener("click", (e) => {
      e.stopPropagation();
      handleDelete(floor.id);
    });

    tbody.appendChild(tr);
  });
}

function selectFloor(floorId) {
  selectedFloorId = floorId;
  const floor = allFloors.find(f => f.id == floorId);

  if (floor) {
    document.querySelectorAll('#floorsList tr').forEach(tr => {
      tr.classList.remove('selected');
    });
    document.querySelector(`#floorsList tr button[data-id="${floorId}"]`)?.closest('tr')?.classList.add('selected');

    displayFloorImage(floor);
  }
}

function displayFloorImage(floor) {
  const container = document.getElementById("floorImagesContainer");

  const imageMap = {
    '3rd Floor': '../res/images/3rd floor.drawio.png',
    '4th Floor': '../res/images/3rd floor.drawio.png',
    '5th Floor': '../res/images/3rd floor.drawio.png',
    '6th Floor': '../res/images/3rd floor.drawio.png'
  };

  const imageUrl = imageMap[floor.name] || '../res/images/default-floor.png';

  container.innerHTML = `
    <div class="floor-info">
      <h3>${escapeHtml(floor.name)}</h3>
      <p>Floor ID: ${floor.id}</p>
    </div>
    <img src="${imageUrl}" alt="${escapeHtml(floor.name)} Map" class="floor-image" id="floorImage">
  `;

  currentZoomLevel = 1;
  currentX = 0;
  currentY = 0;
  updateImageTransform();

  setTimeout(setupImageInteractions, 100);
}

// APPLY FILTERS
function applyFilters() {
  const searchTerm = document.getElementById("searchInput").value.toLowerCase();

  let filtered = allFloors;

  // Apply search filter
  if (searchTerm) {
    filtered = allFloors.filter(floor =>
      floor.name.toLowerCase().includes(searchTerm) ||
      floor.id.toString().includes(searchTerm)
    );
  }

  displayFloors(filtered);
}

// EDIT
function handleEdit(floorId) {
  const floor = allFloors.find(f => f.id == floorId);
  if (floor) {
    openForm(floor);
  }
}

// DELETE
function handleDelete(floorId) {
  openDeletePopup(floorId);
}

// FORM + UPDATE
function setupFormControls() {
  const openFormBtn = document.getElementById('openForm');
  const overlay = document.getElementById('overlay');
  const closeFormBtn = document.getElementById('closeForm');
  const floorForm = document.getElementById('floorForm');

  openFormBtn.addEventListener('click', () => openForm(null));
  closeFormBtn.addEventListener('click', closeForm);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeForm();
  });

  floorForm.addEventListener('submit', handleFormSubmit);

  document.getElementById("confirmDeleteBtn").addEventListener("click", async () => {
    if (!pendingDeleteId) return;

    try {
      const response = await fetch('http://floodctrl.local:3000/api/admin/floors/delete', {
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
        showSuccess("Floor deleted successfully");
        closeDeletePopup();
        await loadFloors();
      } else {
        showError("Failed to delete floor: " + result.error);
      }

    } catch (err) {
      console.error(err);
      showError("Failed to delete floor");
    }
  });
}

// Open form for add or edit
function openForm(floor) {
  const overlay = document.getElementById('overlay');
  const floorName = document.getElementById('floorName');
  const popupTitle = document.getElementById('popupTitle');

  overlay.classList.add('active');
  overlay.setAttribute('aria-hidden', 'false');

  if (floor) {
    editingId = floor.id;
    popupTitle.textContent = 'Edit Floor';
    floorName.value = floor.name || '';
  } else {
    editingId = null;
    popupTitle.textContent = 'Add Floor';
    document.getElementById('floorForm').reset();
  }
}

function closeForm() {
  const overlay = document.getElementById('overlay');
  overlay.classList.remove('active');
  overlay.setAttribute('aria-hidden', 'true');
  editingId = null;
  document.getElementById('floorForm').reset();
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

  const floorName = document.getElementById('floorName').value.trim();

  if (!floorName) {
    alert('Floor name is required.');
    return;
  }

  const data = {
    name: floorName,
  };

  if (editingId) {
    data.id = editingId;
  }

  try {
    const url = editingId
      ? 'http://floodctrl.local:3000/api/admin/floors/update'
      : 'http://floodctrl.local:3000/api/admin/floors/add';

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
      showSuccess(editingId ? 'Floor updated successfully' : 'Floor added successfully');
      closeForm();
      await loadFloors();
    } else {
      showError('Failed to save floor: ' + (result.error || result.message));
    }
  } catch (error) {
    console.error('Save error:', error);
    showError('Failed to save floor: ' + error.message);
  }
}

// IMAGE INTERACTION (Zoom and Pan)
let currentX = 0, currentY = 0;
let isPanning = false;
let startX = 0, startY = 0;

function setupImageInteractions() {
  const zoomInBtn = document.getElementById("zoomIn");
  const zoomOutBtn = document.getElementById("zoomOut");

  if (zoomInBtn && zoomOutBtn) {
    zoomInBtn.addEventListener("click", () => {
      if (currentZoomLevel < 3) currentZoomLevel += 0.1;
      updateImageTransform();
    });

    zoomOutBtn.addEventListener("click", () => {
      if (currentZoomLevel > 0.5) currentZoomLevel -= 0.1;
      updateImageTransform();
    });
  }

  // Setup panning for current image
  const floorImage = document.getElementById("floorImage");
  if (floorImage) {
    floorImage.addEventListener("mousedown", (e) => {
      isPanning = true;
      startX = e.clientX - currentX;
      startY = e.clientY - currentY;
      floorImage.style.cursor = "grabbing";
    });

    floorImage.addEventListener("mousemove", (e) => {
      if (!isPanning) return;
      currentX = e.clientX - startX;
      currentY = e.clientY - startY;
      updateImageTransform();
    });

    floorImage.addEventListener("mouseup", () => {
      isPanning = false;
      floorImage.style.cursor = "grab";
    });

    floorImage.addEventListener("mouseleave", () => {
      isPanning = false;
      floorImage.style.cursor = "grab";
    });

    floorImage.style.cursor = "grab";
  }
}

function updateImageTransform() {
  const floorImage = document.getElementById("floorImage");
  if (floorImage) {
    floorImage.style.transform = `translate(${currentX}px, ${currentY}px) scale(${currentZoomLevel})`;
    floorImage.style.transition = "transform 0.15s ease-out";
  }
}

// HELPERS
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
  const floorsList = document.getElementById("floorsList");
  const errorDiv = document.createElement('div');
  errorDiv.style = 'background: rgba(255,0,0,0.2); color: #fff; padding: 15px; border-radius: 8px; text-align: center; margin: 10px;';
  errorDiv.textContent = '⚠️ ' + message;
  floorsList.prepend(errorDiv);
  setTimeout(() => errorDiv.remove(), 3000);
}

function showSuccess(message) {
  const floorsList = document.getElementById("floorsList");
  const successDiv = document.createElement('div');
  successDiv.style = 'background: rgba(0,255,0,0.2); color: #fff; padding: 15px; border-radius: 8px; text-align: center; margin: 10px;';
  successDiv.textContent = '✓ ' + message;
  floorsList.prepend(successDiv);
  setTimeout(() => successDiv.remove(), 3000);
}

// Delete overlay event listeners
document.getElementById("cancelDeleteBtn").addEventListener("click", closeDeletePopup);
document.getElementById("deleteOverlay").addEventListener("click", (e) => {
  if (e.target.id === "deleteOverlay") closeDeletePopup();
});