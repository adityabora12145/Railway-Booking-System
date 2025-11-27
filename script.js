// ===============================
// 🚆 METRO / TRAIN BOOKING SCRIPT
// ===============================

if (!localStorage.getItem("username")) {
  window.location.href = "login.html";
}

// ============================
// 🚉 LIST OF METRO / TRAIN STATIONS
// ============================
const stationNames = [
  "Delhi",
  "Mumbai",
  "Kolkata",
  "Chennai",
  "Lucknow",
  "Jaipur",
  "Noida",
  "Pune",
  "Hyderabad",
  "Bengaluru",
  "Guwahati",
  "Bhopal",
  "Kanpur",
  "Ahmedabad",
  "Patna",
];

// =========================
// 🟩 SEARCH TRAINS SECTION
// =========================
document
  .querySelector(".booking-form")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const from = document.getElementById("from").value.trim();
    const to = document.getElementById("to").value.trim();

    const res = await fetch("http://localhost:3000/api/trains");
    const trains = await res.json();

    const filtered = trains.filter(
      (t) =>
        t.source.toLowerCase() === from.toLowerCase() &&
        t.destination.toLowerCase() === to.toLowerCase()
    );

    const trainList = document.getElementById("train-list");
    trainList.innerHTML = "";
    document.getElementById("train-results").style.display = "block";

    if (filtered.length === 0) {
      trainList.innerHTML = `<p>No trains found for this route.</p>`;
      return;
    }

    filtered.forEach((train) => {
      const card = document.createElement("div");
      card.classList.add("train-card");
      card.innerHTML = `
      <div class="train-info">
        <h3>${train.train_name} (${train.train_no})</h3>
        <p>${train.source} ➜ ${train.destination}</p>
        <p>🕓 ${train.departure} - ${train.arrival}</p>
        <p>💺 Sleeper ${train.classes.Sleeper.available} | AC ${train.classes.AC.available} | General ${train.classes.General.available}</p>
        <p>💺 Sleeper ₹${train.classes.Sleeper.fare} | AC ₹${train.classes.AC.fare} | General ₹${train.classes.General.fare}</p>
      </div>
      <button class="book-btn" data-train="${train.train_no}">Book Now</button>
    `;
      trainList.appendChild(card);
    });
  });

// =========================
// 🧭 FIND OPTIMAL ROUTE
// =========================
async function findOptimalRoute() {
  const from = document.getElementById("from").value.trim();
  const to = document.getElementById("to").value.trim();
  const mode =
    document.querySelector('input[name="mode"]:checked')?.value || "cost";

  const res = await fetch(
    `http://localhost:3000/api/optimal?from=${from}&to=${to}&mode=${mode}`
  );
  const data = await res.json();

  const resultBox = document.getElementById("optimal-result");
  if (!data.path || data.path.length === 0) {
    resultBox.innerHTML = `<p>No route found between ${from} and ${to}.</p>`;
    return;
  }

  const train = data.path[0];
  resultBox.innerHTML = `
    <h3>🚆 Optimal Route (${
      mode === "cost" ? "Cost-Effective" : "Time-Effective"
    })</h3>
    <p><strong>Train:</strong> ${train.train_name}</p>
    <p><strong>Train No:</strong> ${train.train_no}</p>
    <p><strong>From:</strong> ${from} → <strong>To:</strong> ${
    train.destination
  }</p>
    <p><strong>Total ${mode === "cost" ? "Cost" : "Time"}:</strong> ${
    data.totalWeight
  } ${mode === "cost" ? "₹" : "minutes"}</p>
  `;
}

// =========================
// 📅 DATE SETUP
// =========================
const today = new Date();
const yyyy = today.getFullYear();
const mm = String(today.getMonth() + 1).padStart(2, "0");
const dd = String(today.getDate()).padStart(2, "0");
document.getElementById("date").min = `${yyyy}-${mm}-${dd}`;

let selectedTrainNo = null;

// =========================
// 🎟️ BOOKING SECTION
// =========================
document.addEventListener("click", (e) => {
  if (e.target.classList.contains("book-btn")) {
    selectedTrainNo = e.target.getAttribute("data-train");
    document.getElementById("bookingModal").style.display = "flex";
    document.body.style.overflow = "hidden";
    generatePassengerFields();
  }
});

function closeBookingForm() {
  document.getElementById("bookingModal").style.display = "none";
  document.body.style.overflow = "auto";
}

