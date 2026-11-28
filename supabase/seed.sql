-- Sample seed communities for standalone Supabase/PostgreSQL setups
INSERT INTO profiles (id, username, display_name, bio, sarcasm_default, onboarding_completed)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'nova', 'Nova Vance', 'Curator of questionable takes.', 'sarcastic', TRUE)
ON CONFLICT (username) DO NOTHING;

INSERT INTO communities (id, slug, name, tagline, description, category, planet_color, accent_color, orbit_radius, orbit_speed, owner_id)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'nebula-roasting-club', 'Nebula Roasting Club', 'Consensual banter, sharp timing.', 'Flagship orbit for playful roasting and sharp comebacks.', 'Banter', '#8b5cf6', '#22d3ee', 5.4, 0.14, '00000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002', 'dry-wit-syndicate', 'Dry Wit Syndicate', 'Exclamation marks strictly rationed.', 'Deadpan observation and understated comedy.', 'Humor', '#60a5fa', '#a78bfa', 7.8, 0.10, '00000000-0000-0000-0000-000000000001')
ON CONFLICT (slug) DO NOTHING;
