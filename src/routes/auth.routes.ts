import { Router, Request, Response, NextFunction } from "express";
import { adminAuth } from "../lib/firebase-admin";
import { prisma } from "../lib/prisma";

const router = Router();

router.post("/sync", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({ message: "Invalid token" });
    }

    const decodedToken = await adminAuth.verifyIdToken(token);

    const user = await prisma.user.upsert({
      where: { id: decodedToken.uid },
      update: {
        name: decodedToken.name ?? "Unknown",
        email: decodedToken.email ?? "",
        image: decodedToken.picture ?? null,
        emailVerified: decodedToken.email_verified ?? false,
      },
      create: {
        id: decodedToken.uid,
        email: decodedToken.email ?? "",
        name: decodedToken.name ?? "Unknown",
        image: decodedToken.picture ?? null,
        emailVerified: decodedToken.email_verified ?? false,
        role: "CUSTOMER",
        status: "ACTIVE",
      },
    });

    res.status(200).json({ message: "User synced successfully", user });
  } catch (error) {
    next(error);
  }
});

export default router;