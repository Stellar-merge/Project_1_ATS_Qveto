import mongoose, { Schema, type Document, type Model } from "mongoose";

// ---------------------------------------------------------------------------
// 1. Role (collection: roles)
// ---------------------------------------------------------------------------
export interface IRole extends Document {
  name: "ADMIN" | "HR" | "CANDIDATE";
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
      enum: ["ADMIN", "HR", "CANDIDATE"],
      required: true,
      unique: true,
      trim: true,
    },
    description: { type: String, trim: true },
    permissions: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      required: true,
    },
  },
  { timestamps: true, collection: "roles" }
);

export const Role: Model<IRole> =
  mongoose.models.Role || mongoose.model<IRole>("Role", RoleSchema);

// ---------------------------------------------------------------------------
// 2. Company (collection: companies)
// ---------------------------------------------------------------------------
export interface ICompany extends Document {
  name: string;
  slug: string;
  email: string;
  industry?: string;
  website?: string;
  location?: string;
  description?: string;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    industry: { type: String, trim: true },
    website: { type: String, trim: true },
    location: { type: String, trim: true },
    description: { type: String, trim: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true, collection: "companies" }
);

export const Company: Model<ICompany> =
  mongoose.models.Company || mongoose.model<ICompany>("Company", CompanySchema);

// ---------------------------------------------------------------------------
// 3. User (collection: users)
// ---------------------------------------------------------------------------
export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  roleId: mongoose.Types.ObjectId;
  companyId?: mongoose.Types.ObjectId | null;
  status: "active" | "inactive" | "suspended";
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    roleId: { type: Schema.Types.ObjectId, ref: "Role", required: true },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", default: null },
    status: {
      type: String,
      enum: ["active", "inactive", "suspended"],
      default: "active",
      required: true,
    },
  },
  { timestamps: true, collection: "users" }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);

// ---------------------------------------------------------------------------
// 4. CandidateProfile (collection: candidate_profiles)
// ---------------------------------------------------------------------------
export interface ICandidateProfile extends Document {
  userId: mongoose.Types.ObjectId;
  headline?: string;
  phone?: string;
  dateOfBirth?: Date;
  location?: string;
  skills: string[];
  education: Array<{
    qualification: string;
    institution: string;
    graduationYear?: number;
  }>;
  experienceYears: number;
  portfolioUrl?: string;
  summary?: string;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
}

const CandidateProfileSchema = new Schema<ICandidateProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    headline: { type: String, trim: true },
    phone: { type: String, trim: true },
    dateOfBirth: { type: Date },
    location: { type: String, trim: true },
    skills: { type: [String], default: [] },
    education: [
      {
        qualification: { type: String, required: true },
        institution: { type: String, required: true },
        graduationYear: { type: Number },
      },
    ],
    experienceYears: { type: Number, min: 0, default: 0 },
    portfolioUrl: { type: String, trim: true },
    summary: { type: String, trim: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
  },
  { timestamps: true, collection: "candidate_profiles" }
);

export const CandidateProfile: Model<ICandidateProfile> =
  mongoose.models.CandidateProfile ||
  mongoose.model<ICandidateProfile>("CandidateProfile", CandidateProfileSchema);

// ---------------------------------------------------------------------------
// 5. Job (collection: jobs)
// ---------------------------------------------------------------------------
export interface IJob extends Document {
  companyId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  title: string;
  department?: string;
  description: string;
  requirements: string[];
  skills: string[];
  employmentType: "full-time" | "part-time" | "contract" | "internship";
  location: string;
  salaryMin?: number;
  salaryMax?: number;
  currency: string;
  status: "draft" | "published" | "closed" | "archived";
  publishedAt?: Date | null;
  closedAt?: Date | null;
  applicationDeadline?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const JobSchema = new Schema<IJob>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    department: { type: String, trim: true },
    description: { type: String, required: true },
    requirements: { type: [String], default: [] },
    skills: { type: [String], default: [] },
    employmentType: {
      type: String,
      enum: ["full-time", "part-time", "contract", "internship"],
      default: "full-time",
      required: true,
    },
    location: { type: String, default: "Remote", trim: true },
    salaryMin: { type: Number, min: 0 },
    salaryMax: { type: Number, min: 0 },
    currency: { type: String, default: "USD", uppercase: true, trim: true },
    status: {
      type: String,
      enum: ["draft", "published", "closed", "archived"],
      default: "draft",
      required: true,
    },
    publishedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    applicationDeadline: { type: Date },
  },
  { timestamps: true, collection: "jobs" }
);

