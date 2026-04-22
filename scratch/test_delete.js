import jwt from "jsonwebtoken";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || "super_secret_jwt_key_12345!";
const API_BASE_URL = "http://localhost:5000";

// Mock an admin user (from the DB lookup I did earlier)
const adminUser = {
    id: "69cdbb9113ac7f9c262d293c"
};

const token = jwt.sign({ user: adminUser }, JWT_SECRET, { expiresIn: "1h" });

async function testDelete(commentId) {
    try {
        console.log(`Attempting to delete comment ${commentId} as admin...`);
        const res = await axios.delete(`${API_BASE_URL}/api/comments/${commentId}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        console.log("Response:", res.data);
    } catch (err) {
        console.error("Error:", err.response?.data || err.message);
    }
}

// You can run this with: node scratch/test_delete.js <comment_id>
const commentId = process.argv[2];
if (commentId) {
    testDelete(commentId);
} else {
    console.log("Usage: node scratch/test_delete.js <comment_id>");
}
