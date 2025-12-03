# Alumni Registration Backend

This is the backend for the Alumni Registration System, built with Node.js, Express, and Firebase.

## Features
- **Firebase Authentication**: Verifies ID tokens from the frontend.
- **Alumni Registration**: Stores registration details in Firestore.
- **TIQR Integration**: Generates payment links and handles webhooks.
- **Status Check**: Allows users to check their registration/payment status.

## Setup

1.  **Install Dependencies**:
    ```bash
    npm install
    ```

2.  **Environment Variables**:
    Create a `.env` file in the root directory with the following:
    ```env
    PORT=5000
    TIQR_API_URL=https://api.tiqr.events
    TIQR_SESSION_ID=your_session_id
    TIQR_WEBHOOK_SECRET=your_webhook_secret
    BACKEND_URL=http://localhost:5000
    ```

3.  **Firebase Credentials**:
    Place your `serviceAccountKey.json` in `src/config/`.

4.  **Run Dev Server**:
    ```bash
    npm run dev
    ```

## API Endpoints

-   `POST /alumni/register`: Register a new alumni.
-   `GET /alumni/status`: Check registration status.
-   `POST /alumni/webhook`: Handle TIQR payment updates.
