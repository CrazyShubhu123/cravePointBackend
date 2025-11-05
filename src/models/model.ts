import mongoose, { Schema, model, Document } from "mongoose";

mongoose.set("strictQuery", false);

// ---------- USER MODEL ----------
export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: "user" | "admin";
}

const UserSchema = new Schema<IUser>({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, unique: true },
  password: { type: String, required: true, trim: true },
  role: { type: String, enum: ["user", "admin"], default: "user" },
});

export const UserModel = model<IUser>("User", UserSchema);


export interface IMenu extends Document {
  name : string,
  desc: string
}

const MenuSchema = new Schema<IMenu>({
  name: {
    type: String,
    required: true,
    trim: true
  },
  desc: {
    type: String,
    required: true,
    trim: true
  }
})

export const MenuModel = model<IMenu>("Menu", MenuSchema)

export interface IReview extends Document{
  name: string,
  review: string
}

const ReviewSchema = new Schema<IReview>({
  name:{
    type: String,
    required: true,
    trim:true,
  },
  review: {
    type:String,
    required:true,
    trim:true,
  },
})

export const ReviewModel = model<IReview>("Review", ReviewSchema)

export interface IBook extends Document {
  date: string;           // use string for date input
  time: string;           // use string for time input
  numberOfGuest: number;
  nameOfHost: string;
  email: string;
  tableNumber : string
}

const BookSchema = new Schema<IBook>({
  date: { type: String, required: true, trim: true },
  time: { type: String, required: true, trim: true },
  numberOfGuest: { type: Number, required: true },
  nameOfHost: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true },
  tableNumber : {type:String, required:true, trim: true}
});

export const BookModel = model<IBook>("Booking", BookSchema);
