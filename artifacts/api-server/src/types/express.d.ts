import "express";

declare global {
  namespace Express {
    interface Request {
      /** Authenticated user ID, set by requireAuth middleware */
      userId: number;
      /** Authenticated user role, set by requireAuth middleware */
      userRole: "user" | "admin";
      /** Authenticated user email, set by requireAuth middleware */
      userEmail: string;
    }
  }
}
