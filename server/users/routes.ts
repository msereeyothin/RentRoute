import type { Express, Request, Response } from "express";
import bcrypt from "bcryptjs";
import UsersDao from "./dao.js";
import { requireLogin, requireSelf, type UserRole } from "../middleware/auth.js";

export default function UserRoutes(app: Express) {
  const dao = UsersDao();

  const register = async (req: Request, res: Response) => {
    try {
      const {
        username,
        password,
        email,
        phone,
        role,
        displayName,
        bio,
        budget,
        moveInDate,
        companyName,
        officePhone,
        licenseNumber,
      } = req.body ?? {};

      const trimmedUsername =
        typeof username === "string" ? username.trim() : "";
      const trimmedEmail = typeof email === "string" ? email.trim() : "";
      const trimmedDisplay =
        typeof displayName === "string" && displayName.trim()
          ? displayName.trim()
          : trimmedUsername;

      if (!trimmedUsername || trimmedUsername.length < 3) {
        res
          .status(400)
          .json({ message: "Username must be at least 3 characters." });
        return;
      }
      if (!/^[a-zA-Z0-9_.-]+$/.test(trimmedUsername)) {
        res.status(400).json({
          message:
            "Username may only contain letters, numbers, dots, hyphens, and underscores.",
        });
        return;
      }
      if (typeof password !== "string" || password.length < 6) {
        res
          .status(400)
          .json({ message: "Password must be at least 6 characters." });
        return;
      }
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        res.status(400).json({ message: "A valid email address is required." });
        return;
      }
      if (role !== "RENTER" && role !== "LANDLORD") {
        res
          .status(400)
          .json({ message: 'Role must be either "RENTER" or "LANDLORD".' });
        return;
      }

      const existing = await dao.findByUsername(trimmedUsername);
      if (existing) {
        res.status(409).json({ message: "Username is already taken." });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const user = await dao.createUser({
        username: trimmedUsername,
        passwordHash,
        email: trimmedEmail,
        phone: typeof phone === "string" ? phone.trim() : "",
        role: role as UserRole,
        displayName: trimmedDisplay,
        bio: typeof bio === "string" ? bio.trim() : "",
        ...(role === "RENTER"
          ? {
              budget:
                budget !== undefined && budget !== "" && !Number.isNaN(Number(budget))
                  ? Number(budget)
                  : undefined,
              moveInDate: moveInDate ? new Date(moveInDate) : undefined,
            }
          : {
              companyName:
                typeof companyName === "string" ? companyName.trim() : "",
              officePhone:
                typeof officePhone === "string" ? officePhone.trim() : "",
              licenseNumber:
                typeof licenseNumber === "string" ? licenseNumber.trim() : "",
            }),
      });

      req.session.currentUser = {
        _id: String(user._id),
        username: user.username,
        role: user.role as UserRole,
        displayName: user.displayName,
      };

      res.status(201).json(user);
    } catch (err) {
      console.error("Register error:", err);
      res.status(500).json({ message: "Unable to create account." });
    }
  };

  const login = async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body ?? {};
      if (typeof username !== "string" || typeof password !== "string") {
        res
          .status(400)
          .json({ message: "Username and password are required." });
        return;
      }

      const user = await dao.findByUsernameWithPassword(username);
      if (!user || !user.passwordHash) {
        if (process.env.SERVER_ENV === "development") {
          console.warn(`Login 401: no user matched "${username.trim()}"`);
        }
        res.status(401).json({ message: "Invalid username or password." });
        return;
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        if (process.env.SERVER_ENV === "development") {
          console.warn(`Login 401: password mismatch for "${user.username}"`);
        }
        res.status(401).json({ message: "Invalid username or password." });
        return;
      }

      req.session.currentUser = {
        _id: String(user._id),
        username: user.username,
        role: user.role as UserRole,
        displayName: user.displayName,
      };

      const { passwordHash: _omit, __v: _v, ...safeUser } = user;
      res.json(safeUser);
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({ message: "Unable to sign in." });
    }
  };

  const logout = (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        res.status(500).json({ message: "Unable to log out." });
        return;
      }
      res.clearCookie("connect.sid");
      res.sendStatus(200);
    });
  };

  const me = async (req: Request, res: Response) => {
    try {
      const uid = req.session.currentUser!._id;
      const user = await dao.findPrivateById(uid);
      if (!user) {
        res.status(401).json({ message: "Session user not found." });
        return;
      }
      res.json(user);
    } catch (err) {
      console.error("Get me error:", err);
      res.status(500).json({ message: "Unable to fetch profile." });
    }
  };

  const getPublicProfile = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const user = await dao.findPublicById(uid);
      if (!user) {
        res.status(404).json({ message: "User not found." });
        return;
      }
      if (user.role === "RENTER") {
        const { _id, username, role, displayName, bio, createdAt } = user;
        res.json({ _id, username, role, displayName, bio, createdAt });
        return;
      }
      res.json(user);
    } catch (err) {
      console.error("Get public profile error:", err);
      res.status(500).json({ message: "Unable to fetch user." });
    }
  };

  const updateProfile = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const role = req.session.currentUser!.role;
      const updated = await dao.updateUser(uid, role, req.body ?? {});
      if (!updated) {
        res.status(404).json({ message: "User not found." });
        return;
      }
      req.session.currentUser = {
        ...req.session.currentUser!,
        displayName: updated.displayName,
      };
      res.json(updated);
    } catch (err) {
      console.error("Update profile error:", err);
      res.status(400).json({ message: "Unable to update profile." });
    }
  };

  app.post("/api/users/register", register);
  app.post("/api/users/login", login);
  app.post("/api/users/logout", logout);
  app.get("/api/users/me", requireLogin, me);
  app.get("/api/users/:uid", getPublicProfile);
  app.put("/api/users/:uid", requireSelf, updateProfile);
}
