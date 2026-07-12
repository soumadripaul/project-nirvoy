const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI
  if (!uri) {
    console.log("MONGODB_URI is not set; using the in-memory mission stores");
    return;
  }
  try {
    await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME || 'nirvoy' });
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error
  }
};

module.exports = connectDB;
