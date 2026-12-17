-- Synthetic/shared seed only. No real applicant data, no auth users.
-- Applied by `supabase db reset` locally / manually in preview. Never prod
-- user data. Pilot plan encodes CEO decision 2026-12-17 12:20 ET:
-- one full session, entire features incl. summary feedback; human
-- feedback stays locked (paid, not in MVP).
insert into public.plans (id, name, is_active, features) values
  ('pilot_free', 'Pilot (one full session)', true,
   '{"session_allowance":1,"entire_features":true,"summary_feedback":true,"human_feedback":false}'::jsonb),
  ('basic', 'Basic', false,
   '{"entire_features":true,"summary_feedback":true,"human_feedback":false}'::jsonb),
  ('advanced', 'Advanced', false,
   '{"entire_features":true,"summary_feedback":true,"human_feedback":false}'::jsonb)
on conflict (id) do nothing;

-- Generic residency interview questions (appeal is feedback, not questions).
insert into public.question_versions (slug, version, prompt_en, category) values
  ('tell-me-about-yourself', 1, 'Tell me about yourself.', 'general'),
  ('why-this-specialty', 1, 'Why did you choose this specialty?', 'motivation'),
  ('why-our-program', 1, 'Why are you interested in our program?', 'motivation'),
  ('strengths-weaknesses', 1, 'What are your greatest strengths and weaknesses?', 'general'),
  ('challenging-case', 1, 'Tell me about a challenging clinical case and what you learned.', 'clinical'),
  ('team-conflict', 1, 'Describe a time you disagreed with a team member. How did you handle it?', 'teamwork'),
  ('future-goals', 1, 'Where do you see yourself in five to ten years?', 'goals'),
  ('questions-for-us', 1, 'What questions do you have for us?', 'general')
on conflict (slug, version) do nothing;
