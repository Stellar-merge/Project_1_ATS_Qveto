
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IJob extends Document {
    companyId: mongoose.Types.ObjectId;
    createdBy: mongoose.Types.ObjectId;
    title: string;
    description: string;
    requirements: string[];
    skills: string[];
    employmentType: "full-time" | "part-time" | "contract" | "internship";
    location: string;
    salaryMin?: number;
    salaryMax?: number;
    status: "draft" | "published" | "closed" | "archived";
    applicationDeadline?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const JobSchema = new Schema<IJob>(
    {
        companyId: {
            type: Schema.Types.ObjectId,
            ref: "Company",
            required: true,
        },

        createdBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        title: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            required: true,
        },

        requirements: {
            type: [String],
            default: [],
        },

        skills: {
            type: [String],
            default: [],
        },

        employmentType: {
            type: String,
            enum: ["full-time", "part-time", "contract", "internship"],
            required: true,
        },

        location: {
            type: String,
            required: true,
            trim: true,
        },

        salaryMin: {
            type: Number,
            min: 0,
        },

        salaryMax: {
            type: Number,
            min: 0,
        },

        status: {
            type: String,
            enum: ["draft", "published", "closed", "archived"],
            default: "draft",
            required: true,
        },

        applicationDeadline: {
            type: Date,
        },
    },
    {
        timestamps: true,
        collection: "jobs",
    }
);

const Job: Model<IJob> =
    mongoose.models.Job ||
    mongoose.model<IJob>("Job", JobSchema);

export default Job;
