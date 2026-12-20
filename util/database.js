const mongoose = require("mongoose");

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Connects to MongoDB with bounded retries. Never throws: the HTTP server
// must stay up so /health can report the database state instead of the
// process hanging silently before app.listen (the old behavior).
const connectDB = async () => {
  if (!process.env.MONGO_URL) {
    console.log('MONGO_URL not set: running in demo mode with in-memory data.');
    return false;
  }
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await mongoose.connect(process.env.MONGO_URL, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log("DB Connected!!");
      return true;
    } catch (err) {
      console.error(
        `DB connection attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`
      );
      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
      }
    }
  }
  console.error(
    "DB connection failed after all retries. Server stays up; /health/ready will report 503 until MongoDB is reachable."
  );
  return false;
};

// readyState: 0 disconnected, 1 connected, 2 connecting, 3 disconnecting
const isDBConnected = () => mongoose.connection.readyState === 1;

const dbState = () =>
  ["disconnected", "connected", "connecting", "disconnecting"][
    mongoose.connection.readyState
  ] || "unknown";

exports.connectDB = connectDB;
exports.isDBConnected = isDBConnected;
exports.dbState = dbState;
// Backwards-compatible alias for the previous export name.
exports.DBConcction = connectDB;
