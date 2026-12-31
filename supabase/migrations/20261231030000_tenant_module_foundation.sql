CREATE TABLE public.organizations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
    created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.organization_memberships (
    organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (organization_id, user_id)
);

CREATE INDEX organization_memberships_user_idx
    ON public.organization_memberships (user_id, organization_id);

CREATE TABLE public.product_tiers (
    id text PRIMARY KEY,
    product_id text NOT NULL CHECK (product_id IN ('marketing', 'executive', 'operation-one')),
    tier_id text NOT NULL CHECK (tier_id IN ('essential', 'growth', 'enterprise')),
    name text NOT NULL,
    provider text NOT NULL DEFAULT 'kajabi' CHECK (provider = 'kajabi'),
    offer_id text,
    status text NOT NULL DEFAULT 'unconfigured' CHECK (status IN ('unconfigured', 'configured')),
    price numeric(12, 2) CHECK (price IS NULL OR price >= 0),
    quotas jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (product_id, tier_id)
);

INSERT INTO public.product_tiers (id, product_id, tier_id, name)
SELECT product_id || '.' || tier_id, product_id, tier_id, tier_name
FROM (VALUES
    ('marketing', 'Marketing'),
    ('executive', 'Executive'),
    ('operation-one', 'Operation One')
) AS products(product_id, product_name)
CROSS JOIN (VALUES
    ('essential', 'Essential'),
    ('growth', 'Growth'),
    ('enterprise', 'Enterprise')
) AS tiers(tier_id, tier_name);

CREATE TABLE public.marketing_workspaces (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (organization_id, id)
);

CREATE INDEX marketing_workspaces_tenant_status_created_idx
    ON public.marketing_workspaces (organization_id, status, created_at DESC);

CREATE TABLE public.executive_assessments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'approved', 'archived')),
    created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (organization_id, id)
);

CREATE INDEX executive_assessments_tenant_status_created_idx
    ON public.executive_assessments (organization_id, status, created_at DESC);

CREATE TABLE public.executive_actions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
    assessment_id uuid NOT NULL,
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'approved', 'rejected')),
    created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
    approved_by uuid REFERENCES auth.users (id) ON DELETE RESTRICT,
    approved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (organization_id, id),
    FOREIGN KEY (organization_id, assessment_id)
        REFERENCES public.executive_assessments (organization_id, id) ON DELETE CASCADE,
    CHECK (status <> 'approved' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);

CREATE INDEX executive_actions_tenant_status_created_idx
    ON public.executive_actions (organization_id, status, created_at DESC);
CREATE INDEX executive_actions_assessment_idx
    ON public.executive_actions (organization_id, assessment_id, created_at DESC);

CREATE TABLE public.operation_one_tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
    agent_role_id text NOT NULL CHECK (
        agent_role_id IN (
            'executive-assistant',
            'operations-manager',
            'hr',
            'finance-operations',
            'quality-documentation'
        )
    ),
    title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'approved', 'cancelled')),
    created_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
    approved_by uuid REFERENCES auth.users (id) ON DELETE RESTRICT,
    approved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (organization_id, id),
    CHECK (status <> 'approved' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL))
);

CREATE INDEX operation_one_tasks_tenant_status_created_idx
    ON public.operation_one_tasks (organization_id, status, created_at DESC);
CREATE INDEX operation_one_tasks_role_status_idx
    ON public.operation_one_tasks (organization_id, agent_role_id, status);