document
  .getElementById("ticketCount")
  .addEventListener("input", generatePassengerFields);

function generatePassengerFields() {
  const count = parseInt(document.getElementById("ticketCount").value);
  const container = document.getElementById("passengerDetails");
  container.innerHTML = "";

  for (let i = 1; i <= count; i++) {
    const div = document.createElement("div");
    div.classList.add("passenger-card");
    div.innerHTML = `
      <h4>Passenger ${i}</h4>
      <label>Name:</label>
      <input type="text" name="name${i}" required>
      <label>Age:</label>
      <input type="number" name="age${i}" min="1" max="100" required>
      <label>Gender:</label>
      <select name="gender${i}" required>
        <option value="">Select</option>
        <option value="Male">Male</option>
        <option value="Female">Female</option>
        <option value="Other">Other</option>
      </select>
    `;
    container.appendChild(div);
  }
}

document
  .getElementById("confirmBookingBtn")
  .addEventListener("click", async () => {
    const count = parseInt(document.getElementById("ticketCount").value);
    const coach = document.getElementById("coachType").value;
    if (!coach) {
      alert("Please select a coach type.");
      return;
    }

    const passengers = [];
    for (let i = 1; i <= count; i++) {
      passengers.push({
        name: document.querySelector(`[name=name${i}]`).value,
        age: document.querySelector(`[name=age${i}]`).value,
        gender: document.querySelector(`[name=gender${i}]`).value,
      });
    }

    // ✅ Include user_id for hidden tracking
    const res = await fetch("http://localhost:3000/api/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        passengers,
        train_no: selectedTrainNo,
        coach,
        username: localStorage.getItem("username"),
        user_id: localStorage.getItem("user_id"), // ✅ Added hidden ID
      }),
    });

    const data = await res.json();
    if (data.tickets) {
      const summaryContainer =
        document.getElementById("bookingSummary") ||
        document.createElement("div");
      summaryContainer.id = "bookingSummary";
      summaryContainer.innerHTML = "<h3>🎟️ Booking Summary</h3>";

      data.tickets.forEach((t) => {
        summaryContainer.innerHTML += `
        <p><strong>Name:</strong> ${t.name} 
        <strong>Status:</strong> 
        <span class="status-badge ${t.status.toLowerCase()}">${t.status}</span>

        ${
          t.status === "RAC"
            ? "<em>(On Waiting — will auto-confirm if seat frees up)</em>"
            : ""
        }
        </p>`;
      });

      document.body.appendChild(summaryContainer);
    }

    alert(data.message);
    closeBookingForm();
  });

// =========================
// 🟦 MY BOOKINGS SECTION
// =========================
document.addEventListener("DOMContentLoaded", () => {
  const myBookingsLink = document.getElementById("myBookingsLink");
  const bookingsContainer = document.getElementById("bookingsContainer");
  const bookingsSection = document.getElementById("myBookingsSection");

  if (myBookingsLink) {
    myBookingsLink.addEventListener("click", async (e) => {
      e.preventDefault();
      const username = localStorage.getItem("username");
      const res = await fetch(`/api/mybookings?username=${username}`);

      const data = await res.json();

      bookingsContainer.innerHTML = "";

      if (data.length === 0) {
        bookingsContainer.innerHTML = "<p>No bookings found.</p>";
      } else {
        data.forEach((b) => {
          const card = document.createElement("div");
          card.classList.add("booking-card");
          card.innerHTML = `
            <p><strong>Name:</strong> ${b["Name"]}</p>
            <p><strong>Age:</strong> ${b["Age"]}</p>
            <p><strong>Gender:</strong> ${b["Gender"]}</p>
            <p><strong>Train No:</strong> ${b["Train No"]}</p>
            <p><strong>Coach:</strong> ${b["Coach"]}</p>
            <p><strong>Status:</strong>
             <span class="status-badge ${b["Status"].toLowerCase()}">
             ${b["Status"] || "Unknown"}
             </span>
            </p>

            <p><strong>Seat No:</strong> ${b["Seat No"] || "N/A"}</p>
            <p><strong>PNR:</strong> ${b["PNR"] || "N/A"}</p>
            <p>Booked on: ${b["Booked On"] || b.booked_on || "N/A"}</p>
            <button class="cancel-btn"
              data-train="${b["Train No"]}" 
              data-coach="${b["Coach"]}"
              data-seat="${b["Seat No"]}">
              Cancel
            </button>`;
          bookingsContainer.appendChild(card);
        });
      }

      bookingsSection.style.display = "block";
      bookingsSection.scrollIntoView({ behavior: "smooth" });
    });
  }

  // 🟥 Handle Cancel Button
  document.addEventListener("click", async (e) => {
    if (e.target.classList.contains("cancel-btn")) {
      const train_no = e.target.getAttribute("data-train");
      const coach = e.target.getAttribute("data-coach");
      const seat_no = e.target.getAttribute("data-seat");

      if (confirm(`Cancel booking for Seat No ${seat_no}?`)) {
        const res = await fetch("http://localhost:3000/api/cancel", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: localStorage.getItem("username"),
            user_id: localStorage.getItem("user_id"), // ✅ Added hidden ID
            train_no,
            coach,
            seat_no,
          }),
        });

        const result = await res.json();
        alert(result.message);
        if (typeof loadWallet === "function") loadWallet();
        location.reload();
      }
    }
  });
});

