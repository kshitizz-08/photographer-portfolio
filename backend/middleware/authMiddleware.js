/**
 * middleware/authMiddleware.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Protects private admin endpoints by verifying HTTP-only session cookies
 * or Authorization Bearer tokens.
 */

import jwt from "jsonwebtoken";
import env from "../config/env.js";
import Photographer from "../models/Photographer.js";
import { getCookieOptions } from "../controllers/adminAuthController.js";

export async function requireAuth(req, res, next) {
  try {
    // 1. Check tab-scoped Authorization header first, then fallback to HTTP-only cookie
    const token =
      (req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.split(" ")[1]
        : null) ||
      req.cookies?.[env.ADMIN_COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in to access the admin panel.",
        code: "UNAUTHORIZED",
      });
    }

    // 2. Verify token signature and expiration
    const decoded = jwt.verify(token, env.JWT_SECRET);

    // 3. Look up authorized photographer account (with revoked session list)
    const photographerDoc = await Photographer.findById(decoded.id)
      .select("name email title role avatar +revokedSessionIds")
      .lean();

    if (!photographerDoc) {
      return res.status(401).json({
        success: false,
        message: "Authorized account no longer exists. Please re-authenticate.",
        code: "ACCOUNT_NOT_FOUND",
      });
    }

    // 4. Reject tokens from closed/logged-out sessions or legacy tokens without a session ID
    const isRevoked =
      !decoded.sid ||
      photographerDoc.revokedSessionIds?.some((entry) => entry.sid === decoded.sid);

    if (isRevoked) {
      res.clearCookie(env.ADMIN_COOKIE_NAME, {
        ...getCookieOptions(),
        maxAge: 0,
      });
      return res.status(401).json({
        success: false,
        message: "Your session has ended. Please log in again.",
        code: "SESSION_REVOKED",
      });
    }

    // 5. Attach verified photographer and token payload to request object
    const { revokedSessionIds: _revokedSessionIds, ...photographer } = photographerDoc;
    req.photographer = photographer;
    req.authTokenPayload = decoded;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
        code: "TOKEN_EXPIRED",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid session token. Please log in again.",
      code: "INVALID_TOKEN",
    });
  }
}
