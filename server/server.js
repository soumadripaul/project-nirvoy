const express = require("express");
require("dotenv").config();

const connectDB = require("./config/db");

const app = express();

connectDB();

app.listen(5000, () => {
  console.log("Server is running on port 5000");
});

