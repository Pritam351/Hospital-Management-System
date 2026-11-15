
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/database.js";
import Hospital from "../modules/hospitals/hospitalModel.js";

const hospitals = [
  {
    name: "MedCore General Hospital",
    code: "MCGH001",
    email: "general@medcore-demo.com",
    phone: "9000000001",
    address: {
      street: "Hospital Road",
      city: "Kolkata",
      state: "West Bengal",
      postalCode: "700001",
      country: "India",
    },
    status: "VERIFIED",
    isActive: true,
    verifiedAt: new Date(),
  },
  {
    name: "MedCore Multispeciality Hospital",
    code: "MCMH001",
    email: "multispeciality@medcore-demo.com",
    phone: "9000000002",
    address: {
      street: "Healthcare Avenue",
      city: "Kolkata",
      state: "West Bengal",
      postalCode: "700032",
      country: "India",
    },
    status: "VERIFIED",
    isActive: true,
    verifiedAt: new Date(),
  },
];

const seedHospitals = async () => {
  try {
    await connectDB();

    for (const hospital of hospitals) {
      const result = await Hospital.updateOne(
        { code: hospital.code },
        { $setOnInsert: hospital },
        { upsert: true }
      );

      if (result.upsertedCount > 0) {
        console.log(`Created: ${hospital.name}`);
      } else {
        console.log(`Already exists: ${hospital.name}`);
      }
    }

    console.log("Hospital seeding completed successfully.");
  } catch (error) {
    console.error("Hospital seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("MongoDB connection closed.");
  }
};

seedHospitals();
