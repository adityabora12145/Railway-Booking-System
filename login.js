document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();

  const res = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  const data = await res.json();
  alert(data.message);

  if (data.success) {
    // ✅ Store username and hidden user_id
    localStorage.setItem("username", username);
    localStorage.setItem("user_id", data.user_id); // hidden internal ID

    // Redirect to homepage
    window.location.href = "index.html";
  }
});
