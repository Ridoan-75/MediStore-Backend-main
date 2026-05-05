import { NextFunction, Request, Response } from "express";
import { adminAuth } from "../lib/firebase-admin";
import { prisma } from "../lib/prisma";

export enum UserRole {
  CUSTOMER = "CUSTOMER",
  SELLER = "SELLER",
  ADMIN = "ADMIN",
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name: string;
        role: string;
        emailVerified: boolean;
      };
    }
  }
}

const authGuard = (...roles: UserRole[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res
          .status(401)
          .json({ message: "You are not authorized, please log in." });
      }

      const token = authHeader.split(" ")[1];

      if (!token) {
        return res.status(401).json({ message: "Invalid token format." });
      }

      const decodedToken = await adminAuth.verifyIdToken(token);

      const dbUser = await prisma.user.findUnique({
        where: { id: decodedToken.uid },
      });

      if (!dbUser) {
        return res.status(401).json({ message: "User not found in database." });
      }

      if (dbUser.status === "BANNED") {
        return res
          .status(403)
          .json({ message: "Your account has been banned." });
      }

      req.user = {
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        role: dbUser.role as string,
        emailVerified: decodedToken.email_verified ?? false,
      };

      if (roles.length && !roles.includes(req.user.role as UserRole)) {
        return res.status(403).json({
          message: "You do not have permission to access this resource.",
        });
      }

      next();
    } catch (error: any) {
      if (
        error.code === "auth/id-token-expired" ||
        error.code === "auth/argument-error" ||
        error.code === "auth/id-token-revoked"
      ) {
        return res
          .status(401)
          .json({ message: "Session expired, please log in again." });
      }
      next(error);
    }
  };
};

export default authGuard;