
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IInterviewEvent extends Document {
    applicationId: mongoose.Types.ObjectId;
    scheduledBy: mongoose.Types.ObjectId;
    interviewType: "phone" | "video" | "in_person" | "technical";
    scheduledAt: Date;
    durationMinutes: number;
    meetingLink?: string;
    location?: string;
    status: "scheduled" | "completed" | "cancelled" | "rescheduled";
    createdAt: Date;
    updatedAt: Date;
}

const InterviewEventSchema = new Schema<IInterviewEvent>(
    {
        applicationId: {
            type: Schema.Types.ObjectId,
            ref: "Application",
            required: true,
        },

        scheduledBy: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        interviewType: {
            type: String,
            enum: ["phone", "video", "in_person", "technical"],
            required: true,
        },

        scheduledAt: {
            type: Date,
            required: true,
        },

        durationMinutes: {
            type: Number,
            min: 1,
            required: true,
        },

        meetingLink: {
            type: String,
            trim: true,
        },

        location: {
            type: String,
            trim: true,
        },

        status: {
            type: String,
            enum: ["scheduled", "completed", "cancelled", "rescheduled"],
            default: "scheduled",
            required: true,
        },
    },
    {
        timestamps: true,
        collection: "interview_events",
    }
);

const InterviewEvent: Model<IInterviewEvent> =
    mongoose.models.InterviewEvent ||
    mongoose.model<IInterviewEvent>(
        "InterviewEvent",
        InterviewEventSchema
    );

export default InterviewEvent;
