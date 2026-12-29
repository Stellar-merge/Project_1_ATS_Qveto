
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IInterviewFeedback extends Document {
    interviewId: mongoose.Types.ObjectId;
    reviewerId: mongoose.Types.ObjectId;
    rating: number;
    strengths: string[];
    weaknesses: string[];
    comments?: string;
    recommendation: "strong_yes" | "yes" | "neutral" | "no" | "strong_no";
    createdAt: Date;
    updatedAt: Date;
}

const InterviewFeedbackSchema = new Schema<IInterviewFeedback>(
    {
        interviewId: {
            type: Schema.Types.ObjectId,
            ref: "InterviewEvent",
            required: true,
        },

        reviewerId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        rating: {
            type: Number,
            min: 1,
            max: 5,
            required: true,
        },

        strengths: {
            type: [String],
            default: [],
        },

        weaknesses: {
            type: [String],
            default: [],
        },

        comments: {
            type: String,
            trim: true,
        },

        recommendation: {
            type: String,
            enum: ["strong_yes", "yes", "neutral", "no", "strong_no"],
            required: true,
        },
    },
    {
        timestamps: true,
        collection: "interview_feedback",
    }
);

const InterviewFeedback: Model<IInterviewFeedback> =
    mongoose.models.InterviewFeedback ||
    mongoose.model<IInterviewFeedback>(
        "InterviewFeedback",
        InterviewFeedbackSchema
    );

export default InterviewFeedback;
