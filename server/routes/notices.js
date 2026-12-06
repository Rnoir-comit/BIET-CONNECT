
const express = require("express");
const router = express.Router();

const Notice = require("../models/Notice");
const adminAuth = require("../middleware/adminAuth");

// Publish notice - Admin only
router.post("/", adminAuth, async (req, res) => {
    try {
        const { title, description, category, postedBy } = req.body;

        if (
            typeof title !== "string" || !title.trim() ||
            typeof description !== "string" || !description.trim() ||
            typeof category !== "string" || !category.trim() ||
            typeof postedBy !== "string" || !postedBy.trim()
        ) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        const notice = await Notice.create({
            title: title.trim(),
            description: description.trim(),
            category: category.trim(),
            postedBy: postedBy.trim()
        });

        res.status(201).json({
            message: "Notice published successfully!",
            notice
        });
  } catch (error) {
    console.error("Notice publishing error:", error);

    res.status(400).json({
        message: "Failed to publish notice.",
        error: error.message
    });
}
});

// Get notices - Public
router.get("/", async (req, res) => {
    try {
        const notices = await Notice.find()
            .sort({ publishDate: -1 })
            .lean();

        res.status(200).json({
            message: "Notices fetched successfully!",
            count: notices.length,
            notices
        });
    } catch (error) {
        console.error("Notice fetch error:", error);

        res.status(500).json({
            message: "Failed to fetch notices."
        });
    }
});

// Update notice - Admin only
router.put("/:id", adminAuth, async (req, res) => {
    try {
        const existingNotice = await Notice.findById(req.params.id);

        if (!existingNotice) {
            return res.status(404).json({
                message: "Notice not found."
            });
        }

        if (existingNotice.isExternal) {
            return res.status(403).json({
                message: "Official notices cannot be edited here."
            });
        }

        const { title, description, category } = req.body;

        if (
            title === undefined &&
            description === undefined &&
            category === undefined
        ) {
            return res.status(400).json({
                message: "Please provide information to update."
            });
        }

        const updates = {};

        if (title !== undefined) {
            if (typeof title !== "string" || !title.trim()) {
                return res.status(400).json({
                    message: "Invalid title."
                });
            }
            updates.title = title.trim();
        }

        if (description !== undefined) {
            if (typeof description !== "string" || !description.trim()) {
                return res.status(400).json({
                    message: "Invalid description."
                });
            }
            updates.description = description.trim();
        }

        if (category !== undefined) {
            if (
                typeof category !== "string" ||
                !["Academic", "Examination", "Placement", "Event", "General"].includes(category.trim())
            ) {
                return res.status(400).json({
                    message: "Invalid category."
                });
            }
            updates.category = category.trim();
        }

        const notice = await Notice.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        );

        res.status(200).json({
            message: "Notice updated successfully!",
            notice
        });
    } catch (error) {
        console.error("Notice update error:", error);

        res.status(400).json({
            message: "Failed to update notice."
        });
    }
});

// Delete notice - Admin only
router.delete("/:id", adminAuth, async (req, res) => {
    try {
        const notice = await Notice.findById(req.params.id);

        if (!notice) {
            return res.status(404).json({
                message: "Notice not found."
            });
        }

        if (notice.isExternal) {
            return res.status(403).json({
                message: "Official notices cannot be deleted here."
            });
        }

        await Notice.findByIdAndDelete(req.params.id);

        res.status(200).json({
            message: "Notice deleted successfully!"
        });
    } catch (error) {
        console.error("Notice delete error:", error);

        res.status(400).json({
            message: "Failed to delete notice."
        });
    }
});

module.exports = router;
