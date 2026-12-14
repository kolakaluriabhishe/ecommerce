CREATE INDEX IF NOT EXISTS user_roles_granted_by_idx
  ON public.user_roles (granted_by);
