
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IUser extends Document {
    name: string;
    email: string;
    passwordHash: string;
    roleId: mongoose.Types.ObjectId;
    companyId?: mongoose.Types.ObjectId;
    status: "active" | "inactive" | "suspended";
    createdAt: Date;
    updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },

        passwordHash: {
            type: String,
            required: true,
            select: false,
        },

        roleId: {
            type: Schema.Types.ObjectId,
            ref: "Role",
            required: true,
        },

        companyId: {
            type: Schema.Types.ObjectId,
            ref: "Company",
            default: null,
        },

        status: {
            type: String,
            enum: ["active", "inactive", "suspended"],
            default: "active",
            required: true,
        },
    },
    {
        timestamps: true,
        collection: "users",
    }
);

const User: Model<IUser> =
    mongoose.models.User ||
    mongoose.model<IUser>("User", UserSchema);

export default User;