CREATE TABLE public.operation_one_agent_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
    task_id uuid NOT NULL,
    agent_id text NOT NULL CHECK (
        agent_id IN (
            'executive-assistant',
            'operations-manager',
            'hr',
            'finance-operations',
            'quality-documentation'
        )
    ),
    status text NOT NULL DEFAULT 'not_configured' CHECK (status = 'not_configured'),
    initiated_by uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (organization_id, task_id)
        REFERENCES public.operation_one_tasks (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX operation_one_agent_runs_tenant_status_created_idx
    ON public.operation_one_agent_runs (organization_id, status, created_at DESC);
CREATE INDEX operation_one_agent_runs_task_created_idx
    ON public.operation_one_agent_runs (organization_id, task_id, created_at DESC);

CREATE FUNCTION public.is_organization_member(target_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.organization_memberships AS membership
        WHERE membership.organization_id = target_organization_id
          AND membership.user_id = (SELECT auth.uid())
    );
$$;

CREATE FUNCTION public.is_organization_admin(target_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.organization_memberships AS membership
        WHERE membership.organization_id = target_organization_id
          AND membership.user_id = (SELECT auth.uid())
          AND membership.role IN ('owner', 'admin')
    );
$$;

REVOKE ALL ON FUNCTION public.is_organization_member(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_organization_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_organization_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_organization_admin(uuid) TO authenticated;

CREATE FUNCTION public.add_organization_owner_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.organization_memberships (organization_id, user_id, role)
    VALUES (NEW.id, NEW.created_by, 'owner');
    RETURN NEW;
END;
$$;

CREATE TRIGGER organizations_add_owner_membership
AFTER INSERT ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.add_organization_owner_membership();

CREATE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.add_organization_owner_membership() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER organizations_set_updated_at
BEFORE UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER product_tiers_set_updated_at
BEFORE UPDATE ON public.product_tiers
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER marketing_workspaces_set_updated_at
BEFORE UPDATE ON public.marketing_workspaces
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER executive_assessments_set_updated_at
BEFORE UPDATE ON public.executive_assessments
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER executive_actions_set_updated_at
BEFORE UPDATE ON public.executive_actions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER operation_one_tasks_set_updated_at
BEFORE UPDATE ON public.operation_one_tasks
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.executive_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.executive_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_one_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_one_agent_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY organizations_read_member ON public.organizations
FOR SELECT TO authenticated
USING (public.is_organization_member(id));
CREATE POLICY organizations_create_self ON public.organizations
FOR INSERT TO authenticated
WITH CHECK (created_by = (SELECT auth.uid()));
CREATE POLICY organizations_update_admin ON public.organizations
FOR UPDATE TO authenticated
USING (public.is_organization_admin(id))
WITH CHECK (public.is_organization_admin(id));

CREATE POLICY memberships_read_self_or_admin ON public.organization_memberships
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR public.is_organization_admin(organization_id));

CREATE POLICY product_tiers_public_read ON public.product_tiers
FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY marketing_workspaces_member_access ON public.marketing_workspaces
FOR SELECT TO authenticated
USING (public.is_organization_member(organization_id));
CREATE POLICY marketing_workspaces_member_create ON public.marketing_workspaces
FOR INSERT TO authenticated
WITH CHECK (
    public.is_organization_member(organization_id)
    AND created_by = (SELECT auth.uid())
);
CREATE POLICY executive_assessments_member_access ON public.executive_assessments
FOR SELECT TO authenticated
USING (public.is_organization_member(organization_id));
CREATE POLICY executive_assessments_member_create ON public.executive_assessments
FOR INSERT TO authenticated
WITH CHECK (
    public.is_organization_member(organization_id)
    AND created_by = (SELECT auth.uid())
);
CREATE POLICY executive_actions_member_read ON public.executive_actions
FOR SELECT TO authenticated
USING (public.is_organization_member(organization_id));
CREATE POLICY executive_actions_member_create_draft ON public.executive_actions
FOR INSERT TO authenticated
WITH CHECK (
    public.is_organization_member(organization_id)
    AND created_by = (SELECT auth.uid())
    AND status = 'draft'
);
CREATE POLICY executive_actions_admin_approval ON public.executive_actions
FOR UPDATE TO authenticated
USING (public.is_organization_admin(organization_id))
WITH CHECK (
    public.is_organization_admin(organization_id)
    AND (status <> 'approved' OR approved_by = (SELECT auth.uid()))
);

CREATE POLICY operation_one_tasks_member_read ON public.operation_one_tasks
FOR SELECT TO authenticated
USING (
    public.is_organization_member(organization_id)
    AND (
        agent_role_id NOT IN ('hr', 'finance-operations')
        OR public.is_organization_admin(organization_id)
    )
);
CREATE POLICY operation_one_tasks_member_create ON public.operation_one_tasks
FOR INSERT TO authenticated
WITH CHECK (
    public.is_organization_member(organization_id)
    AND created_by = (SELECT auth.uid())
    AND status = 'draft'
    AND (
        agent_role_id NOT IN ('hr', 'finance-operations')
        OR public.is_organization_admin(organization_id)
    )
);
CREATE POLICY operation_one_tasks_admin_approval ON public.operation_one_tasks
FOR UPDATE TO authenticated
USING (
    public.is_organization_admin(organization_id)
    AND (
        agent_role_id NOT IN ('hr', 'finance-operations')
        OR public.is_organization_admin(organization_id)
    )
)
WITH CHECK (
    public.is_organization_admin(organization_id)
    AND (status <> 'approved' OR approved_by = (SELECT auth.uid()))
);

CREATE POLICY operation_one_agent_runs_member_read ON public.operation_one_agent_runs
FOR SELECT TO authenticated
USING (
    public.is_organization_member(organization_id)
    AND EXISTS (
        SELECT 1
        FROM public.operation_one_tasks AS task
        WHERE task.id = operation_one_agent_runs.task_id
          AND task.organization_id = operation_one_agent_runs.organization_id
          AND (
              task.agent_role_id NOT IN ('hr', 'finance-operations')
              OR public.is_organization_admin(operation_one_agent_runs.organization_id)
          )
    )
);
CREATE POLICY operation_one_agent_runs_member_create ON public.operation_one_agent_runs
FOR INSERT TO authenticated
WITH CHECK (
    public.is_organization_member(organization_id)
    AND initiated_by = (SELECT auth.uid())
    AND status = 'not_configured'
    AND EXISTS (
        SELECT 1
        FROM public.operation_one_tasks AS task
        WHERE task.id = operation_one_agent_runs.task_id
          AND task.organization_id = operation_one_agent_runs.organization_id
          AND task.agent_role_id = operation_one_agent_runs.agent_id
          AND (
              task.agent_role_id NOT IN ('hr', 'finance-operations')
              OR public.is_organization_admin(operation_one_agent_runs.organization_id)
          )
    )
);

REVOKE ALL ON TABLE
    public.organizations,
    public.organization_memberships,
    public.product_tiers,
    public.marketing_workspaces,
    public.executive_assessments,
    public.executive_actions,
    public.operation_one_tasks,
    public.operation_one_agent_runs
FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.organizations TO authenticated;
GRANT INSERT (name, created_by) ON public.organizations TO authenticated;
GRANT UPDATE (name) ON public.organizations TO authenticated;
GRANT SELECT ON public.organization_memberships TO authenticated;
GRANT SELECT ON public.product_tiers TO anon, authenticated;
GRANT SELECT ON public.marketing_workspaces TO authenticated;
GRANT INSERT (organization_id, name, created_by) ON public.marketing_workspaces TO authenticated;
GRANT SELECT ON public.executive_assessments TO authenticated;
GRANT INSERT (organization_id, title, created_by) ON public.executive_assessments TO authenticated;
GRANT SELECT ON public.executive_actions TO authenticated;
GRANT INSERT (organization_id, assessment_id, title, created_by) ON public.executive_actions TO authenticated;
GRANT UPDATE (status, approved_by, approved_at) ON public.executive_actions TO authenticated;
GRANT SELECT ON public.operation_one_tasks TO authenticated;
GRANT INSERT (organization_id, agent_role_id, title, created_by) ON public.operation_one_tasks TO authenticated;
GRANT UPDATE (status, approved_by, approved_at) ON public.operation_one_tasks TO authenticated;
GRANT SELECT ON public.operation_one_agent_runs TO authenticated;
GRANT INSERT (organization_id, task_id, agent_id, initiated_by) ON public.operation_one_agent_runs TO authenticated;
