import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/database.js";
import User from "../modules/users/userModel.js";
import DoctorProfile from "../modules/doctors/doctorProfileModel.js";

const run = async () => {
  try {
    await connectDB();
    console.log("Connected to MongoDB for Doctor Profile synchronization...");

    const doctorUsers = await User.find({ role: "DOCTOR" }).select(
      "_id name email hospitalId isActive"
    );
    console.log(`Found ${doctorUsers.length} total doctor user accounts.`);

    let createdCount = 0;
    for (const dUser of doctorUsers) {
      if (!dUser.hospitalId) {
        console.warn(`Doctor user ${dUser.email} has no hospitalId assigned. Skipping.`);
        continue;
      }

      const exists = await DoctorProfile.exists({ userId: dUser._id });
      if (!exists) {
        const rawSuffix = dUser._id
          .toString()
          .replace(/[^a-zA-Z0-9]/g, "")
          .slice(-6)
          .toUpperCase();
        let regNo = `DOC-${rawSuffix || "000001"}`;
        let counter = 1;
        while (
          await DoctorProfile.exists({ hospitalId: dUser.hospitalId, registrationNumber: regNo })
        ) {
          regNo = `DOC-${rawSuffix || "000001"}-${counter++}`;
        }

        await DoctorProfile.create({
          hospitalId: dUser.hospitalId,
          userId: dUser._id,
          registrationNumber: regNo,
          specialisation: "General Medicine",
          approvalStatus: "PENDING",
          isActive: dUser.isActive ?? true,
        });

        createdCount++;
        console.log(
          `Created linked DoctorProfile for ${dUser.name} (${dUser.email}) with Reg: ${regNo}`
        );
      }
    }

    console.log(`Synchronization finished. ${createdCount} new profile(s) created.`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("Doctor profile synchronization failed:", err);
    process.exit(1);
  }
};

run();
