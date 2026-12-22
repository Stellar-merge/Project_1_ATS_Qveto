
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IResumeMetadata extends Document {
    candidateId: mongoose.Types.ObjectId;
    fileName: string;
    fileUrl: string;
    fileType: string;
    fileSize: number;
    uploadedAt: Date;
    parsedText?: string;
    parsingStatus: "pending" | "completed" | "failed";
    createdAt: Date;
    updatedAt: Date;
}

const ResumeMetadataSchema = new Schema<IResumeMetadata>(
    {
        candidateId: {
            type: Schema.Types.ObjectId,
            ref: "CandidateProfile",
            required: true,
        },

        fileName: {
            type: String,
            required: true,
            trim: true,
        },

        fileUrl: {
            type: String,
            required: true,
        },

        fileType: {
            type: String,
            required: true,
        },

        fileSize: {
            type: Number,
            required: true,
            min: 0,
        },

        uploadedAt: {
            type: Date,
            default: Date.now,
        },

        parsedText: {
            type: String,
        },

        parsingStatus: {
            type: String,
            enum: ["pending", "completed", "failed"],
            default: "pending",
            required: true,
        },
    },
    {
        timestamps: true,
        collection: "resume_metadata",
    }
);

const ResumeMetadata: Model<IResumeMetadata> =
    mongoose.models.ResumeMetadata ||
    mongoose.model<IResumeMetadata>(
        "ResumeMetadata",
        ResumeMetadataSchema
    );

export default ResumeMetadata;
