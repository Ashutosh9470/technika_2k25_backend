const { db } = require('../config/firebase');
const tiqrService = require('../services/tiqrService');

const registerAlumni = async (req, res) => {
    try {
        const { name, yearOfPassing, phone, email, size, merchName } = req.body;
        const firebaseUid = req.user.uid; // From auth middleware

        if (!name || !phone || !email) {
            return res.status(400).json({ error: "Missing required fields" });
        }

        // 1. Save as PENDING in Firestore
        const alumniRef = db.collection('alumni_registrations').doc();
        const alumniId = alumniRef.id;

        const alumniData = {
            firebaseUid,
            fullName: name,
            yearOfPassing,
            phone,
            email,
            tShirtSize: size,
            merchName,
            paymentStatus: 'PENDING',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        await alumniRef.set(alumniData);

        // 2. Call TIQR Events API
        // Split name for TIQR
        const nameParts = name.trim().split(' ');
        const firstName = nameParts[0];
        const lastName = nameParts.slice(1).join(' ') || '.';

        // Format phone number to E.164 (ensure +91)
        let formattedPhone = phone.replace(/\D/g, ''); // Remove non-digits
        if (formattedPhone.length === 10) {
            formattedPhone = '+91' + formattedPhone;
        } else if (formattedPhone.length === 12 && formattedPhone.startsWith('91')) {
            formattedPhone = '+' + formattedPhone;
        } else if (!formattedPhone.startsWith('+')) {
            // If it's some other length but doesn't have +, just prepend + if it looks like it needs it, 
            // or leave it if the user typed it with + originally (but we stripped it).
            // Actually, if we stripped non-digits, we lost the +.
            // Let's rely on the user input if it's not 10 digits.
            // Better logic:
            if (phone.startsWith('+')) {
                formattedPhone = phone; // Trust user if they added +
            } else {
                formattedPhone = '+91' + formattedPhone; // Default to +91 if ambiguous
            }
        }
        // Re-sanitize just to be sure
        // formattedPhone = formattedPhone.replace(/[^+\d]/g, ''); 

        // Let's stick to the simple 10-digit rule for now as it covers 99% of cases
        let finalPhone = phone.trim();
        if (!finalPhone.startsWith('+')) {
            if (finalPhone.length === 10) {
                finalPhone = '+91' + finalPhone;
            } else if (finalPhone.length === 12 && finalPhone.startsWith('91')) {
                finalPhone = '+' + finalPhone;
            }
        }

        const bookingPayload = {
            first_name: firstName,
            last_name: lastName,
            phone_number: finalPhone,
            email: email,
            ticket: 2387, // Updated to 2387 as per user request
            quantity: 1,
            meta_data: { alumniId: alumniId },
            callback_url: `${process.env.BACKEND_URL}/alumni/webhook` // or /payments/tiqr/webhook
        };

        const tiqrResponse = await tiqrService.createBooking(bookingPayload);

        // Log the full response to debug why payment URL is missing
        console.log("TIQR Response:", JSON.stringify(tiqrResponse, null, 2));

        // tiqrResponse includes: booking.uid, payment.url_to_redirect
        const tiqrBookingUid = tiqrResponse.booking ? tiqrResponse.booking.uid : null;
        const paymentUrl = tiqrResponse.payment ? tiqrResponse.payment.url_to_redirect : null;
        const bookingStatus = tiqrResponse.booking ? tiqrResponse.booking.status : null;

        if (paymentUrl) {
            // Standard flow: Redirect to payment
            await alumniRef.update({
                tiqrBookingUid: tiqrBookingUid
            });
            return res.status(200).json({ paymentUrl });
        }

        if (bookingStatus === 'confirmed') {
            // Free ticket flow: Auto-confirm
            console.log("Free ticket detected. Auto-confirming registration.");
            await alumniRef.update({
                tiqrBookingUid: tiqrBookingUid,
                paymentStatus: 'SUCCESS',
                updatedAt: new Date().toISOString()
            });
            // Return a success flag so frontend knows not to redirect
            return res.status(200).json({ status: 'SUCCESS', message: 'Registration confirmed' });
        }

        if (!paymentUrl) {
            throw new Error("Failed to get payment URL from TIQR");
        }

    } catch (error) {
        console.error("Registration Error:", error.message);
        if (error.response) {
            console.error("TIQR Error Details:", JSON.stringify(error.response.data, null, 2));
        }
        res.status(500).json({ error: "Internal Server Error", details: error.message });
    }
};

const handleWebhook = async (req, res) => {
    try {
        const webhookToken = req.headers['x-webhook-token'];
        if (webhookToken !== process.env.TIQR_WEBHOOK_SECRET) {
            return res.status(403).json({ error: "Invalid Webhook Token" });
        }

        const { meta_data, message } = req.body;

        if (!meta_data) {
            return res.status(400).json({ error: "Invalid payload" });
        }

        const { booking_status, booking_uid } = meta_data;

        const snapshot = await db.collection('alumni_registrations')
            .where('tiqrBookingUid', '==', booking_uid)
            .limit(1)
            .get();

        if (snapshot.empty) {
            console.error(`No alumni found for booking_uid: ${booking_uid}`);
            return res.status(404).json({ error: "Booking not found" });
        }

        const doc = snapshot.docs[0];
        const currentStatus = doc.data().paymentStatus;

        let newStatus = currentStatus;
        if (booking_status === 'confirmed') {
            newStatus = 'SUCCESS';
        } else if (booking_status === 'failed' || booking_status === 'cancelled') {
            newStatus = 'FAILED';
        }

        if (newStatus !== currentStatus) {
            await doc.ref.update({
                paymentStatus: newStatus,
                updatedAt: newStatus === 'SUCCESS' ? new Date().toISOString() : doc.data().updatedAt
            });
        }

        res.status(200).json({ status: "ok" });

    } catch (error) {
        console.error("Webhook Error:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

const getAlumniStatus = async (req, res) => {
    try {
        const firebaseUid = req.user.uid;

        const snapshot = await db.collection('alumni_registrations')
            .where('firebaseUid', '==', firebaseUid)
            .get();

        if (snapshot.empty) {
            return res.status(404).json({ status: "NOT_REGISTERED" });
        }

        // Sort in memory to avoid creating a composite index
        const docs = snapshot.docs.map(doc => doc.data());
        docs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        const data = docs[0];
        res.status(200).json({
            status: data.paymentStatus,
            details: {
                name: data.fullName,
                merchName: data.merchName,
                size: data.tShirtSize
            }
        });

    } catch (error) {
        console.error("Status Check Error:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

module.exports = {
    registerAlumni,
    handleWebhook,
    getAlumniStatus
};
