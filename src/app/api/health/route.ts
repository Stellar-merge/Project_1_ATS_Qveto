import { NextResponse } from "next/server";
import connectDB from "@/lib/db/mongodb";
import getPostgresPool from "@/lib/db/postgres";



export async function GET() {
    const [mongoResult, postgresResult] = await Promise.all([
        (async () => {
            try {
                await connectDB();
                return { status: "connected" as const };
            } catch (error) {
                console.error("MongoDB connection failed:", error);
                return { status: "disconnected" as const };
            }
        })(),

        (async () => {
            try {
                const pool = getPostgresPool();
                await pool.query("SELECT 1");
                return { status: "connected" as const };
            } catch {
                return { status: "disconnected" as const };
            }
        })(),
    ]);

    const healthy =
        mongoResult.status === "connected" &&
        postgresResult.status === "connected";

    return NextResponse.json(
        {
            status: healthy ? "healthy" : "unhealthy",
            databases: {
                mongodb: mongoResult.status,
                postgresql: postgresResult.status,
            },
            timestamp: new Date().toISOString(),
        },
        {
            status: healthy ? 200 : 503,
        }
    );
}