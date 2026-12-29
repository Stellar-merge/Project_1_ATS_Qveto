
import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICompany extends Document {
    name: string;
    email: string;
    industry?: string;
    website?: string;
    status: "active" | "inactive";
    createdAt: Date;
    updatedAt: Date;
}

const CompanySchema = new Schema<ICompany>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
        },
        industry: {
            type: String,
            trim: true,
        },
        website: {
            type: String,
            trim: true,
        },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
        },
    },
    {
        timestamps: true,
        collection: "companies",
    }
);

const Company: Model<ICompany> =
    mongoose.models.Company ||
    mongoose.model<ICompany>("Company", CompanySchema);

export default Company;
