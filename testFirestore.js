// Test the Firestore connection and show how many documents each MCHILL collection has.
//   npm run test:firestore
const db = require("./configuration/firebaseConfig");

const EXPECTED = ["movies", "genres", "directors", "actors", "movieActors", "reviews", "counters"];

async function testConnection() {
  try {
    const found = (await db.listCollections()).map((c) => c.id);
    console.log(`Successfully connected to Firestore (project ${db.projectId})!`);
    for (const name of EXPECTED) {
      if (!found.includes(name)) {
        console.log(`- ${name}: MISSING`);
        continue;
      }
      const count = (await db.collection(name).count().get()).data().count;
      console.log(`- ${name}: ${count} document(s)`);
    }
  } catch (error) {
    console.error("Firestore connection failed:");
    console.error(error);
  }
}

testConnection();
