// Export the approved artwork without regenerating its illustration or lettering.
import sharp from "sharp";
const source = new URL("../design/social/antigravity-reset-cycling-approved.png", import.meta.url);
const output = new URL("../public/social/antigravity-reset-cycling-v5.png", import.meta.url);
await sharp(source.pathname).resize(1200, 630, { fit: "contain", background: "#ffffff" }).png().toFile(output.pathname);
console.log("Prepared approved cycling social card: 1200 × 630.");
