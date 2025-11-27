const express = require("express");
const fs = require("fs");
const path = require("path");
const { buildGraph, findOptimalPath } = require("./graph");

const app = express();
const PORT = 3000;

// ===================================================================================
// 🔵 GLOBAL HASH MAP FOR PNR
// ===================================================================================
const PNR_MAP = new Map();

function generatePNR() {
  let pnr;
  do {
    pnr = "PNR" + Math.floor(100000 + Math.random() * 900000);
  } while (PNR_MAP.has(pnr));
  return pnr;
}

// ===================================================================================
// 🟩 RAC + WL QUEUES
// ===================================================================================
const RAC_QUEUE = [];
const WL_QUEUE = [];

const MAX_RAC = 10;
const MAX_WL = 20;

// ===================================================================================
// 🧹 FIXED cleanSeats()
// ===================================================================================
function cleanSeats(classInfo) {
  // Only keep booked or cancelled seats with valid numbers
  classInfo.seats = classInfo.seats.filter(
    (s) =>
      typeof s.seat_no === "number" &&
      s.seat_no > 0 &&
      (s.status === "booked" || s.status === "cancelled")
  );

  // Remove duplicate seat numbers
  const seen = new Set();
  classInfo.seats = classInfo.seats.filter((s) => {
    if (seen.has(s.seat_no)) return false;
    seen.add(s.seat_no);
    return true;
  });

  // Sort seats
  classInfo.seats.sort((a, b) => a.seat_no - b.seat_no);
}

// ===================================================================================
// 🧭 STATIC + JSON MIDDLEWARE
// ===================================================================================
app.use(express.json());
app.use(express.static(path.join(__dirname, "..")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "login.html"));
});

// ===================================================================================
// 🚆 API: Get all trains
// ===================================================================================
app.get("/api/trains", (req, res) => {
  const filepath = path.join(__dirname, "trains.json");
  const trains = JSON.parse(fs.readFileSync(filepath, "utf8"));
  res.json(trains);
});

// ===================================================================================
// 🧭 API: Optimal route
// ===================================================================================
app.get("/api/optimal", (req, res) => {
  const { from, to, mode } = req.query;

  const graph = buildGraph(mode);
  const result = findOptimalPath(
    graph,
    from.trim().toLowerCase(),
    to.trim().toLowerCase()
  );

  res.json(result);
});

// ===================================================================================
// 🧾 REGISTER
// ===================================================================================
app.post("/api/register", (req, res) => {
  const { username, email, password } = req.body;

  const usersPath = path.join(__dirname, "users.json");
  const walletPath = path.join(__dirname, "wallet.json");

  if (!fs.existsSync(usersPath)) fs.writeFileSync(usersPath, "[]");
  if (!fs.existsSync(walletPath)) fs.writeFileSync(walletPath, "[]");

  const users = JSON.parse(fs.readFileSync(usersPath, "utf8"));
  const wallets = JSON.parse(fs.readFileSync(walletPath, "utf8"));

  if (users.find((u) => u.username === username))
    return res.json({ success: false, message: "Username already exists" });

  let user_id;
  do user_id = Math.floor(1000 + Math.random() * 9000);
  while (users.some((u) => u.user_id === user_id));

  users.push({ username, email, password, user_id });
  wallets.push({ username, balance: 5000 });

  fs.writeFileSync(usersPath, JSON.stringify(users, null, 2));
  fs.writeFileSync(walletPath, JSON.stringify(wallets, null, 2));

  res.json({ success: true, message: "Registration successful" });
});

// ===================================================================================
// 🔐 LOGIN
// ===================================================================================
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;

  const usersPath = path.join(__dirname, "users.json");
  const users = JSON.parse(fs.readFileSync(usersPath, "utf8"));

  const user = users.find(
    (u) => u.username === username && u.password === password
  );

  if (!user)
    return res.json({ success: false, message: "Invalid credentials" });

  res.json({
    success: true,
    message: `Welcome, ${username}`,
    user_id: user.user_id,
  });
});

