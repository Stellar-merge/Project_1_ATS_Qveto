
import mongoose, { Schema, Document, Model } from "mongoose";

export interface INotificationEvent extends Document {
    userId: mongoose.Types.ObjectId;
    title: string;
    message: string;
    type: "application" | "interview" | "offer" | "system";
    channel: "in_app" | "email" | "push";
    status: "pending" | "sent" | "read" | "failed";
    readAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const NotificationEventSchema = new Schema<INotificationEvent>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        title: {
            type: String,
            required: true,
            trim: true,
        },

        message: {
            type: String,
            required: true,
        },

        type: {
            type: String,
            enum: ["application", "interview", "offer", "system"],
            required: true,
        },

        channel: {
            type: String,
            enum: ["in_app", "email", "push"],
            default: "in_app",
            required: true,
        },

        status: {
            type: String,
            enum: ["pending", "sent", "read", "failed"],
            default: "pending",
            required: true,
        },

        readAt: {
            type: Date,
        },
    },
    {
        timestamps: true,
        collection: "notification_events",
    }
);

const NotificationEvent: Model<INotificationEvent> =
    mongoose.models.NotificationEvent ||
    mongoose.model<INotificationEvent>(
        "NotificationEvent",
        NotificationEventSchema
    );

export default NotificationEvent;
