document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("login-form");
  const message = document.getElementById("login-message");
  const loginBtn = form.querySelector("button[type='submit']");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    loginBtn.disabled = true;
    loginBtn.textContent = "Logging in...";
    message.textContent = "";
    message.className = "message";

    try {
      const response = await fetch("http://floodctrl.local:3000/api/client/auth/signin", {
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
        // Store client session info
        localStorage.setItem("clientUser", data.user.username);
        localStorage.setItem("clientUserId", data.user.id);

        message.className = "message success";
        message.textContent = "Login successful! Redirecting...";

        setTimeout(() => {
          window.location.href = "home.html";
        }, 1500);

      } else {
        message.className = "message error";
        message.textContent = data.message || "Invalid username or password.";
        loginBtn.disabled = false;
        loginBtn.textContent = "LOG IN";
      }

    } catch (error) {
      console.error("Login error:", error);
      message.className = "message error";
      message.textContent = "Connection error. Please try again.";
      loginBtn.disabled = false;
      loginBtn.textContent = "LOG IN";
    }
  });
});
