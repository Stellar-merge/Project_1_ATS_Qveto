
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IRole extends Document {
    name: string;
    description?: string;
    permissions: string[];
    status: "active" | "inactive";
    createdAt: Date;
    updatedAt: Date;
}

const RoleSchema = new Schema<IRole>(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },

        description: {
            type: String,
            trim: true,
        },

        permissions: {
            type: [String],
            default: [],
        },

        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
            required: true,
        },
    },
    {
        timestamps: true,
        collection: "roles",
    }
);

const Role: Model<IRole> =
    mongoose.models.Role ||
    mongoose.model<IRole>("Role", RoleSchema);

export default Role;
