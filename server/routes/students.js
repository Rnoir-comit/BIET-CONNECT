const express = require("express");
const router = express.Router();

const Student = require("../models/Student");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const auth = require("../middleware/auth");
const Notice = require("../models/Notice");
const Complaint = require("../models/Complaint");

// Register a student
router.post("/register", async (req, res) => {
    try {
        const { name, email, rollNumber, branch, year, password } = req.body;

      // Check required fields
if (
    !name?.trim() ||
    !email?.trim() ||
    !rollNumber?.trim() ||
    !branch?.trim() ||
    year === undefined ||
    year === null ||
    !password
) {
    return res.status(400).json({
        message: "All fields are required."
    });
}
// Validate field lengths
if (
    name.trim().length > 100 ||
    email.trim().length > 150 ||
    rollNumber.trim().length > 30 ||
    branch.trim().length > 100
) {
    return res.status(400).json({
        message: "One or more fields exceed the allowed length."
    });
}
    // Validate academic year
const studentYear = Number(year);

if (!Number.isInteger(studentYear) || studentYear < 1 || studentYear > 4) {
    return res.status(400).json({
        message: "Academic year must be between 1 and 4."
    });
}
        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(email.trim())) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

      // Validate password
if (password.trim().length === 0 || password.length < 8) {
    return res.status(400).json({
        message: "Password must be at least 8 characters long and cannot be empty."
    });
}

        // Check whether email or roll number already exists
        const existingStudent = await Student.findOne({
            $or: [
                { email: email.trim().toLowerCase() },
                { rollNumber: rollNumber.trim() }
            ]
        });

        if (existingStudent) {
            return res.status(409).json({
                message: "Email or roll number is already registered."
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create student
        const student = new Student({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            rollNumber: rollNumber.trim(),
            branch: branch.trim(),
            year: studentYear,
            password: hashedPassword
        });

        await student.save();

        res.status(201).json({
            message: "Student registered successfully!"
        });

    } catch (error) {
        res.status(500).json({
            message: "Registration failed."
        });
    }
});

// Student Login
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const student = await Student.findOne({
            email: email.trim().toLowerCase()
        });

        if (!student || !student.password) {
            return res.status(400).json({
                message: "Invalid email or password."
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            student.password
        );

        if (!isMatch) {
            return res.status(400).json({
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            { id: student._id },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.status(200).json({
            message: "Login successful!",
            token,
            student: {
                id: student._id,
                name: student.name,
                email: student.email,
                rollNumber: student.rollNumber,
                branch: student.branch,
                year: student.year
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Login failed."
        });
    }
});

// Get logged-in student's profile
router.get("/profile", auth, async (req, res) => {
    try {
        const student = await Student.findById(req.studentId)
            .select("-password");

        if (!student) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        res.status(200).json({
            message: "Profile fetched successfully!",
            student
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch profile."
        });
    }
});
// Update logged-in student's profile
router.put("/profile", auth, async (req, res) => {
    try {
        const { name, branch, year } = req.body;

        // Check if at least one field is provided
        if (name === undefined && branch === undefined && year === undefined) {
            return res.status(400).json({
                message: "Please provide information to update."
            });
        }

        // Validate name
        if (name !== undefined && !name.trim()) {
            return res.status(400).json({
                message: "Name cannot be empty."
            });
        }

        // Validate branch
        if (branch !== undefined && !branch.trim()) {
            return res.status(400).json({
                message: "Branch cannot be empty."
            });
        }

        // Validate academic year
        if (year !== undefined) {
            const studentYear = Number(year);

            if (!Number.isInteger(studentYear) || studentYear < 1 || studentYear > 4) {
                return res.status(400).json({
                    message: "Academic year must be between 1 and 4."
                });
            }
        }

        const updates = {};

        if (name !== undefined) updates.name = name.trim();
        if (branch !== undefined) updates.branch = branch.trim();
        if (year !== undefined) updates.year = Number(year);

        const student = await Student.findByIdAndUpdate(
            req.studentId,
            { $set: updates },
            { new: true, runValidators: true }
        ).select("-password");

        if (!student) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        res.status(200).json({
            message: "Profile updated successfully!",
            student
        });

    } catch (error) {
        res.status(500).json({
            message: "Profile update failed."
        });
    }
});


// Get Student Directory
router.get("/directory", auth, async (req, res) => {
    try {
        const students = await Student.find()
            .select("name email rollNumber branch year section")
            .sort({ name: 1 });

        res.status(200).json({
            message: "Student directory fetched successfully!",
            totalStudents: students.length,
            students
        });

    } catch (error) {
        console.error("Student directory error:", error);

        res.status(500).json({
            message: "Failed to fetch student directory."
        });
    }
});

// Student Dashboard
router.get("/dashboard", auth, async (req, res) => {
    try {
        const student = await Student.findById(req.studentId)
            .select("-password");

        if (!student) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        const [notices, complaints, totalComplaints] = await Promise.all([
            Notice.find().sort({ publishDate: -1 }).limit(5),

            Complaint.find({ student: req.studentId })
                .sort({ createdAt: -1 })
                .limit(5),

            Complaint.countDocuments({ student: req.studentId })
        ]);

        res.status(200).json({
            message: "Dashboard fetched successfully!",
            student,
            notices,
            recentComplaints: complaints,
            totalComplaints
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch dashboard."
        });
    }
});

module.exports = router;