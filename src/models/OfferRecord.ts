
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IOfferRecord extends Document {
    applicationId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    createdBy: mongoose.Types.ObjectId;
    offeredSalary: number;
    currency: string;
    joiningDate?: Date;
    offerExpiryDate?: Date;
    status: "draft" | "sent" | "accepted" | "rejected" | "expired" | "withdrawn";
    createdAt: Date;
    updatedAt: Date;
}

const OfferRecordSchema = new Schema<IOfferRecord>(
    {
        applicationId: {
            type: Schema.Types.ObjectId,
            ref: "Application",
            required: true,
        },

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

        offeredSalary: {
            type: Number,
            min: 0,
            required: true,
        },

        currency: {
            type: String,
            default: "INR",
            trim: true,
            uppercase: true,
        },

        joiningDate: {
            type: Date,
        },

        offerExpiryDate: {
            type: Date,
        },

        status: {
            type: String,
            enum: ["draft", "sent", "accepted", "rejected", "expired", "withdrawn"],
            default: "draft",
            required: true,
        },
    },
    {
        timestamps: true,
        collection: "offer_records",
    }
);

const OfferRecord: Model<IOfferRecord> =
    mongoose.models.OfferRecord ||
    mongoose.model<IOfferRecord>("OfferRecord", OfferRecordSchema);

export default OfferRecord;
