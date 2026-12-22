
import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICandidateProfile extends Document {
    userId: mongoose.Types.ObjectId;
    phone?: string;
    dateOfBirth?: Date;
    location?: string;
    skills: string[];
    education: {
        qualification: string;
        institution: string;
        graduationYear?: number;
    }[];
    experienceYears: number;
    summary?: string;
    status: "active" | "inactive";
    createdAt: Date;
    updatedAt: Date;
}

const CandidateProfileSchema = new Schema<ICandidateProfile>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },

        phone: {
            type: String,
            trim: true,
        },

        dateOfBirth: {
            type: Date,
        },

        location: {
            type: String,
            trim: true,
        },

        skills: {
            type: [String],
            default: [],
        },

        education: [
            {
                qualification: { type: String, required: true },
                institution: { type: String, required: true },
                graduationYear: { type: Number },
            },
        ],

        experienceYears: {
            type: Number,
            min: 0,
            default: 0,
        },

        summary: {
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
        collection: "candidate_profiles",
    }
);

const CandidateProfile: Model<ICandidateProfile> =
    mongoose.models.CandidateProfile ||
    mongoose.model<ICandidateProfile>(
        "CandidateProfile",
        CandidateProfileSchema
    );

export default CandidateProfile;
