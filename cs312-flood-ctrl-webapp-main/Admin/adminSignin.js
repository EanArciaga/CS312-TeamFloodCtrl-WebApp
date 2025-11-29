document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("login-form");
  const message = document.getElementById("login-message");
  const loginBtn = form.querySelector("button[type='submit']");

  // Log Helper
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

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    loginBtn.disabled = true;
    loginBtn.textContent = "Logging in...";
    message.textContent = "";

    try {
      const response = await fetch("http://floodctrl.local:3000/api/admin/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (data.success) {
        localStorage.setItem("loggedInUser", data.user.username);
        localStorage.setItem("userId", data.user.id);
        localStorage.setItem("userRole", data.user.role);

        addLog(`${data.user.username} logged in`);

        message.style.color = "green";
        message.textContent = "Login successful! Redirecting...";

        setTimeout(() => {
          window.location.href = "adminHome.html";
        }, 1500);

      } else {
        message.style.color = "red";
        message.textContent = data.message || "Invalid username or password.";
        loginBtn.disabled = false;
        loginBtn.textContent = "LOG IN";
      }

    } catch (error) {
      console.error("Login error:", error);
      message.style.color = "red";
      message.textContent = "Connection error. Please try again.";
      loginBtn.disabled = false;
      loginBtn.textContent = "LOG IN";
    }
  });
});