JobSchema.index({ companyId: 1, status: 1 });

export const Job: Model<IJob> =
  mongoose.models.Job || mongoose.model<IJob>("Job", JobSchema);

// ---------------------------------------------------------------------------
// 6. ResumeMetadata (collection: resume_metadata)
// ---------------------------------------------------------------------------
export interface IResumeMetadata extends Document {
  userId: mongoose.Types.ObjectId;
  candidateId?: mongoose.Types.ObjectId;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  checksumSha256?: string;
  uploadedAt: Date;
  parsedText?: string;
  parsingStatus: "pending" | "completed" | "failed";
  createdAt: Date;
  updatedAt: Date;
}

const ResumeMetadataSchema = new Schema<IResumeMetadata>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    candidateId: { type: Schema.Types.ObjectId, ref: "CandidateProfile" },
    fileName: { type: String, required: true, trim: true },
    fileUrl: { type: String, required: true },
    fileType: { type: String, required: true },
    fileSize: { type: Number, required: true, min: 0 },
    checksumSha256: { type: String },
    uploadedAt: { type: Date, default: Date.now },
    parsedText: { type: String },
    parsingStatus: {
      type: String,
      enum: ["pending", "completed", "failed"],
      default: "completed",
      required: true,
    },
  },
  { timestamps: true, collection: "resume_metadata" }
);

export const ResumeMetadata: Model<IResumeMetadata> =
  mongoose.models.ResumeMetadata ||
  mongoose.model<IResumeMetadata>("ResumeMetadata", ResumeMetadataSchema);

// ---------------------------------------------------------------------------
// 7. Application (collection: applications)
// ---------------------------------------------------------------------------
export type ApplicationStage =
  | "Applied"
  | "Screening"
  | "Interview"
  | "Selected"
  | "Offered";

export interface IApplication extends Document {
  userId: mongoose.Types.ObjectId;
  candidateId?: mongoose.Types.ObjectId;
  jobId: mongoose.Types.ObjectId;
  resumeId?: mongoose.Types.ObjectId | null;
  coverLetter?: string;
  stage: ApplicationStage;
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
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    candidateId: { type: Schema.Types.ObjectId, ref: "CandidateProfile" },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    resumeId: { type: Schema.Types.ObjectId, ref: "ResumeMetadata", default: null },
    coverLetter: { type: String, trim: true },
    stage: {
      type: String,
      enum: ["Applied", "Screening", "Interview", "Selected", "Offered"],
      default: "Applied",
      required: true,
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
    appliedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: "applications" }
);

ApplicationSchema.index({ userId: 1, jobId: 1 }, { unique: true });

export const Application: Model<IApplication> =
  mongoose.models.Application ||
  mongoose.model<IApplication>("Application", ApplicationSchema);

// ---------------------------------------------------------------------------
// 8. ApplicationStageHistory (collection: application_stage_history)
// ---------------------------------------------------------------------------
export interface IApplicationStageHistory extends Document {
  applicationId: mongoose.Types.ObjectId;
  changedBy?: mongoose.Types.ObjectId | null;
  fromStage?: ApplicationStage | null;
  toStage: ApplicationStage;
  notes?: string | null;
  createdAt: Date;
}

const ApplicationStageHistorySchema = new Schema<IApplicationStageHistory>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
    },
    changedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    fromStage: {
      type: String,
      enum: ["Applied", "Screening", "Interview", "Selected", "Offered", null],
      default: null,
    },
    toStage: {
      type: String,
      enum: ["Applied", "Screening", "Interview", "Selected", "Offered"],
      required: true,
    },
    notes: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "application_stage_history" }
);

ApplicationStageHistorySchema.index({ applicationId: 1, createdAt: 1 });

export const ApplicationStageHistory: Model<IApplicationStageHistory> =
  mongoose.models.ApplicationStageHistory ||
  mongoose.model<IApplicationStageHistory>(
    "ApplicationStageHistory",
    ApplicationStageHistorySchema
  );

