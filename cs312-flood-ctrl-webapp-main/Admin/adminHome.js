document.addEventListener("DOMContentLoaded", async () => {

  // Helpers
  function addLog(text) {
    const logs = JSON.parse(localStorage.getItem("userLogs") || "[]");
    logs.unshift({
      text,
      time: new Date().toLocaleString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      })
    });
    localStorage.setItem("userLogs", JSON.stringify(logs));
  }

  // Check local session
  const loggedInUser = localStorage.getItem("loggedInUser");
  const userId = localStorage.getItem("userId");

  if (!loggedInUser || !userId) {
    window.location.href = "adminSignin.html";
    return;
  }

  console.log("User logged in (localStorage):", loggedInUser);

  const signOutBtn = document.querySelector(".signout");
  const mapButton = document.getElementById("mapBtn");
  const floorsButton = document.getElementById("floorsBtn");
  const usersButton = document.getElementById("usersBtn");
  const popup = document.getElementById("confirmPopup");
  const yesBtn = document.getElementById("confirmYes");
  const noBtn = document.getElementById("confirmNo");

  // SIGN OUT CONFIRMATION
  if (signOutBtn) {
    signOutBtn.addEventListener("click", () => {
      popup.style.display = "flex";
    });
  }
    noBtn.addEventListener("click", () => {
    popup.style.display = "none";
  });
    yesBtn.addEventListener("click", async () => {
    try {
      addLog(`${loggedInUser} logged out`);

      await fetch("http://floodctrl.local:3000/api/admin/auth/signout", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" }
      });

    } catch (err) {
      console.error("Logout error:", err);
    }

    localStorage.removeItem("userLogs");
    localStorage.removeItem("loggedInUser");
    localStorage.removeItem("userId");
    localStorage.removeItem("userRole");

    window.location.href = "adminSignin.html";
  });

  // Navigation buttons
  if (mapButton) mapButton.addEventListener("click", () => window.location.href = "adminMap.html");
  if (floorsButton) floorsButton.addEventListener("click", () => window.location.href = "adminFloors.html");
  if (usersButton) usersButton.addEventListener("click", () => window.location.href = "adminUsers.html");

  // Background session verification
  setTimeout(async () => {
    try {
      const response = await fetch("http://floodctrl.local:3000/api/admin/auth/check", {
        method: "GET",
        credentials: "include",
        headers: { "Content-Type": "application/json" }
      });

      if (response.ok) {
        const data = await response.json();

        if (!data.success || !data.user) {
          console.error("Session invalid, redirecting to login");
          localStorage.clear();
          window.location.href = "adminSignin.html";
        }
      }

    } catch (error) {
      console.error("Session check error:", error);
    }
  }, 1000);
});