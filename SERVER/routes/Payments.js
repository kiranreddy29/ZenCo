// Import the required modules
const express = require("express")
const router = express.Router()

const { 
    capturePayment,
    verifySignature,
    sendPaymentSuccessEmail,
    handleWebhook,
 } = require("../controllers/payments")
const { auth, isInstructor, isStudent, isAdmin } = require("../middlewares/Auth")

router.post("/capturePayment", auth, isStudent, capturePayment)
router.post("/verifyPayment", auth, isStudent, verifySignature)
router.post("/webhook", handleWebhook)
router.post(
    "/sendPaymentSuccessEmail",
    auth,
    isStudent,
    sendPaymentSuccessEmail
)

module.exports = router;