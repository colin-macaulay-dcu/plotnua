-- PlotArt Studio · migration 0042 · Optional artist-led framing, no existing records changed.
ALTER TABLE artworks ADD COLUMN framing_option TEXT CHECK (framing_option IS NULL OR framing_option IN ('framed','unframed','optional','bespoke'));