// ---------------------------------------------------------------------------
// 9. InterviewEvent (collection: interview_events)
// ---------------------------------------------------------------------------
export interface IInterviewEvent extends Document {
  applicationId: mongoose.Types.ObjectId;
  scheduledBy: mongoose.Types.ObjectId;
  interviewerId: mongoose.Types.ObjectId;
  title: string;
  interviewType: "phone" | "video" | "in_person" | "technical";
  scheduledAt: Date;
  durationMinutes: number;
  meetingLink?: string;
  location?: string;
  notes?: string;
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
    scheduledBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    interviewerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    interviewType: {
      type: String,
      enum: ["phone", "video", "in_person", "technical"],
      default: "video",
      required: true,
    },
    scheduledAt: { type: Date, required: true },
    durationMinutes: { type: Number, min: 1, default: 60, required: true },
    meetingLink: { type: String, trim: true },
    location: { type: String, trim: true },
    notes: { type: String, trim: true },
    status: {
      type: String,
      enum: ["scheduled", "completed", "cancelled", "rescheduled"],
      default: "scheduled",
      required: true,
    },
  },
  { timestamps: true, collection: "interview_events" }
);

export const InterviewEvent: Model<IInterviewEvent> =
  mongoose.models.InterviewEvent ||
  mongoose.model<IInterviewEvent>("InterviewEvent", InterviewEventSchema);

// ---------------------------------------------------------------------------
// 10. InterviewFeedback (collection: interview_feedback)
// ---------------------------------------------------------------------------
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
    reviewerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    comments: { type: String, trim: true },
    recommendation: {
      type: String,
      enum: ["strong_yes", "yes", "neutral", "no", "strong_no"],
      required: true,
    },
  },
  { timestamps: true, collection: "interview_feedback" }
);

InterviewFeedbackSchema.index({ interviewId: 1, reviewerId: 1 }, { unique: true });

export const InterviewFeedback: Model<IInterviewFeedback> =
  mongoose.models.InterviewFeedback ||
  mongoose.model<IInterviewFeedback>("InterviewFeedback", InterviewFeedbackSchema);

// ---------------------------------------------------------------------------
// 11. OfferRecord (collection: offer_records)
// ---------------------------------------------------------------------------
export interface IOfferRecord extends Document {
  applicationId: mongoose.Types.ObjectId;
  companyId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  templateName: string;
  offeredSalary: number;
  currency: string;
  joiningDate?: Date | null;
  offerExpiryDate?: Date | null;
  letterBody: string;
  status: "draft" | "issued" | "accepted" | "declined";
  issuedAt?: Date | null;
  respondedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const OfferRecordSchema = new Schema<IOfferRecord>(
  {
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
      unique: true,
    },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    templateName: { type: String, default: "standard_offer_v1", trim: true },
    offeredSalary: { type: Number, min: 0, required: true },
    currency: { type: String, default: "USD", trim: true, uppercase: true },
    joiningDate: { type: Date, default: null },
    offerExpiryDate: { type: Date, default: null },
    letterBody: { type: String, required: true },
    status: {
      type: String,
      enum: ["draft", "issued", "accepted", "declined"],
      default: "draft",
      required: true,
    },
    issuedAt: { type: Date, default: null },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "offer_records" }
);

export const OfferRecord: Model<IOfferRecord> =
  mongoose.models.OfferRecord ||
  mongoose.model<IOfferRecord>("OfferRecord", OfferRecordSchema);

// ---------------------------------------------------------------------------
// 12. OnboardingTask (collection: onboarding_tasks)
// ---------------------------------------------------------------------------
export interface IOnboardingTask extends Document {
  offerId: mongoose.Types.ObjectId;
  assignedTo: mongoose.Types.ObjectId;
  assignedBy?: mongoose.Types.ObjectId | null;
  title: string;
  description?: string;
  dueDate?: Date | null;
  status: "pending" | "in_progress" | "completed";
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const OnboardingTaskSchema = new Schema<IOnboardingTask>(
  {
    offerId: { type: Schema.Types.ObjectId, ref: "OfferRecord", required: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", required: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    dueDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ["pending", "in_progress", "completed"],
      default: "pending",
      required: true,
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "onboarding_tasks" }
);

export const OnboardingTask: Model<IOnboardingTask> =
  mongoose.models.OnboardingTask ||
  mongoose.model<IOnboardingTask>("OnboardingTask", OnboardingTaskSchema);

// ---------------------------------------------------------------------------
// 13. NotificationEvent (collection: notification_events)
// ---------------------------------------------------------------------------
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
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true },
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
    readAt: { type: Date },
  },
  { timestamps: true, collection: "notification_events" }
);

export const NotificationEvent: Model<INotificationEvent> =
  mongoose.models.NotificationEvent ||
  mongoose.model<INotificationEvent>("NotificationEvent", NotificationEventSchema);
