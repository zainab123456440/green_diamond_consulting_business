ALTER TABLE public.operation_one_tasks
    ADD COLUMN task_type text,
    ADD COLUMN complexity text,
    ADD COLUMN model text,
    ADD COLUMN draft_output jsonb;

ALTER TABLE public.operation_one_tasks
    ADD CONSTRAINT operation_one_tasks_complexity_check
        CHECK (complexity IS NULL OR complexity IN ('routine', 'complex')),
    ADD CONSTRAINT operation_one_tasks_model_check
        CHECK (model IS NULL OR char_length(model) BETWEEN 1 AND 120),
    ADD CONSTRAINT operation_one_tasks_task_type_role_check
        CHECK (
            task_type IS NULL
            OR (agent_role_id = 'executive-assistant' AND task_type IN ('meeting-preparation', 'agenda', 'follow-up'))
            OR (agent_role_id = 'operations-manager' AND task_type IN ('process-plan', 'workflow-checklist', 'risk-review'))
            OR (agent_role_id = 'hr' AND task_type IN ('role-checklist', 'onboarding-plan', 'training-plan'))
            OR (agent_role_id = 'finance-operations' AND task_type IN ('budget-review', 'cashflow-review', 'expense-reconciliation'))
            OR (agent_role_id = 'quality-documentation' AND task_type IN ('sop-draft', 'document-audit', 'change-log'))
        ),
    ADD CONSTRAINT operation_one_tasks_draft_output_check
        CHECK (
            draft_output IS NULL
            OR (
                jsonb_typeof(draft_output) = 'object'
                AND draft_output ->> 'status' IS NOT DISTINCT FROM 'draft'
                AND pg_column_size(draft_output) <= 65536
            )
        );

ALTER TABLE public.operation_one_agent_runs
    ADD COLUMN complexity text,
    ADD COLUMN model text,
    ADD COLUMN usage_metadata jsonb;

ALTER TABLE public.operation_one_agent_runs
    DROP CONSTRAINT operation_one_agent_runs_status_check,
    ADD CONSTRAINT operation_one_agent_runs_status_check
        CHECK (status IN ('not_configured', 'draft_generated')),
    ADD CONSTRAINT operation_one_agent_runs_complexity_check
        CHECK (complexity IS NULL OR complexity IN ('routine', 'complex')),
    ADD CONSTRAINT operation_one_agent_runs_model_check
        CHECK (model IS NULL OR char_length(model) BETWEEN 1 AND 120),
    ADD CONSTRAINT operation_one_agent_runs_usage_check
        CHECK (
            usage_metadata IS NULL
            OR (jsonb_typeof(usage_metadata) = 'object' AND pg_column_size(usage_metadata) <= 8192)
        ),
    ADD CONSTRAINT operation_one_agent_runs_generated_metadata_check
        CHECK (
            status <> 'draft_generated'
            OR (complexity IS NOT NULL AND model IS NOT NULL AND usage_metadata IS NOT NULL)
        );

CREATE POLICY operation_one_tasks_update_own_draft ON public.operation_one_tasks
FOR UPDATE TO authenticated
USING (
    public.is_organization_member(organization_id)
    AND created_by = (SELECT auth.uid())
    AND status = 'draft'
    AND (
        agent_role_id NOT IN ('hr', 'finance-operations')
        OR public.is_organization_admin(organization_id)
    )
)
WITH CHECK (
    public.is_organization_member(organization_id)
    AND created_by = (SELECT auth.uid())
    AND status = 'draft'
    AND (
        agent_role_id NOT IN ('hr', 'finance-operations')
        OR public.is_organization_admin(organization_id)
    )
);