// ===================================================================================
// 🎟 BOOK TICKET
// ===================================================================================
app.post("/api/book", (req, res) => {
  const { passengers, train_no, coach, username } = req.body;

  const trainsPath = path.join(__dirname, "trains.json");
  const usersPath = path.join(__dirname, "users.json");
  const walletPath = path.join(__dirname, "wallet.json");
  const passengerPath = path.join(__dirname, "passenger.txt");

  const trains = JSON.parse(fs.readFileSync(trainsPath, "utf8"));
  const users = JSON.parse(fs.readFileSync(usersPath, "utf8"));
  const wallets = JSON.parse(fs.readFileSync(walletPath, "utf8"));

  const train = trains.find((t) => t.train_no == train_no);
  const classInfo = train.classes[coach];

  cleanSeats(classInfo);

  const user = users.find((u) => u.username === username);
  const user_id = user.user_id;

  const wallet = wallets.find((w) => w.username === username);

  const fare = classInfo.fare;
  const totalFare = fare * passengers.length;

  if (wallet.balance < totalFare)
    return res.json({ message: "Insufficient balance" });

  wallet.balance -= totalFare;

  const bookedTickets = [];

  passengers.forEach((p) => {
    const pnr = generatePNR();
    const date = new Date().toLocaleDateString();

    let seat_no = null;
    let status = "";

    const bookedSeats = classInfo.seats.map((s) => s.seat_no);
    const maxSeat = bookedSeats.length > 0 ? Math.max(...bookedSeats) : 0;

    if (classInfo.seats.length < classInfo.total) {
      seat_no = maxSeat + 1;
      status = "CNF";

      classInfo.seats.push({
        seat_no,
        status: "booked",
        passenger: p.name,
        username,
        user_id,
      });
    } else if (RAC_QUEUE.length < MAX_RAC) {
      status = "RAC";
      RAC_QUEUE.push(pnr);
    } else if (WL_QUEUE.length < MAX_WL) {
      status = "WL";
      WL_QUEUE.push(pnr);
    } else {
      return res.json({ message: "No seats available" });
    }

    cleanSeats(classInfo);

    classInfo.available = classInfo.total - classInfo.seats.length;

    PNR_MAP.set(pnr, {
      pnr,
      username,
      user_id,
      train_no,
      coach,
      seat_no,
      status,
      name: p.name,
      age: p.age,
      gender: p.gender,
      fare,
      booked_on: date,
    });

    bookedTickets.push({
      ...p,
      train_no,
      coach,
      seat_no,
      status,
      pnr,
      booked_on: date,
    });

    // Write clean line to passenger.txt
    const line = `Name: ${p.name}, Age: ${p.age}, Gender: ${p.gender}, Train No: ${train_no}, Coach: ${coach}, Seat No: ${seat_no}, Status: ${status}, PNR: ${pnr}, Booked On: ${date}, BookedBy: ${username}, UserID: ${user_id}\n`;
    fs.appendFileSync(passengerPath, line, "utf8");
  });

  fs.writeFileSync(trainsPath, JSON.stringify(trains, null, 2));
  fs.writeFileSync(walletPath, JSON.stringify(wallets, null, 2));

  res.json({
    message: `Booking successful! Total: ₹${totalFare}`,
    tickets: bookedTickets,
  });
});

// ===================================================================================
// 📘 MY BOOKINGS (Filtered by Username)
// ===================================================================================
app.get("/api/mybookings", (req, res) => {
  const username = req.query.username;

  const passengerPath = path.join(__dirname, "passenger.txt");
  if (!fs.existsSync(passengerPath)) return res.json([]);

  const lines = fs.readFileSync(passengerPath, "utf8").trim().split("\n");

  const data = lines
    .map((line) => {
      const obj = {};
      line.split(", ").forEach((pair) => {
        const [k, v] = pair.split(": ");
        obj[k] = v;
      });
      return obj;
    })
    .filter((b) => b["BookedBy"] === username);

  res.json(data);
});

