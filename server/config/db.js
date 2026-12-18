
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI;

    if (!mongoURI) {
      throw new Error('MONGO_URI is missing from environment variables');
    }

    console.log('Connecting to MongoDB Atlas...');

    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
    });

    console.log('MongoDB connected successfully');
    console.log('Database:', mongoose.connection.name);
    console.log('Host:', mongoose.connection.host);

    return mongoose.connection;

  } catch (error) {
    console.error("\nMongoDB connection failed!");
    console.error("Error name:", error.name);
    console.error("Error message:", error.message);
  
    if (error.reason?.servers) {
      for (const [address, server] of error.reason.servers) {
        console.log("\nServer:", address);
        console.log("Server error:", server.error?.message || "No detailed error");
        console.log("Error code:", server.error?.code || "N/A");
      }
    }
  
    throw error;
  }
};

module.exports = connectDB;
