import jwt from "jsonwebtoken";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || "super_secret_jwt_key_12345!";
const API_BASE_URL = "http://localhost:5000";

const reporter = { id: "69cdbb9113ac7f9c262d293c" }; // Baoubbou
const targetId = "69cdbb2d13ac7f9c262d286d"; // Simo

const token = jwt.sign({ user: reporter }, JWT_SECRET, { expiresIn: "1h" });

async function testReport() {
    try {
        console.log(`Reporting user ${targetId}...`);
        const res = await axios.post(`${API_BASE_URL}/api/users/${targetId}/report`, {
            reason: "Spam",
            details: "This user is constantly posting spam quotes."
        }, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log("Success:", res.data);

        console.log("\nAttempting duplicate report...");
        const res2 = await axios.post(`${API_BASE_URL}/api/users/${targetId}/report`, {
            reason: "Spam"
        }, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log("Duplicate Report Success (Should not happen):", res2.data);
    } catch (err) {
        console.log("Expected Duplicate Error:", err.response?.data?.message || err.message);
    }

    try {
        console.log("\nAttempting self-report...");
        const resSelf = await axios.post(`${API_BASE_URL}/api/users/${reporter.id}/report`, {
            reason: "Other"
        }, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log("Self Report Success (Should not happen):", resSelf.data);
    } catch (err) {
        console.log("Expected Self Report Error:", err.response?.data?.message || err.message);
    }
}

testReport();
