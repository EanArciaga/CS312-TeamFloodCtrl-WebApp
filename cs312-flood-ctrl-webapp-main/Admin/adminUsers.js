document.addEventListener("DOMContentLoaded", async () => {
  // Quick Auth Check
  const loggedInUser = localStorage.getItem("loggedInUser");
  const userId = localStorage.getItem("userId");

  if (!loggedInUser || !userId) {
    window.location.href = "adminSignin.html";
    return;
  }

  // Log Helpers
  const LOG_KEY = "userLogs";

  const readLogs = () => {
    try {
      return JSON.parse(localStorage.getItem(LOG_KEY)) || [];
    } catch {
      return [];
    }
  };

  const writeLogs = (logs) => {
    localStorage.setItem(LOG_KEY, JSON.stringify(logs));
    renderLogs();
  };

  const addLog = (action, details = "") => {
    if (!action) return;
    const logs = readLogs();
    const time = new Date();

    logs.unshift({
      timestamp: time.toISOString(),
      displayTime: time.toLocaleString(),
      admin: loggedInUser || "(unknown)",
      action,
      details
    });

    writeLogs(logs);
  };

  const clearLogs = () => {
    localStorage.removeItem(LOG_KEY);
    renderLogs();
  };

  window.clearLogs = clearLogs;

  // Render Logs
  function renderLogs() {
    const container = document.getElementById("logsContainer");
    if (!container) return;

    const logs = readLogs();
    container.innerHTML = "";

    if (logs.length === 0) {
      container.innerHTML = `<p style="opacity:0.8;font-style:italic;">No activity yet.</p>`;
      return;
    }

    logs.forEach((log) => {
      container.innerHTML += `
        <p>
          <span class="timestamp">${log.displayTime}</span>
          ${log.admin ? escapeHtml(log.admin) : ""}
          ${log.action ? escapeHtml(log.action) : ""}
          ${log.details ? ": " + escapeHtml(log.details) : ""}
        </p>
      `;
    });
  }

  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  // Toast
  const showToast = (msg) => {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2500);
  };

  // DOM
  const userList = document.querySelector(".user-list");
  const userOverlay = document.getElementById("userOverlay");
  const addUserForm = document.getElementById("addUserForm");
  const openAddBtn = document.querySelector(".add-user");
  const closeUserPopup = document.getElementById("closeUserPopup");

  const deleteOverlay = document.getElementById("deleteOverlay");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
  const clearLogsBtn = document.getElementById("clearLogsBtn");

  // Popup Controls
  if (openAddBtn) openAddBtn.addEventListener("click", () => userOverlay.classList.add("active"));
  if (closeUserPopup) closeUserPopup.addEventListener("click", () => userOverlay.classList.remove("active"));
  if (cancelDeleteBtn) cancelDeleteBtn.addEventListener("click", () => deleteOverlay.classList.remove("active"));

  // Clear Logs Button
  if (clearLogsBtn) {
    clearLogsBtn.addEventListener("click", () => {
      if (confirm("Are you sure you want to clear all system activity logs?")) {
        clearLogs();
        showToast("All logs cleared successfully");
        addLog("cleared all system activity logs");
      }
    });
  }

  let deleteUserId = null;
  let deleteUsername = null;

  function openDeletePopup(id, username) {
    deleteUserId = id;
    deleteUsername = username;
    deleteOverlay.classList.add("active");
  }

  // Load Users
  async function loadUsers() {
    try {
      const res = await fetch("http://floodctrl.local:3000/api/admin/users", {
        credentials: "include"
      });

      if (!res.ok) {
        if (res.status === 401) {
          localStorage.clear();
          window.location.href = "adminSignin.html";
          return;
        }
        throw new Error();
      }

      const data = await res.json();
      userList.innerHTML = "";

      if (data.users.length === 0) {
        userList.innerHTML = `<div style="padding:20px;text-align:center;color:#ccc;">No users found</div>`;
        return;
      }

      data.users.forEach((u) => createUserCard(u));
    } catch {
      userList.innerHTML =
        '<div style="padding:20px;text-align:center;color:red;">Error loading users</div>';
    }
  }

  // Create User Card
  function createUserCard(user) {
    const card = document.createElement("div");
    card.className = "user-card";
    card.dataset.username = user.username;

    card.innerHTML = `
      <p><strong>Username:</strong> <span class="username">${escapeHtml(user.username)}</span></p>
      <p><strong>Role:</strong> <span class="role">${escapeHtml(user.role)}</span></p>
      <button class="reset">Reset Password</button>
      <div class="actions">
        <button class="save">Edit</button>
        <button class="delete">Delete</button>
      </div>
    `;

    // Edit username
    const editBtn = card.querySelector(".save");
    editBtn.addEventListener("click", async () => {
      let isEditing = editBtn.textContent === "Save";
      const usernameField = card.querySelector(".username");

      if (!isEditing) {
        const input = document.createElement("input");
        input.type = "text";
        input.value = usernameField.textContent;
        input.className = "edit-username";
        usernameField.replaceWith(input);
        editBtn.textContent = "Save";
        return;
      }

      // save edits
      const newValue = card.querySelector(".edit-username").value.trim();
      if (!newValue) return showToast("Username cannot be empty.");

      const res = await fetch("http://floodctrl.local:3000/api/admin/users", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", id: user.id, username: newValue })
      });

      const data = await res.json();
      if (data.success) {
        addLog("edited user", `${user.username} → ${newValue}`);
        loadUsers();
        showToast("User updated");
      }
    });

    // Reset password
    card.querySelector(".reset").addEventListener("click", async () => {
      if (!confirm("Reset this user's password to default?")) return;

      const res = await fetch("http://floodctrl.local:3000/api/admin/users", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset", id: user.id })
      });

      const data = await res.json();
      if (data.success) {
        addLog("reset password for", user.username);
        showToast("Password reset");
      }
    });

    // Delete user
    card.querySelector(".delete").addEventListener("click", () =>
      openDeletePopup(user.id, user.username)
    );

    userList.appendChild(card);
  }

  // Confirm Delete
  confirmDeleteBtn.addEventListener("click", async () => {
    const res = await fetch("http://floodctrl.local:3000/api/admin/users", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id: deleteUserId })
    });

    const data = await res.json();
    if (data.success) {
      addLog("deleted user", deleteUsername);
      showToast("User deleted");
      loadUsers();
    }

    deleteOverlay.classList.remove("active");
  });

  // Add User
  addUserForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = document.getElementById("newUsername").value.trim();
    const password = document.getElementById("newPassword").value.trim();
    const role = document.getElementById("newRole").value;

    if (!username || !password) return showToast("All fields required");

    const res = await fetch("http://floodctrl.local:3000/api/admin/users", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", username, password, role })
    });

    const data = await res.json();
    if (data.success) {
      addLog("added user", username);
      userOverlay.classList.remove("active");
      addUserForm.reset();
      loadUsers();
      showToast("User added");
    }
  });

  // Search
  document.getElementById("searchInput").addEventListener("input", function () {
    const query = this.value.toLowerCase();
    document.querySelectorAll(".user-card").forEach((card) => {
      const name = card.dataset.username.toLowerCase();
      card.style.display = name.includes(query) ? "block" : "none";
    });
  });

  // Add Login Log Automatically
  addLog("logged in");

  // Initial Load
  await loadUsers();
  renderLogs();

  // Logout Hook from Home Page
  window.handleLogout = () => {
    addLog("logged out");
    localStorage.clear();
    window.location.href = "adminSignin.html";
  };
});

// Handle Back Button
function goBack() {
  window.location.href = "adminHome.html";
}