const fs = require("fs");
const path = require("path");

// Convert "HH:MM" to minutes
function toMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

// Calculate duration between two times (considering overnight)
function duration(departure, arrival) {
  const dep = toMinutes(departure);
  const arr = toMinutes(arrival);
  return arr >= dep ? arr - dep : (24 * 60 - dep) + arr;
}

// Build the graph
function buildGraph(mode = "cost") {
  const trainsPath = path.join(__dirname, "trains.json");
  const trains = JSON.parse(fs.readFileSync(trainsPath, "utf8"));
  const graph = {};

  trains.forEach((train) => {
    const src = train.source.trim().toLowerCase();
    const dest = train.destination.trim().toLowerCase();

    if (!graph[src]) graph[src] = [];
    if (!graph[dest]) graph[dest] = [];

    const cost = train.classes.Sleeper.fare; // base weight on Sleeper fare
    const time = duration(train.departure, train.arrival);

    // Forward edge
    graph[src].push({
      destination: dest,
      weight: mode === "cost" ? cost : time,
      train_name: train.train_name,
      train_no: train.train_no,
      cost,
      time,
    });

    // Reverse edge (auto add opposite direction)
    graph[dest].push({
      destination: src,
      weight: mode === "cost" ? cost : time,
      train_name: train.train_name + " (Return)",
      train_no: train.train_no,
      cost,
      time,
    });
  });

  return graph;
}


// Dijkstra's Algorithm for shortest path
function findOptimalPath(graph, start, end) {
  const distances = {};
  const previous = {};
  const unvisited = new Set(Object.keys(graph));

  Object.keys(graph).forEach((node) => (distances[node] = Infinity));
  distances[start] = 0;

  while (unvisited.size) {
    const current = [...unvisited].reduce((a, b) =>
      distances[a] < distances[b] ? a : b
    );

    unvisited.delete(current);

    if (!graph[current]) continue;

    for (const edge of graph[current]) {
      const alt = distances[current] + edge.weight;
      if (alt < distances[edge.destination]) {
        distances[edge.destination] = alt;
        previous[edge.destination] = { from: current, via: edge };
      }
    }
  }

  // reconstruct path
  const path = [];
  let curr = end;
  while (previous[curr]) {
    path.unshift(previous[curr].via);
    curr = previous[curr].from;
  }

  return { totalWeight: distances[end], path };
}

module.exports = { buildGraph, findOptimalPath };
