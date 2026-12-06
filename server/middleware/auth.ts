import type { Request, Response, NextFunction } from "express";

export type UserRole = "RENTER" | "LANDLORD";

export interface SessionUser {
  _id: string;
  username: string;
  role: UserRole;
  displayName?: string;
}

declare module "express-session" {
  interface SessionData {
    currentUser?: SessionUser;
  }
}

export function requireLogin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.currentUser) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  next();
}

export function requireRenter(req: Request, res: Response, next: NextFunction) {
  if (!req.session.currentUser) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  if (req.session.currentUser.role !== "RENTER") {
    res.status(403).json({ message: "Renter role required" });
    return;
  }
  next();
}

export function requireLandlord(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!req.session.currentUser) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  if (req.session.currentUser.role !== "LANDLORD") {
    res.status(403).json({ message: "Landlord role required" });
    return;
  }
  next();
}

export function requireSelf(req: Request, res: Response, next: NextFunction) {
  if (!req.session.currentUser) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  if (req.session.currentUser._id !== req.params.uid) {
    res.status(403).json({ message: "Forbidden: cannot modify another user" });
    return;
  }
  next();
}
