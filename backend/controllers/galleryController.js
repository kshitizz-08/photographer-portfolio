/**
 * controllers/galleryController.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles requests for curated gallery collections.
 *
 * GET /api/galleries           → list all galleries (filterable by category)
 * GET /api/galleries/:slug     → single gallery by URL slug
 */

import Gallery from "../models/Gallery.js";

// ── GET /api/galleries ────────────────────────────────────────────────────────
export async function getGalleries(req, res, next) {
  try {
    const { category } = req.query;
    const filter = { isPublished: { $ne: false } };
    if (category) filter.category = category;

    const galleries = await Gallery.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .select("-photos -images -__v")
      .lean();

    res.json({ success: true, galleries, total: galleries.length });
  } catch (err) {
    next(err);
  }
}

// ── GET /api/galleries/:slug ──────────────────────────────────────────────────
export async function getGalleryBySlug(req, res, next) {
  try {
    const gallery = await Gallery.findOne({
      slug: req.params.slug,
      isPublished: { $ne: false },
    })
      .select("-__v")
      .populate({
        path: "images",
        match: { isPublished: { $ne: false } },
        select: "imageUrl altText aspect category location year title",
      })
      .lean();

    if (!gallery) {
      return res.status(404).json({
        success: false,
        message: `No gallery found with slug "${req.params.slug}".`,
      });
    }

    // Combine embedded photos and referenced PortfolioImage documents with consistent ids & metadata
    const resolvedPhotos = [
      ...((gallery.photos || []).map((p, idx) => ({
        ...p,
        id: p.id || (p._id ? p._id.toString() : `embedded-${idx}`),
        category: p.category || gallery.category,
        location: p.location || gallery.location,
        year: p.year || gallery.year,
      }))),
      ...((gallery.images || []).map((img) => ({
        id: img._id ? img._id.toString() : undefined,
        _id: img._id,
        src: img.imageUrl || img.src,
        alt: img.altText || img.alt || img.title,
        category: img.category || gallery.category,
        location: img.location || gallery.location,
        year: img.year || gallery.year,
        aspect: img.aspect || "portrait",
      }))),
    ];

    res.json({
      success: true,
      gallery: {
        ...gallery,
        photos: resolvedPhotos,
      },
    });
  } catch (err) {
    next(err);
  }
}