// =========================
// 🔎 CHECK PNR STATUS
// =========================
async function checkPNR() {
  const pnr = document.getElementById("pnrInput").value.trim();

  if (!pnr) {
    alert("Please enter a PNR number.");
    return;
  }

  const res = await fetch(`/api/pnr-status?pnr=${pnr}`);
  const data = await res.json();

  const resultBox = document.getElementById("pnrResult");

  if (!data.success) {
    resultBox.innerHTML = `<p style="color:red; font-weight:bold;">${data.message}</p>`;
    return;
  }

  const t = data.data;

  resultBox.innerHTML = `
    <div class="pnr-card">
      <h3>PNR: ${t.pnr}</h3>
      <p><strong>Name:</strong> ${t.name}</p>
      <p><strong>Train No:</strong> ${t.train_no}</p>
      <p><strong>Coach:</strong> ${t.coach}</p>
      <p><strong>Seat No:</strong> ${t.seat_no || "Not Assigned"}</p>
     <p><strong>Status:</strong> 
       <span class="status-badge ${t.status.toLowerCase()}">${t.status}</span>
     </p>

      <p><strong>Booked On:</strong> ${t.booked_on}</p>
    </div>
  `;
}

// ==============================
// 📌 Show PNR section when clicking navbar link
// ==============================
const pnrNavLink = document.querySelector('a[href="#pnr-section"]');
if (pnrNavLink) {
  pnrNavLink.addEventListener("click", function (e) {
    e.preventDefault();
    const pnrSection = document.getElementById("pnr-section");
    pnrSection.style.display = "block";
    pnrSection.scrollIntoView({ behavior: "smooth" });
  });
}

function setupAutoComplete(inputId, boxId) {
  const input = document.getElementById(inputId);
  const box = document.getElementById(boxId);

  input.addEventListener("input", () => {
    const text = input.value.toLowerCase();
    box.innerHTML = "";

    if (text === "") {
      box.style.display = "none";
      return;
    }

    const matches = stationNames.filter((s) =>
      s.toLowerCase().startsWith(text)
    );

    if (matches.length === 0) {
      box.style.display = "none";
      return;
    }

    matches.forEach((station) => {
      const div = document.createElement("div");
      div.textContent = station;
      div.onclick = () => {
        input.value = station;
        box.style.display = "none";
      };
      box.appendChild(div);
    });

    box.style.display = "block";
  });

  document.addEventListener("click", (e) => {
    if (e.target !== input) box.style.display = "none";
  });
}

setupAutoComplete("from", "from-suggestions");
setupAutoComplete("to", "to-suggestions");

// =========================
// 🔐 LOGOUT & AUTH GUARD
// =========================
document.getElementById("logoutBtn").addEventListener("click", () => {
  if (confirm("Are you sure you want to logout?")){
  localStorage.removeItem("username");
  localStorage.removeItem("user_id");
  window.location.href = "login.html";
  }
});

window.addEventListener("DOMContentLoaded", () => {
  const currentUser = localStorage.getItem("username");
  if (!currentUser) {
    alert("Please log in to continue.");
    window.location.href = "login.html";
  }
});

// 👋 Show username greeting
const userGreeting = document.getElementById("userGreeting");
if (userGreeting) {
  const currentUser = localStorage.getItem("username");
  userGreeting.textContent = currentUser ? `Welcome, ${currentUser}!` : "";
}
