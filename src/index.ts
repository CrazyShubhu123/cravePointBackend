import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, validationResult } from "express-validator";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import dotenv from "dotenv";
import PDFDocument from "pdfkit";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";




const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


dotenv.config();
import { UserModel, MenuModel, ReviewModel, BookModel } from "./models/model";


const app = express();
app.use(cors());
app.use(express.json());
app.use(helmet());

app.use(express.static(path.join(__dirname, "../public")));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use(limiter);

mongoose
  .connect(process.env.MONGO_URI!)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error(err));

const PORT = process.env.PORT || 5000;

// ---------- AUTH MIDDLEWARE ----------
interface JwtPayload {
  userId: string;
  email: string;
  name: string;
  role: "user" | "admin";
}



app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});


const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: "No token provided" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
    (req as any).user = decoded;
    next();
  } catch {
    res.status(401).json({ message: "Invalid token" });
  }
};

// ---------- ADMIN MIDDLEWARE ----------
const adminMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as any).user as JwtPayload;
  if (user.role !== "admin") return res.status(403).json({ message: "Admin only" });
  next();
};

// ---------- AUTH ROUTES ----------
app.post(
  "/register",
  [
    body("name").isString().isLength({ min: 2, max: 50 }),
    body("email").isEmail(),
    body("password").isLength({ min: 6 }),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
      const { name, email, password, role } = req.body;
      if (await UserModel.findOne({ email })) return res.status(400).json({ message: "Email exists" });

      const hashedPass = await bcrypt.hash(password, 12);
      const user = new UserModel({ name, email, password: hashedPass, role: role || "user" });
      await user.save();
      res.status(201).json({ message: "User created" });
    } catch {
      res.status(500).json({ message: "Server error" });
    }
  }
);

app.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const user = await UserModel.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: "Wrong password" });

    const token = jwt.sign(
      { userId: user._id, email: user.email, name: user.name, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: "90d" }
    );

    res.json({ message: "Logged in", token });
  } catch {
    res.status(500).json({ message: "Server error" });
  }
});

// ---------- USER ROUTES ----------
app.get("/users", authMiddleware, adminMiddleware, async (req, res) => {
  const users = await UserModel.find().select("-password");
  res.json({ users });
});

app.get("/profile", authMiddleware, async (req, res) => {
  const user = (req as any).user;
  res.json({ user });
});

app.post("/menu", authMiddleware, adminMiddleware, async(req, res) => {
  try{
    const {name, desc} = req.body
    const existingName = await MenuModel.findOne({name})
    if(existingName) return res.json({message : "Item is already there!"})
    const newMenu = new MenuModel({name, desc})
    await newMenu.save()
    res.json({message : "New Item Created!"})
  } catch(err){
    res.json({message : "Server Error!"})
  }

})

app.get("/menu", async (req, res) => {
  try {
    const menu = await MenuModel.find();
    res.json(menu);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


app.post("/review", async(req, res) => {
  try{
    const {name, review} = req.body
    const newReview = new ReviewModel({name, review})
    await newReview.save()
    res.json({message : "Review Created!"})
  }
  catch(err){
    res.json({message : "Server Error!"})
  }
})

app.get("/review", async(req, res) => {
  try{
    const review = await ReviewModel.find()
    res.json(review)
  } catch(err){
    res.json({message : "Server Error!"})
  }
})



app.post("/book", async (req: Request, res: Response) => {
  try {
    const { date, time, numberOfGuest, nameOfHost, email, tableNumber } = req.body;
    if (!date || !time || !numberOfGuest || !nameOfHost || !email || !tableNumber)
      return res.status(400).json({ message: "All fields are required!" });

    // Check if table is already booked
    const conflict = await BookModel.findOne({ date, time, tableNumber });
    if (conflict) return res.status(400).json({ message: "Table already booked at this date and time!" });

    // Save booking in DB
    const newBooking = new BookModel({ date, time, numberOfGuest, nameOfHost, email, tableNumber });
    await newBooking.save();

    // Generate PDF
    const doc = new PDFDocument();
    
    // We'll stream PDF directly to response for download
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=booking_${Date.now()}.pdf`);

    doc.fontSize(20).text("CravePoint Booking Confirmation", { align: "center" });
    doc.moveDown();
    doc.fontSize(14).text(`Name: ${nameOfHost}`);
    doc.text(`Email: ${email}`);
    doc.text(`Table Number: ${tableNumber}`);
    doc.text(`Date: ${date}`);
    doc.text(`Time: ${time}`);
    doc.text(`Number of Guests: ${numberOfGuest}`);
    doc.end();

    doc.pipe(res); // send the PDF directly to the frontend
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error!" });
  }
});


app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
