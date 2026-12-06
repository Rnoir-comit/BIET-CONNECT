
const express = require("express");
const router = express.Router();

const Complaint = require("../models/Complaint");
const auth = require("../middleware/auth");
const adminAuth = require("../middleware/adminAuth");

// Student: Submit complaint
router.post("/", auth, async (req, res) => {
    try {
        const { subject, description, category } = req.body;

        if (
            typeof subject !== "string" || !subject.trim() ||
            typeof description !== "string" || !description.trim() ||
            typeof category !== "string"
        ) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (subject.trim().length > 150 || description.trim().length > 2000) {
            return res.status(400).json({
                message: "Complaint exceeds allowed length."
            });
        }

        const complaint = await Complaint.create({
            student: req.studentId,
            subject: subject.trim(),
            description: description.trim(),
            category: category.trim()
        });

        res.status(201).json({
            message: "Complaint submitted successfully!",
            complaint
        });

    } catch (error) {
        res.status(400).json({
            message: "Failed to submit complaint."
        });
    }
});

// Student: View own complaints
router.get("/my", auth, async (req, res) => {
    try {
        const complaints = await Complaint.find({
            student: req.studentId
        }).sort({ createdAt: -1 });

        res.status(200).json({
            count: complaints.length,
            complaints
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch complaints."
        });
    }
});

// Admin: View all complaints
router.get("/", adminAuth, async (req, res) => {
    try {
        const complaints = await Complaint.find()
            .populate("student", "name email rollNumber branch")
            .sort({ createdAt: -1 });

        res.status(200).json({
            count: complaints.length,
            complaints
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch complaints."
        });
    }
});

// Admin: Update complaint status and response
router.patch("/:id", adminAuth, async (req, res) => {
    try {
        const { status, adminResponse } = req.body;

        if (
            status === undefined &&
            adminResponse === undefined
        ) {
            return res.status(400).json({
                message: "Provide status or admin response."
            });
        }

        const updates = {};

        if (status !== undefined) {
            if (!["Pending", "In Progress", "Resolved"].includes(status)) {
                return res.status(400).json({
                    message: "Invalid complaint status."
                });
            }
            updates.status = status;
        }

        if (adminResponse !== undefined) {
            if (
                typeof adminResponse !== "string" ||
                adminResponse.length > 2000
            ) {
                return res.status(400).json({
                    message: "Invalid admin response."
                });
            }
            updates.adminResponse = adminResponse.trim();
        }

        const complaint = await Complaint.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        ).populate("student", "name email rollNumber branch");

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        res.status(200).json({
            message: "Complaint updated successfully!",
            complaint
        });

    } catch (error) {
        res.status(400).json({
            message: "Failed to update complaint."
        });
    }
});

module.exports = router;
