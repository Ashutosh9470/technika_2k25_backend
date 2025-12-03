const axios = require('axios');
const { db } = require('./src/config/firebase');
const dotenv = require('dotenv');

dotenv.config();

const simulateWebhook = async () => {
    try {
        console.log("Fetching latest PENDING registration...");

        // Fetch all PENDING registrations (without ordering to avoid index error)
        const snapshot = await db.collection('alumni_registrations')
            .where('paymentStatus', '==', 'PENDING')
            .get();

        if (snapshot.empty) {
            console.log("No PENDING registrations found.");
            return;
        }

        // Sort in memory to find the latest one
        const docs = snapshot.docs.map(doc => doc.data());
        docs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        const data = docs[0];
        const bookingUid = data.tiqrBookingUid;

        if (!bookingUid) {
            console.log("Found registration but it has no tiqrBookingUid. Cannot simulate webhook.");
            return;
        }

        console.log(`Found registration for ${data.fullName} (Booking UID: ${bookingUid})`);
        console.log("Sending webhook to localhost...");

        const webhookUrl = 'http://localhost:5000/alumni/webhook';
        const payload = {
            message: "Simulated Payment",
            meta_data: {
                booking_uid: bookingUid,
                booking_status: "confirmed"
            }
        };

        const headers = {
            'Content-Type': 'application/json',
            'x-webhook-token': process.env.TIQR_WEBHOOK_SECRET
        };

        await axios.post(webhookUrl, payload, { headers });

        console.log("\n✅ Webhook sent successfully!");
        console.log("Go back to your browser and click 'Check My Status' again.");
        console.log("It should now show SUCCESS.");

    } catch (error) {
        console.error("Error simulating webhook:", error.message);
        if (error.response) {
            console.error("Webhook Response:", error.response.data);
        }
    }
};

simulateWebhook();
