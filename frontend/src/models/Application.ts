
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IApplication extends Document {
    candidateId: mongoose.Types.ObjectId;
    jobId: mongoose.Types.ObjectId;
    resumeId?: mongoose.Types.ObjectId;
    coverLetter?: string;
    status:
    | "submitted"
    | "under_review"
    | "shortlisted"
    | "rejected"
    | "withdrawn"
    | "hired";
    appliedAt: Date;
    createdAt: Date;
    updatedAt: Date;
}

const ApplicationSchema = new Schema<IApplication>(
    {
        candidateId: {
            type: Schema.Types.ObjectId,
            ref: "CandidateProfile",
            required: true,
        },

        jobId: {
            type: Schema.Types.ObjectId,
            ref: "Job",
            required: true,
        },

        resumeId: {
            type: Schema.Types.ObjectId,
            ref: "ResumeMetadata",
        },

        coverLetter: {
            type: String,
            trim: true,
        },

        status: {
            type: String,
            enum: [
                "submitted",
                "under_review",
                "shortlisted",
                "rejected",
                "withdrawn",
                "hired",
            ],
            default: "submitted",
            required: true,
        },

        appliedAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
        collection: "applications",
    }
);

// Prevent the same candidate from applying to the same job twice.
ApplicationSchema.index(
    { candidateId: 1, jobId: 1 },
    { unique: true }
);

const Application: Model<IApplication> =
    mongoose.models.Application ||
    mongoose.model<IApplication>("Application", ApplicationSchema);

export default Application;
