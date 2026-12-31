import mongoose from "mongoose";

const username = process.argv[2];

if (!username) {
  console.error("Usage: node --env-file=.env.local scripts/make-admin.mjs <username>");
  process.exit(1);
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set. Run with --env-file=.env.local.");
  process.exit(1);
}

const dbName = process.env.MONGODB_DB ?? "tictactoe";

try {
  await mongoose.connect(uri, { dbName });
  const result = await mongoose.connection
    .collection("users")
    .updateOne({ username }, { $set: { role: "admin" } });

  if (result.matchedCount === 0) {
    console.error(`No user named "${username}" was found.`);
    process.exitCode = 1;
  } else {
    console.log(`Promoted "${username}" to admin.`);
  }
} catch (error) {
  console.error("Could not promote the user:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
