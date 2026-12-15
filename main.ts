const fs = require("fs");

const fileName = fs.readdirSync("/input")[0];
const data = fs.readFileSync("/input/" + fileName);
const size = data.length;

let capacity = 16384;
while (capacity < size / 12 && capacity < 524288) capacity *= 2;
let slotMask = capacity - 1;
let starts = new Uint32Array(capacity);
let widths = new Uint32Array(capacity);
let tallies = new Uint32Array(capacity);
let digests = new Uint32Array(capacity);
let distinct = 0;

function enlarge() {
  const oldStarts = starts, oldWidths = widths, oldTallies = tallies, oldDigests = digests;
  capacity *= 2;
  slotMask = capacity - 1;
  starts = new Uint32Array(capacity);
  widths = new Uint32Array(capacity);
  tallies = new Uint32Array(capacity);
  digests = new Uint32Array(capacity);
  for (let i = 0; i < oldStarts.length; i++) {
    if (!oldStarts[i]) continue;
    let slot = oldDigests[i] & slotMask;
    while (starts[slot]) slot = (slot + 1) & slotMask;
    starts[slot] = oldStarts[i];
    widths[slot] = oldWidths[i];
    tallies[slot] = oldTallies[i];
    digests[slot] = oldDigests[i];
  }
}

let wordAt = -1;
let digest = 0;
for (let i = 0; i <= size; i++) {
  const byte = i < size ? data[i] : 32;
  if (byte >= 97 && byte <= 122) {
    if (wordAt < 0) { wordAt = i; digest = 2166136261; }
    digest ^= byte;
    digest = Math.imul(digest, 16777619);
  } else if (wordAt >= 0) {
    const width = i - wordAt;
    const key = digest >>> 0;
    let slot = key & slotMask;
    for (;;) {
      const seen = starts[slot];
      if (!seen) {
        starts[slot] = wordAt + 1;
        widths[slot] = width;
        tallies[slot] = 1;
        digests[slot] = key;
        distinct++;
        if (distinct > capacity * 0.75) enlarge();
        break;
      }
      if (digests[slot] === key && widths[slot] === width) {
        let same = true;
        const other = seen - 1;
        for (let k = 0; k < width; k++) {
          if (data[other + k] !== data[wordAt + k]) { same = false; break; }
        }
        if (same) { tallies[slot]++; break; }
      }
      slot = (slot + 1) & slotMask;
    }
    wordAt = -1;
  }
}

function earlier(slotA, slotB) {
  const a = starts[slotA] - 1, b = starts[slotB] - 1;
  const shared = widths[slotA] < widths[slotB] ? widths[slotA] : widths[slotB];
  for (let k = 0; k < shared; k++) {
    if (data[a + k] !== data[b + k]) return data[a + k] < data[b + k];
  }
  return widths[slotA] < widths[slotB];
}

const leaders = [];
for (let slot = 0; slot < capacity; slot++) {
  if (!starts[slot]) continue;
  if (leaders.length === 10) {
    const worst = leaders[9];
    if (tallies[slot] < tallies[worst]) continue;
    if (tallies[slot] === tallies[worst] && !earlier(slot, worst)) continue;
  }
  let at = leaders.length;
  while (at > 0) {
    const rival = leaders[at - 1];
    if (tallies[slot] > tallies[rival] ||
        (tallies[slot] === tallies[rival] && earlier(slot, rival))) at--;
    else break;
  }
  leaders.splice(at, 0, slot);
  if (leaders.length > 10) leaders.pop();
}

const lines = leaders.map((slot) =>
  data.toString("latin1", starts[slot] - 1, starts[slot] - 1 + widths[slot]) + " " + tallies[slot]);
fs.writeFileSync("/output/" + fileName.slice(0, -3) + ".out",
  lines.length ? lines.join("\n") + "\n" : "");
