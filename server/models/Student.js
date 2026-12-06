
const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true
    },

    rollNumber: {
        type: String,
        required: true,
        unique: true
    },

    branch: {
        type: String,
        required: true
    },

    year: {
        type: Number,
        required: true
    },

    section: {
        type: String,
        default: ""
    },

    password: {
        type: String,
        required: false
    }

}, { timestamps: true });

module.exports = mongoose.model("Student", studentSchema);
