import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserModel } from "@/models/User";
import { attachSessionCookie, generateSixDigitCode, verifyPassword } from "@/lib/auth";
import { sendAuthCodeEmail } from "@/lib/mailer";
import { signSessionToken } from "@/lib/jwt";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { email, password } = await req.json();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "");

    const user = await UserModel.findOne({ email: cleanEmail });
    if (!user) {
      return NextResponse.json(
        { error: "Couldn't find your Worksuite Account" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(cleanPass, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Wrong password. Try again or click Forgot password to reset it." },
        { status: 401 }
      );
    }

    if (!user.emailVerified) {
      const otpCode = generateSixDigitCode();
      user.otpCode = otpCode;
      user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
      await user.save();

      const mailRes = await sendAuthCodeEmail({
        to: user.email,
        name: user.name,
        code: otpCode,
        purpose: "verify",
      });

      return NextResponse.json(
        {
          needsVerification: true,
          email: user.email,
          devOtp: process.env.NODE_ENV !== "production" && !mailRes.sent ? otpCode : undefined,
        },
        { status: 403 }
      );
    }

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
    return NextResponse.json({ error: "Sign in failed" }, { status: 500 });
  }
}
