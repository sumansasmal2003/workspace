import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserModel } from "@/models/User";
import { attachSessionCookie } from "@/lib/auth";
import { signSessionToken } from "@/lib/jwt";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { email, code } = await req.json();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim();

    const user = await UserModel.findOne({ email: cleanEmail });
    if (!user) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }
    if (!user.otpCode || user.otpCode !== cleanCode) {
      return NextResponse.json({ error: "Incorrect verification code" }, { status: 400 });
    }
    if (user.otpExpiresAt && user.otpExpiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Code expired. Request a new code." },
        { status: 400 }
      );
    }

    user.emailVerified = true;
    user.otpCode = "";
    user.otpExpiresAt = undefined;
    await user.save();

    const sessionPayload = {
      userId: String(user._id),
      email: user.email,
      name: user.name,
    };
    const token = await signSessionToken(sessionPayload);

    const res = NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
      },
      token,
    });

    return attachSessionCookie(res, sessionPayload, token);
  } catch {
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
