
const mongoose = require("mongoose");

const noticeSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        enum: ["Academic", "Examination", "Placement", "Event", "General"]
    },
    postedBy: {
        type: String,
        required: true
    },
    publishDate: {
        type: Date,
        default: Date.now
    },

    // OFFICIAL NOTICE SYNC FIELDS
    sourceUrl: {
        type: String,
        unique: true,
        sparse: true
    },
    source: {
        type: String,
        default: "BIET CONNECT"
    },
    officialDate: {
        type: String,
        default: ""
    },
    isExternal: {
        type: Boolean,
        default: false
    }

}, { timestamps: true });

module.exports = mongoose.model("Notice", noticeSchema);
