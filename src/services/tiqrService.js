const axios = require('axios');
const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: 3500 }); // Token expires in 1 hour usually, cache for slightly less

const TIQR_API_URL = process.env.TIQR_API_URL || 'https://api.tiqr.events';
const SESSION_ID = process.env.TIQR_SESSION_ID;

const getAccessToken = async () => {
    const cachedToken = cache.get('tiqr_access_token');
    if (cachedToken) {
        return cachedToken;
    }

    try {
        const response = await axios.post(`${TIQR_API_URL}/participant/booking/custom-token/`, {
            session_id: SESSION_ID
        });

        // Based on logs, the response is { access_token: "..." }
        const accessToken = response.data.access_token || response.data.access || response.data.token;

        if (!accessToken) {
            console.error("TIQR Auth Response:", response.data);
            throw new Error("Failed to retrieve access token from TIQR");
        }

        cache.set('tiqr_access_token', accessToken);
        return accessToken;
    } catch (error) {
        console.error('Error getting TIQR access token:', error.response ? error.response.data : error.message);
        throw error;
    }
};

const createBooking = async (bookingData) => {
    try {
        const token = await getAccessToken();

        // bookingData should match:
        // {
        //   "first_name": "",
        //   "last_name": "",
        //   "phone_number": "+91XXXXXXXXXX",
        //   "email": "",
        //   "ticket": 2353,
        //   "quantity": 1,
        //   "meta_data": { "alumniId": "<firestore_doc_id>" },
        //   "callback_url": "..."
        // }

        console.log("Sending Booking Payload:", JSON.stringify(bookingData, null, 2));

        const response = await axios.post(`${TIQR_API_URL}/participant/booking/`, bookingData, {
            headers: {
                'Authorization': `Bearer ${token}`, // Assuming Bearer token
                'Content-Type': 'application/json'
            }
        });

        return response.data;
    } catch (error) {
        console.error('Error creating TIQR booking:', error.message);
        if (error.response) {
            console.error('TIQR Error Response Data:', JSON.stringify(error.response.data, null, 2));
        }
        throw error;
    }
};

module.exports = {
    createBooking
};