DROP POLICY operation_one_agent_runs_member_create ON public.operation_one_agent_runs;
CREATE POLICY operation_one_agent_runs_member_create ON public.operation_one_agent_runs
FOR INSERT TO authenticated
WITH CHECK (
    public.is_organization_member(organization_id)
    AND initiated_by = (SELECT auth.uid())
    AND status IN ('not_configured', 'draft_generated')
    AND (
        (status = 'not_configured' AND complexity IS NULL AND model IS NULL AND usage_metadata IS NULL)
        OR (
            status = 'draft_generated'
            AND complexity IN ('routine', 'complex')
            AND model IS NOT NULL
            AND usage_metadata IS NOT NULL
        )
    )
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

CREATE FUNCTION public.create_operation_one_draft_task(
    target_organization_id uuid,
    target_agent_role_id text,
    target_task_type text,
    target_title text,
    target_complexity text,
    target_model text,
    target_draft_output jsonb,
    target_usage_metadata jsonb
)
RETURNS TABLE (task_id uuid, run_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    created_task_id uuid;
    created_run_id uuid;
BEGIN
    IF NOT public.is_organization_member(target_organization_id) THEN
        RAISE EXCEPTION 'organization membership required' USING ERRCODE = '42501';
    END IF;
    IF target_agent_role_id IN ('hr', 'finance-operations')
       AND NOT public.is_organization_admin(target_organization_id) THEN
        RAISE EXCEPTION 'organization owner or admin required' USING ERRCODE = '42501';
    END IF;
    IF target_task_type IS NULL
       OR target_complexity IS NULL
       OR target_model IS NULL
       OR target_draft_output IS NULL
       OR target_usage_metadata IS NULL
       OR target_complexity NOT IN ('routine', 'complex')
       OR char_length(target_model) NOT BETWEEN 1 AND 120
       OR target_title IS NULL
       OR char_length(btrim(target_title)) NOT BETWEEN 1 AND 160
       OR jsonb_typeof(target_draft_output) IS DISTINCT FROM 'object'
       OR target_draft_output ->> 'status' IS DISTINCT FROM 'draft'
       OR pg_column_size(target_draft_output) > 65536
       OR jsonb_typeof(target_usage_metadata) IS DISTINCT FROM 'object'
       OR pg_column_size(target_usage_metadata) > 8192 THEN
        RAISE EXCEPTION 'invalid Operation One draft data' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.operation_one_tasks (
        organization_id,
        agent_role_id,
        title,
        task_type,
        complexity,
        model,
        draft_output,
        created_by
    )
    VALUES (
        target_organization_id,
        target_agent_role_id,
        btrim(target_title),
        target_task_type,
        target_complexity,
        target_model,
        target_draft_output,
        (SELECT auth.uid())
    )
    RETURNING id INTO created_task_id;

    INSERT INTO public.operation_one_agent_runs (
        organization_id,
        task_id,
        agent_id,
        status,
        initiated_by,
        complexity,
        model,
        usage_metadata
    )
    VALUES (
        target_organization_id,
        created_task_id,
        target_agent_role_id,
        'draft_generated',
        (SELECT auth.uid()),
        target_complexity,
        target_model,
        target_usage_metadata
    )
    RETURNING id INTO created_run_id;

    RETURN QUERY SELECT created_task_id, created_run_id;
END;
$$;

CREATE FUNCTION public.replace_operation_one_draft(
    target_organization_id uuid,
    target_task_id uuid,
    target_task_type text,
    target_complexity text,
    target_model text,
    target_draft_output jsonb,
    target_usage_metadata jsonb
)
RETURNS TABLE (task_id uuid, run_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    existing_task public.operation_one_tasks%ROWTYPE;
    created_run_id uuid;
BEGIN
    IF NOT public.is_organization_member(target_organization_id) THEN
        RAISE EXCEPTION 'organization membership required' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO existing_task
    FROM public.operation_one_tasks
    WHERE id = target_task_id
      AND organization_id = target_organization_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'task not found' USING ERRCODE = 'P0002';
    END IF;
    IF existing_task.status <> 'draft'
       OR (existing_task.created_by <> (SELECT auth.uid())
           AND NOT public.is_organization_admin(target_organization_id)) THEN
        RAISE EXCEPTION 'draft creator or organization admin required' USING ERRCODE = '42501';
    END IF;
    IF existing_task.agent_role_id IN ('hr', 'finance-operations')
       AND NOT public.is_organization_admin(target_organization_id) THEN
        RAISE EXCEPTION 'organization owner or admin required' USING ERRCODE = '42501';
    END IF;
    IF target_task_type IS NULL
       OR target_complexity IS NULL
       OR target_model IS NULL
       OR target_draft_output IS NULL
       OR target_usage_metadata IS NULL
       OR target_complexity NOT IN ('routine', 'complex')
       OR char_length(target_model) NOT BETWEEN 1 AND 120
       OR jsonb_typeof(target_draft_output) IS DISTINCT FROM 'object'
       OR target_draft_output ->> 'status' IS DISTINCT FROM 'draft'
       OR pg_column_size(target_draft_output) > 65536
       OR jsonb_typeof(target_usage_metadata) IS DISTINCT FROM 'object'
       OR pg_column_size(target_usage_metadata) > 8192 THEN
        RAISE EXCEPTION 'invalid Operation One draft data' USING ERRCODE = '22023';
    END IF;

    UPDATE public.operation_one_tasks
    SET task_type = target_task_type,
        complexity = target_complexity,
        model = target_model,
        draft_output = target_draft_output,
        updated_at = now()
    WHERE id = target_task_id
      AND organization_id = target_organization_id;

    INSERT INTO public.operation_one_agent_runs (
        organization_id,
        task_id,
        agent_id,
        status,
        initiated_by,
        complexity,
        model,
        usage_metadata
    )
    VALUES (
        target_organization_id,
        target_task_id,
        existing_task.agent_role_id,
        'draft_generated',
        (SELECT auth.uid()),
        target_complexity,
        target_model,
        target_usage_metadata
    )
    RETURNING id INTO created_run_id;

    RETURN QUERY SELECT target_task_id, created_run_id;
END;
$$;

CREATE FUNCTION public.update_operation_one_draft_output(
    target_organization_id uuid,
    target_task_id uuid,
    target_draft_output jsonb
)
RETURNS TABLE (task_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    existing_task public.operation_one_tasks%ROWTYPE;
BEGIN
    IF NOT public.is_organization_member(target_organization_id) THEN
        RAISE EXCEPTION 'organization membership required' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO existing_task
    FROM public.operation_one_tasks
    WHERE id = target_task_id
      AND organization_id = target_organization_id
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'task not found' USING ERRCODE = 'P0002';
    END IF;
    IF existing_task.status <> 'draft'
       OR (existing_task.created_by <> (SELECT auth.uid())
           AND NOT public.is_organization_admin(target_organization_id)) THEN
        RAISE EXCEPTION 'draft creator or organization admin required' USING ERRCODE = '42501';
    END IF;
    IF existing_task.agent_role_id IN ('hr', 'finance-operations')
       AND NOT public.is_organization_admin(target_organization_id) THEN
        RAISE EXCEPTION 'organization owner or admin required' USING ERRCODE = '42501';
    END IF;
    IF target_draft_output IS NULL
       OR jsonb_typeof(target_draft_output) IS DISTINCT FROM 'object'
       OR target_draft_output ->> 'status' IS DISTINCT FROM 'draft'
       OR pg_column_size(target_draft_output) > 65536 THEN
        RAISE EXCEPTION 'invalid Operation One draft output' USING ERRCODE = '22023';
    END IF;

    UPDATE public.operation_one_tasks
    SET draft_output = target_draft_output,
        updated_at = now()
    WHERE id = target_task_id
      AND organization_id = target_organization_id;

    RETURN QUERY SELECT target_task_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_operation_one_draft_task(uuid, text, text, text, text, text, jsonb, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.replace_operation_one_draft(uuid, uuid, text, text, text, jsonb, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_operation_one_draft_output(uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_operation_one_draft_task(uuid, text, text, text, text, text, jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.replace_operation_one_draft(uuid, uuid, text, text, text, jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_operation_one_draft_output(uuid, uuid, jsonb) TO authenticated;
