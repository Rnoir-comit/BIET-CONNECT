
const express = require("express");
const router = express.Router();
const Admin = require("../models/Admin");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const adminAuth = require("../middleware/adminAuth");
const Student = require("../models/Student");
const Notice = require("../models/Notice");
const Complaint = require("../models/Complaint");




// Admin login
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const admin = await Admin.findOne({
            email: email.trim().toLowerCase()
        });

        if (!admin || !await bcrypt.compare(password, admin.password)) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            { id: admin._id, role: admin.role },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.status(200).json({
            message: "Admin login successful!",
            token,
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Admin login failed."
        });
    }
});
// Admin Dashboard
router.get("/dashboard", adminAuth, async (req, res) => {
    try {
        const [
            totalStudents,
            totalNotices,
            totalComplaints,
            pendingComplaints,
            inProgressComplaints,
            resolvedComplaints,
            recentComplaints,
            recentNotices
        ] = await Promise.all([
            Student.countDocuments(),
            Notice.countDocuments(),
            Complaint.countDocuments(),
            Complaint.countDocuments({ status: "Pending" }),
            Complaint.countDocuments({ status: "In Progress" }),
            Complaint.countDocuments({ status: "Resolved" }),
            Complaint.find()
                .populate("student", "name email rollNumber branch")
                .sort({ createdAt: -1 })
                .limit(5),
            Notice.find()
                .sort({ publishDate: -1 })
                .limit(5)
        ]);

        res.status(200).json({
            message: "Admin dashboard fetched successfully!",
            statistics: {
                totalStudents,
                totalNotices,
                totalComplaints,
                pendingComplaints,
                inProgressComplaints,
                resolvedComplaints
            },
            recentComplaints,
            recentNotices
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch admin dashboard."
        });
    }
});

// Add a student to the directory (Admin only)
router.post("/students", adminAuth, async (req, res) => {
    try {
        const {
            name,
            email,
            rollNumber,
            branch,
            year,
            section
        } = req.body;

        // Validate required fields
        if (
            typeof name !== "string" || !name.trim() ||
            typeof email !== "string" || !email.trim() ||
            typeof rollNumber !== "string" || !rollNumber.trim() ||
            typeof branch !== "string" || !branch.trim() ||
            year === undefined || year === null
        ) {
            return res.status(400).json({
                message: "All required fields must be provided."
            });
        }

        // Validate field lengths
        if (
            name.trim().length > 100 ||
            email.trim().length > 150 ||
            rollNumber.trim().length > 30 ||
            branch.trim().length > 100 ||
            (section && section.length > 30)
        ) {
            return res.status(400).json({
                message: "One or more fields exceed the allowed length."
            });
        }

        // Validate academic year
        const studentYear = Number(year);

        if (
            !Number.isInteger(studentYear) ||
            studentYear < 1 ||
            studentYear > 4
        ) {
            return res.status(400).json({
                message: "Academic year must be between 1 and 4."
            });
        }

        // Validate email
        const normalizedEmail = email.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        // Check duplicate email or roll number
        const existingStudent = await Student.findOne({
            $or: [
                { email: normalizedEmail },
                { rollNumber: rollNumber.trim() }
            ]
        });

        if (existingStudent) {
            return res.status(409).json({
                message: "Email or roll number already exists."
            });
        }

        // Create directory record without a login password
        const student = new Student({
            name: name.trim(),
            email: normalizedEmail,
            rollNumber: rollNumber.trim(),
            branch: branch.trim(),
            year: studentYear,
            section: typeof section === "string" ? section.trim() : ""
        });

        await student.save();

        res.status(201).json({
            message: "Student added to directory successfully!",
            student: {
                id: student._id,
                name: student.name,
                email: student.email,
                rollNumber: student.rollNumber,
                branch: student.branch,
                year: student.year,
                section: student.section
            }
        });

    } catch (error) {
        console.error("Admin add student error:", error);

        res.status(500).json({
            message: "Failed to add student."
        });
    }
});

// Get one student by ID (Admin only)
router.get("/students/:id", adminAuth, async (req, res) => {
    try {
        const student = await Student.findById(req.params.id)
            .select("name email rollNumber branch year section");

        if (!student) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        res.json({ student });

    } catch (error) {
        console.error("Admin get student error:", error);

        res.status(500).json({
            message: "Failed to fetch student details."
        });
    }
});

// Edit student (Admin only)
router.put("/students/:id", adminAuth, async (req, res) => {
    try {
        const { name, email, rollNumber, branch, year, section } = req.body;

        if (
            !name?.trim() ||
            !email?.trim() ||
            !rollNumber?.trim() ||
            !branch?.trim()
        ) {
            return res.status(400).json({
                message: "Required fields cannot be empty."
            });
        }

        const studentYear = Number(year);

        if (!Number.isInteger(studentYear) || studentYear < 1 || studentYear > 4) {
            return res.status(400).json({
                message: "Invalid academic year."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedRoll = rollNumber.trim();

        const duplicate = await Student.findOne({
            _id: { $ne: req.params.id },
            $or: [
                { email: normalizedEmail },
                { rollNumber: normalizedRoll }
            ]
        });

        if (duplicate) {
            return res.status(409).json({
                message: "Email or roll number already exists."
            });
        }

        const student = await Student.findByIdAndUpdate(
            req.params.id,
            {
                name: name.trim(),
                email: normalizedEmail,
                rollNumber: normalizedRoll,
                branch: branch.trim(),
                year: studentYear,
                section: typeof section === "string" ? section.trim() : ""
            },
            { new: true, runValidators: true }
        ).select("-password");

        if (!student) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        res.json({
            message: "Student updated successfully!",
            student
        });

    } catch (error) {
        console.error("Edit student error:", error);
        res.status(500).json({
            message: "Failed to update student."
        });
    }
});


// Delete student (Admin only)
router.delete("/students/:id", adminAuth, async (req, res) => {
    try {
        const student = await Student.findByIdAndDelete(req.params.id);

        if (!student) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        res.json({
            message: "Student deleted successfully!"
        });

    } catch (error) {
        console.error("Delete student error:", error);
        res.status(500).json({
            message: "Failed to delete student."
        });
    }
});

module.exports = router;
