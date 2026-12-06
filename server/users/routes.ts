import type { Express, Request, Response } from "express";
import bcrypt from "bcryptjs";
import UsersDao, { isValidObjectId } from "./dao";
import { requireLogin, requireSelf, type UserRole } from "../middleware/auth";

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
        res.status(401).json({ message: "Invalid username or password." });
        return;
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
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

  const getFollowing = async (req: Request, res: Response) => {
    try {
      const list = await dao.getFollowing(String(req.params.uid));
      res.json(list);
    } catch (err) {
      console.error("Get following error:", err);
      res.status(500).json({ message: "Unable to fetch following list." });
    }
  };

  const getFollowers = async (req: Request, res: Response) => {
    try {
      const list = await dao.getFollowers(String(req.params.uid));
      res.json(list);
    } catch (err) {
      console.error("Get followers error:", err);
      res.status(500).json({ message: "Unable to fetch followers list." });
    }
  };

  const follow = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const targetId = String(req.params.targetId);
      if (uid === targetId) {
        res.status(400).json({ message: "You cannot follow yourself." });
        return;
      }
      if (!isValidObjectId(targetId)) {
        res.status(404).json({ message: "Target user not found." });
        return;
      }
      const target = await dao.findPublicById(targetId);
      if (!target) {
        res.status(404).json({ message: "Target user not found." });
        return;
      }
      const record = await dao.followUser(uid, targetId);
      res.status(201).json(record);
    } catch (err) {
      console.error("Follow error:", err);
      res.status(500).json({ message: "Unable to follow user." });
    }
  };

  const unfollow = async (req: Request, res: Response) => {
    try {
      const uid = String(req.params.uid);
      const targetId = String(req.params.targetId);
      await dao.unfollowUser(uid, targetId);
      res.sendStatus(204);
    } catch (err) {
      console.error("Unfollow error:", err);
      res.status(500).json({ message: "Unable to unfollow user." });
    }
  };

  app.post("/api/users/register", register);
  app.post("/api/users/login", login);
  app.post("/api/users/logout", logout);
  app.get("/api/users/me", requireLogin, me);
  app.get("/api/users/:uid", getPublicProfile);
  app.put("/api/users/:uid", requireSelf, updateProfile);
  app.get("/api/users/:uid/following", getFollowing);
  app.get("/api/users/:uid/followers", getFollowers);
  app.post("/api/users/:uid/following/:targetId", requireSelf, follow);
  app.delete("/api/users/:uid/following/:targetId", requireSelf, unfollow);
}
