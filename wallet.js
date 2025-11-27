// ============================
// 🟢 LOAD WALLET BALANCE
// ============================
async function loadWallet() {
  const username = localStorage.getItem("username");
  const balanceElement = document.getElementById("walletBalance");

  if (!username) {
    alert("Please login again.");
    window.location.href = "login.html";
    return;
  }

  const res = await fetch(`/api/wallet?username=${username}`);
  const data = await res.json();

  balanceElement.textContent = data.balance;
}

// Call wallet on page load
window.addEventListener("DOMContentLoaded", () => {
  loadWallet();
  loadRefundHistory(); // if you added refund history code
});

// =======================================
// 💰 LOAD REFUND HISTORY (TABLE FORMAT)
// =======================================
async function loadRefundHistory() {
  const username = localStorage.getItem("username");
  const user_id = localStorage.getItem("user_id");

  const tableBody = document.querySelector("#refundTable tbody");
  const refundList = document.getElementById("refundList");

  tableBody.innerHTML = "";
  refundList.innerHTML = "";

  const res = await fetch(`/api/refunds?username=${username}&user_id=${user_id}`);
  const refunds = await res.json();

  if (refunds.length === 0) {
    refundList.innerHTML = "<li>No refund history found.</li>";
    return;
  }

  // Sort: latest first
  refunds.sort((a, b) => new Date(b.date) - new Date(a.date));

  refunds.forEach((r) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${r.date}</td>
      <td>₹${r.refunded}</td>
      <td>${r.train_no}</td>
      <td>${r.seat_no}</td>
      <td><span class="status-badge cancelled">Refunded</span></td>
    `;

    tableBody.appendChild(row);
  });
}

// Load wallet balance + refund history on page start
window.addEventListener("DOMContentLoaded", () => {
  loadRefundHistory();
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  if (confirm("Are you sure you want to logout?")){
  localStorage.removeItem("username");
  localStorage.removeItem("user_id");
  window.location.href = "login.html";
  }
});