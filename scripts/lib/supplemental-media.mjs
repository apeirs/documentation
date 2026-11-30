import supplement from "../../recovery-evidence/supplemental-media.json" with { type: "json" };

const byFilename = new Map(supplement.items.map((item) => [item.canonical_filename, item]));

/**
 * An article's image records (migration/articles.json image_occurrences), with the full-size
 * historical files of the 14 October 2026 archive in place of the thumbnails or gaps they
 * replaced. The article files show those files; the image viewer and the "Source and history"
 * section read these records.
 */
export function articleImages(images) {
  return images.map((image) => {
    const found = byFilename.get(image.canonical_filename);
    if (!found) return image;
    return { ...image, status: "original", asset_path: found.asset_path.replace(/^\//, ""), sha256: found.sha256, width: found.width, height: found.height };
  });
}
