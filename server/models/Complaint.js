
const mongoose = require("mongoose");

const complaintSchema = new mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
        required: true
    },
    subject: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150
    },
    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    },
    category: {
        type: String,
        required: true,
        enum: ["Academic", "Hostel", "Examination", "Infrastructure", "Other"]
    },
    status: {
        type: String,
        enum: ["Pending", "In Progress", "Resolved"],
        default: "Pending"
    },
    adminResponse: {
        type: String,
        default: ""
    }
}, { timestamps: true });

module.exports = mongoose.model("Complaint", complaintSchema);
