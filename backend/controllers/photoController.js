/**
 * controllers/photoController.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles requests for portfolio photographs.
 *
 * GET /api/photos          → list photos (filterable by category, featured, paginated)
 * GET /api/photos/featured → list featured photos (home page)
 * GET /api/photos/:id      → single photo by MongoDB _id
 */

import PortfolioImage from "../models/PortfolioImage.js";
import { resolveLightroomToDirectUrl } from "./lightroomController.js";

// Rate-limit auto-heal attempts to avoid unnecessary outbound network requests
const autoHealAttempts = new Map();
const AUTO_HEAL_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes

// ── Helper: standard paginated query ─────────────────────────────────────────
async function paginatedFind(filter, { page = 1, limit = 50, sort = { sortOrder: 1, createdAt: -1 } }) {
  const skip = (page - 1) * limit;
  const [total, photos] = await Promise.all([
    PortfolioImage.countDocuments(filter),
    PortfolioImage.find(filter)
      .select("title description imageUrl altText category aspect location year isFeatured isPublished sortOrder createdAt")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  // Throttled auto-heal: heal unresolved Lightroom links without flooding outbound requests
  const now = Date.now();
  for (const p of photos) {
    const u = p.imageUrl || p.src || "";
    if (u.includes("adobe.ly") || (u.includes("lightroom.adobe.com") && u.includes("/shares/"))) {
      const lastAttempt = autoHealAttempts.get(u) || 0;
      if (now - lastAttempt > AUTO_HEAL_COOLDOWN_MS) {
        autoHealAttempts.set(u, now);
        resolveLightroomToDirectUrl(u)
          .then(async (directUrl) => {
            if (directUrl && directUrl !== u) {
              await PortfolioImage.updateOne({ _id: p._id }, { $set: { imageUrl: directUrl } });
              console.log(`[Auto-Heal] Successfully updated public photo "${p.title}" to direct Lightroom URL`);
            }
          })
          .catch(() => {});
      }
    }
  }

  // Normalize fields so clients receive both src and imageUrl, alt and altText, id and _id
  const normalized = photos.map((p) => ({
    ...p,
    id: p._id ? p._id.toString() : undefined,
    src: p.imageUrl || p.src,
    alt: p.altText || p.alt,
    featured: p.isFeatured ?? p.featured,
    published: p.isPublished ?? p.published,
    order: p.sortOrder ?? p.order,
  }));

  return { photos: normalized, total, page, pages: Math.ceil(total / limit) };
}

// ── GET /api/photos ───────────────────────────────────────────────────────────
export async function getPhotos(req, res, next) {
  try {
    const { category, featured, limit = 50, page = 1 } = req.query;

    const filter = { isPublished: { $ne: false } };
    if (category) filter.category = category;
    if (featured !== undefined) filter.isFeatured = featured === "true";

    const result = await paginatedFind(filter, {
      page: Number(page),
      limit: Math.min(Number(limit), 100),
    });

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/photos/featured ──────────────────────────────────────────────────
export async function getFeaturedPhotos(req, res, next) {
  try {
    const rawPhotos = await PortfolioImage.find({
      isPublished: { $ne: false },
      isFeatured: true,
    })
      .select("title description imageUrl altText category aspect location year isFeatured isPublished sortOrder createdAt")
      .sort({ sortOrder: 1, createdAt: -1 })
      .limit(12)
      .lean();

    const photos = rawPhotos.map((p) => ({
      ...p,
      id: p._id ? p._id.toString() : undefined,
      src: p.imageUrl || p.src,
      alt: p.altText || p.alt,
      featured: p.isFeatured ?? p.featured,
      published: p.isPublished ?? p.published,
      order: p.sortOrder ?? p.order,
    }));

    res.json({ success: true, photos, total: photos.length });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/photos/:id ───────────────────────────────────────────────────────
export async function getPhotoById(req, res, next) {
  try {
    const photo = await PortfolioImage.findOne({
      _id: req.params.id,
      isPublished: { $ne: false },
    })
      .select("-__v")
      .lean();

    if (!photo) {
      return res.status(404).json({ success: false, message: "Photo not found." });
    }

    const normalized = {
      ...photo,
      id: photo._id ? photo._id.toString() : undefined,
      src: photo.imageUrl || photo.src,
      alt: photo.altText || photo.alt,
      featured: photo.isFeatured ?? photo.featured,
      published: photo.isPublished ?? photo.published,
      order: photo.sortOrder ?? photo.order,
    };

    res.json({ success: true, photo: normalized });
  } catch (err) {
    next(err);
  }
}
