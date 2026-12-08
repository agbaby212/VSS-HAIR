ALTER TABLE bookings
  ADD CONSTRAINT bookings_no_overlapping_live_slots
  EXCLUDE USING gist (
    tstzrange(block_start_at, block_end_at, '[)') WITH &&
  )
  WHERE (status IN ('pending', 'confirmed'));