// ===================================================================================
// ❌ CANCEL BOOKING (FULLY FIXED)
// ===================================================================================
app.delete("/api/cancel", (req, res) => {
  const { username, user_id, train_no, coach, seat_no } = req.body;

  const trainsPath = path.join(__dirname, "trains.json");
  const walletPath = path.join(__dirname, "wallet.json");
  const passengerPath = path.join(__dirname, "passenger.txt");
  const refundPath = path.join(__dirname, "refunds.json");

  const trains = JSON.parse(fs.readFileSync(trainsPath, "utf8"));
  const wallet = JSON.parse(fs.readFileSync(walletPath, "utf8"));
  const refunds = fs.existsSync(refundPath)
    ? JSON.parse(fs.readFileSync(refundPath, "utf8"))
    : [];

  const train = trains.find((t) => t.train_no == train_no);
  const classInfo = train.classes[coach];

  cleanSeats(classInfo);

  // ============================
  // ❗ RAC CANCELLATION HANDLING (FINAL FIX)
  // ============================
  const pnrToCancel = [...PNR_MAP.keys()].find((p) => {
    const ticket = PNR_MAP.get(p);
    return (
      ticket.username === username &&
      String(ticket.user_id) === String(user_id) &&
      ticket.train_no == train_no &&
      ticket.coach == coach &&
      ticket.status === "RAC"
    );
  });

  if (pnrToCancel) {
    // Remove from RAC queue
    const idx = RAC_QUEUE.indexOf(pnrToCancel);
    if (idx !== -1) RAC_QUEUE.splice(idx, 1);

    // Update PNR MAP
    const t = PNR_MAP.get(pnrToCancel);
    t.status = "Cancelled";
    t.cancelled_on = new Date().toLocaleString();
    PNR_MAP.set(pnrToCancel, t);

    // Refund
    const refundAmountRAC = Math.round(classInfo.fare * 0.8);
    const userWallet = wallet.find((w) => w.username === username);
    userWallet.balance += refundAmountRAC;

    // ============================
    // REMOVE EXACT RAC ENTRY FROM passenger.txt
    // ============================
    let lines = fs.readFileSync(passengerPath, "utf8").trim().split("\n");

    lines = lines.filter((line) => {
      const obj = {};
      line.split(", ").forEach((pair) => {
        const [k, v] = pair.split(": ").map((s) => s.trim());
        obj[k] = v;
      });

      // Remove only EXACT matching entry
      return !(
        obj["Train No"] == train_no &&
        obj["Coach"] == coach &&
        obj["BookedBy"] == username &&
        obj["PNR"] == pnrToCancel
      );
    });

    fs.writeFileSync(passengerPath, lines.join("\n") + "\n", "utf8");

    // Save refund
    refunds.push({
      username,
      user_id,
      train_no,
      coach,
      seat_no: "N/A",
      refunded: refundAmountRAC,
      date: new Date().toLocaleString(),
    });

    fs.writeFileSync(walletPath, JSON.stringify(wallet, null, 2));
    fs.writeFileSync(refundPath, JSON.stringify(refunds, null, 2));

    return res.json({
      message: `RAC ticket cancelled. Refund: ₹${refundAmountRAC}`,
    });
  }

  // ============================
  // ❗ CNF CANCELLATION
  // ============================
  const seatIndex = classInfo.seats.findIndex(
    (s) =>
      s.seat_no == seat_no &&
      s.username === username &&
      s.user_id == user_id &&
      s.status === "booked"
  );

  if (seatIndex === -1)
    return res.json({ message: "Seat not found or already cancelled" });

  classInfo.seats[seatIndex].status = "cancelled";

  const refundAmount = Math.round(classInfo.fare * 0.8);
  const userWallet = wallet.find((w) => w.username === username);
  userWallet.balance += refundAmount;

  // Remove CNF entry from passenger.txt
  let lines = fs.readFileSync(passengerPath, "utf8").trim().split("\n");
  lines = lines.filter((line) => !line.includes(`Seat No: ${seat_no}`));
  fs.writeFileSync(passengerPath, lines.join("\n") + "\n", "utf8");

  refunds.push({
    username,
    user_id,
    train_no,
    coach,
    seat_no,
    refunded: refundAmount,
    date: new Date().toLocaleString(),
  });

  // Promotion logic
  if (RAC_QUEUE.length > 0) {
    const racPNR = RAC_QUEUE.shift();
    const tk = PNR_MAP.get(racPNR);

    const bookedSeats = classInfo.seats.map((s) => s.seat_no);
    const newSeat = bookedSeats.length ? Math.max(...bookedSeats) + 1 : 1;

    tk.status = "CNF";
    tk.seat_no = newSeat;
    PNR_MAP.set(racPNR, tk);

    classInfo.seats.push({
      seat_no: newSeat,
      status: "booked",
      passenger: tk.name,
      username: tk.username,
      user_id: tk.user_id,
    });
  }

  if (WL_QUEUE.length > 0) {
    const wlPNR = WL_QUEUE.shift();
    const tk = PNR_MAP.get(wlPNR);
    tk.status = "RAC";
    tk.seat_no = null;
    RAC_QUEUE.push(wlPNR);
  }

  classInfo.available =
    classInfo.total -
    classInfo.seats.filter((s) => s.status === "booked").length;

  fs.writeFileSync(walletPath, JSON.stringify(wallet, null, 2));
  fs.writeFileSync(trainsPath, JSON.stringify(trains, null, 2));
  fs.writeFileSync(refundPath, JSON.stringify(refunds, null, 2));

  res.json({
    message: `Seat ${seat_no} cancelled. Refund: ₹${refundAmount}`,
  });
});

// ===================================================================================
// 🏦 WALLET
// ===================================================================================
app.get("/api/wallet", (req, res) => {
  const { username } = req.query;
  const walletPath = path.join(__dirname, "wallet.json");

  const wallets = JSON.parse(fs.readFileSync(walletPath, "utf8"));

  const w = wallets.find((w) => w.username === username);

  res.json(w || { username, balance: 0 });
});

// ===================================================================================
// 🟩 API: REFUND HISTORY
// ===================================================================================
app.get("/api/refunds", (req, res) => {
  const username = req.query.username;
  const user_id = req.query.user_id;

  const refundPath = path.join(__dirname, "refunds.json");

  if (!fs.existsSync(refundPath)) {
    fs.writeFileSync(refundPath, "[]");
  }

  const refunds = JSON.parse(fs.readFileSync(refundPath, "utf8"));

  // Return refund only for that user
  const userRefunds = refunds.filter(
    (r) => r.username === username && String(r.user_id) === String(user_id)
  );

  res.json(userRefunds);
});

// ===================================================================================
app.listen(PORT, () => {
  console.log(`🚆 Server running at http://localhost:${PORT}`);
});
