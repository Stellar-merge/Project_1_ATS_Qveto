
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IOnboardingTask extends Document {
    offerId: mongoose.Types.ObjectId;
    assignedTo: mongoose.Types.ObjectId;
    title: string;
    description?: string;
    dueDate?: Date;
    status: "pending" | "in_progress" | "completed" | "cancelled";
    completedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const OnboardingTaskSchema = new Schema<IOnboardingTask>(
    {
        offerId: {
            type: Schema.Types.ObjectId,
            ref: "OfferRecord",
            required: true,
        },

        assignedTo: {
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
            trim: true,
        },

        dueDate: {
            type: Date,
        },

        status: {
            type: String,
            enum: ["pending", "in_progress", "completed", "cancelled"],
            default: "pending",
            required: true,
        },

        completedAt: {
            type: Date,
        },
    },
    {
        timestamps: true,
        collection: "onboarding_tasks",
    }
);

const OnboardingTask: Model<IOnboardingTask> =
    mongoose.models.OnboardingTask ||
    mongoose.model<IOnboardingTask>(
        "OnboardingTask",
        OnboardingTaskSchema
    );

export default OnboardingTask;
